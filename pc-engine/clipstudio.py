"""Clip Studio backend: local preview cache, smart export (multi-range, size cap, package files), folder picker."""
import json, os, re, secrets, shutil, subprocess, sys, threading, time, uuid
from pathlib import Path

G = {}
PREVIEWS = {}  # token -> Path
PREVIEW_DIR = None
NO_WIN = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def init(ns):
    global G, PREVIEW_DIR
    G = ns
    PREVIEW_DIR = Path(ns["ENGINE_DIR"]) / "preview_cache"
    PREVIEW_DIR.mkdir(exist_ok=True)
    now = time.time()
    for p in PREVIEW_DIR.glob("*"):  # clean old previews
        try:
            if now - p.stat().st_mtime > 12 * 3600:
                p.unlink()
        except Exception:
            pass


def _sec(v):
    if isinstance(v, (int, float)):
        return float(v)
    parts = [float(x) for x in str(v).strip().split(":")]
    s = 0.0
    for x in parts:
        s = s * 60 + x
    return s


def _fmt(s):
    s = max(0, float(s))
    h, m, sec = int(s // 3600), int(s % 3600 // 60), s % 60
    return f"{h}:{m:02d}:{sec:06.3f}"


def _ranges(raw):
    out = []
    for r in raw or []:
        try:
            a, b = _sec(r[0]), _sec(r[1])
            if b - a >= 1:
                out.append((a, b))
        except Exception:
            pass
    return out


def default_output_dir():
    d = G["CFG"].get("output_dir")
    if d:
        return Path(d)
    for cand in ("D:/SSIRO_Clips", str(Path(G["SYNC_ROOT"]) / "Clip_Studio")):
        try:
            if cand.startswith("D:") and not Path("D:/").exists():
                continue
            return Path(cand)
        except Exception:
            continue
    return Path(G["SYNC_ROOT"]) / "Clip_Studio"


def set_output_dir(path):
    p = Path(str(path).strip().strip('"'))
    p.mkdir(parents=True, exist_ok=True)
    t = p / ".ssiro_write_test"
    t.write_text("ok")
    t.unlink()
    G["CFG"]["output_dir"] = str(p)
    G["save_cfg"]()
    return str(p)


def pick_folder():
    code = ("import tkinter as t, tkinter.filedialog as f\nr=t.Tk();r.withdraw();r.attributes('-topmost',True)\n"
            "print(f.askdirectory(title='Choose folder for SSIRO clips') or '')")
    try:
        out = subprocess.run([sys.executable.replace("pythonw.exe", "python.exe"), "-c", code], capture_output=True, text=True, timeout=180, creationflags=0).stdout.strip()
        return out
    except Exception:
        return ""


def _need_tools():
    miss = [t for t in ("yt-dlp", "ffmpeg") if not shutil.which(t)]
    if miss:
        raise RuntimeError("Not found on this PC: " + ", ".join(miss) + ". Install them and add to PATH (yt-dlp + ffmpeg), then retry.")


_YTDLP_UPDATED = [False]


def _update_ytdlp(jid):
    """YouTube changes often; an old yt-dlp is the #1 reason downloads fail. Try one silent self-update."""
    if _YTDLP_UPDATED[0]:
        return False
    _YTDLP_UPDATED[0] = True
    G["log_job"](jid, "Updating yt-dlp (YouTube changed) ...")
    for cmd in (["yt-dlp", "-U"], [sys.executable.replace("pythonw.exe", "python.exe"), "-m", "pip", "install", "-U", "yt-dlp"]):
        try:
            rc, _ = G["run_cmd"](cmd)
            if rc == 0:
                return True
        except Exception:
            pass
    return False


def _dl_range(jid, url, a, b, dst_tpl, height):
    """Download one time range. Tries several yt-dlp strategies so one YouTube quirk does not kill the clip."""
    has_node = bool(shutil.which("node"))
    sect = f"*{_fmt(a)}-{_fmt(b)}"
    base = ["yt-dlp", "--no-playlist", "--retries", "10", "--fragment-retries", "10", "--socket-timeout", "30"]
    strategies = []
    if has_node:
        strategies.append(base + ["--js-runtimes", "node", "--download-sections", sect, "-f", f"bv*[height<={height}]+ba/b[height<={height}]/b",
                                  "--merge-output-format", "mp4", "--force-keyframes-at-cuts"])
        strategies.append(base + ["--js-runtimes", "node", "--download-sections", sect, "-f", "b/bv*+ba", "--merge-output-format", "mp4"])
    strategies.append(base + ["--download-sections", sect, "-f", f"bv*[height<={height}]+ba/b[height<={height}]/b", "--merge-output-format", "mp4",
                              "--force-keyframes-at-cuts"])
    strategies.append(base + ["--download-sections", sect, "-f", "b/bv*+ba", "--merge-output-format", "mp4"])
    last = (1, "")
    updated = False
    i = 0
    while i < len(strategies):
        cmd = strategies[i] + ["-o", dst_tpl, "--", url]
        rc, out = G["run_cmd"](cmd, jid)
        stem = Path(dst_tpl).name.split(".%(ext)s")[0]
        found = [f for f in Path(dst_tpl).parent.glob(stem + ".*") if f.suffix not in (".part", ".ytdl") and f.stat().st_size > 1000]
        if rc == 0 and found:
            return 0, out
        last = (rc or 1, out)
        for f in Path(dst_tpl).parent.glob(stem + ".*"):
            try:
                f.unlink()
            except Exception:
                pass
        i += 1
        if i >= len(strategies) and not updated and _update_ytdlp(jid):
            updated, i = True, 0  # retry everything once with the fresh yt-dlp
    return last


def _fetch_ranges(jid, url, ranges, tmp_dir, tag, height):
    _need_tools()
    files = []
    for i, (a, b) in enumerate(ranges, 1):
        tpl = str(tmp_dir / f"{tag}_{i}.%(ext)s")
        rc, out = _dl_range(jid, url, a, b, tpl, height)
        found = sorted(f for f in tmp_dir.glob(f"{tag}_{i}.*") if f.suffix not in (".part", ".ytdl"))
        if rc != 0 or not found:
            raise RuntimeError(f"Download failed for {_fmt(a)}-{_fmt(b)}: {out[-220:]}")
        files.append(found[0])
    return files


def _concat(jid, files, dst):
    """Join the downloaded pieces. Stream copy first (no quality loss, no second encode); re-encode near-lossless only if copy fails."""
    if len(files) == 1:
        shutil.move(str(files[0]), str(dst))
        return
    def sig(f):
        rc, out = G["run_cmd"](["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height,sample_rate,channels", "-of", "csv=p=0", str(f)])
        return out.strip() if rc == 0 else None
    sigs = {sig(f) for f in files}
    same = len(sigs) == 1 and None not in sigs
    lst = Path(dst).with_suffix(".txt")
    lst.write_text("".join("file '" + str(Path(f).resolve()).replace("'", "'\\''") + "'\n" for f in files), encoding="utf-8")
    rc, out = (G["run_cmd"](["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(dst)])
               if same else (1, ""))
    lst.unlink(missing_ok=True)
    if rc != 0 or not Path(dst).exists() or Path(dst).stat().st_size < 1000:
        ins = []
        for f in files:
            ins += ["-i", str(f)]
        fc = "".join(f"[{i}:v][{i}:a]" for i in range(len(files))) + f"concat=n={len(files)}:v=1:a=1[v][a]"
        rc, out = G["run_cmd"](["ffmpeg", "-nostdin", "-y", "-loglevel", "error"] + ins + ["-filter_complex", fc, "-map", "[v]", "-map", "[a]",
                               "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-c:a", "aac", "-b:a", "192k", str(dst)])
        if rc != 0:
            raise RuntimeError("Join failed: " + out[-160:])
    for f in files:
        f.unlink(missing_ok=True)


def _ensure_h264(dst):
    """Re-encode to H.264/AAC only when the downloaded file uses another codec (VP9/AV1/Opus play badly on phones)."""
    try:
        rc, out = G["run_cmd"](["ffprobe", "-v", "error", "-show_entries", "stream=codec_name", "-of", "csv=p=0", str(dst)])
        names = {x.strip().lower() for x in str(out).split() if x.strip()}
        if rc == 0 and "h264" in names and ("aac" in names or len(names) == 1):
            return
        tmp = dst.with_name(dst.stem + "_h264.mp4")
        rc, _o = G["run_cmd"](["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(dst), "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
                              "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", str(tmp)])
        if rc == 0 and tmp.exists() and tmp.stat().st_size > 1000:
            tmp.replace(dst)
        else:
            tmp.unlink(missing_ok=True)
    except Exception:
        pass


def worker_preview(jid, url, ranges_raw, mode):
    tmp = None
    try:
        ranges = _ranges(ranges_raw)
        if not ranges:
            G["set_job"](jid, status="error", error="No range")
            return
        if mode == "edges":  # first 20s + last 20s of the whole clip: fast boundary check
            a, b = ranges[0][0], ranges[-1][1]
            tot = sum(y - x for x, y in ranges)
            ranges = [(a, min(a + 20, b))] + ([(max(b - 20, a + 20), b)] if tot > 45 else [])
        tmp = PREVIEW_DIR / f"tmp_{jid}"
        tmp.mkdir(exist_ok=True)
        files = _fetch_ranges(jid, url, ranges, tmp, "p", 360)
        token = secrets.token_hex(12)
        dst = PREVIEW_DIR / f"{token}.mp4"
        _concat(jid, files, dst)
        if len(files) == 1:
            _ensure_h264(dst)  # a single range is not re-encoded by _concat; phones need H.264/AAC to play it
        shutil.rmtree(tmp, ignore_errors=True)
        try:  # move the index to the file start so the browser player knows the full length at once and never stops early
            fs = PREVIEW_DIR / f"{token}_fs.mp4"
            rc, _o = G["run_cmd"](["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(dst), "-c", "copy", "-movflags", "+faststart", str(fs)])
            if rc == 0 and fs.exists() and fs.stat().st_size > 1000:
                dst.unlink(missing_ok=True)
                fs.replace(dst)
        except Exception:
            pass
        PREVIEWS[token] = dst
        G["set_job"](jid, status="done", token=token, files=[])
    except Exception as e:
        if tmp is not None:
            shutil.rmtree(tmp, ignore_errors=True)
        G["set_job"](jid, status="error", error=str(e)[:300])


def serve_preview(handler, token, download=False, name=""):
    p = PREVIEWS.get(token)
    if not p or not p.exists():
        handler.send_error(404)
        return
    size = p.stat().st_size
    rng = handler.headers.get("Range", "")
    start, end = 0, size - 1
    m = re.match(r"bytes=(\d*)-(\d*)", rng)
    if m and not m.group(1) and not m.group(2):
        m = None  # "bytes=-" is not a valid range: send the whole file
    if m:
        if m.group(1):
            start = int(m.group(1))
            if m.group(2):
                end = min(int(m.group(2)), size - 1)
        else:  # suffix range "bytes=-N": the last N bytes
            n = int(m.group(2))
            if n <= 0:
                start = size  # unsatisfiable -> 416
            else:
                start = max(0, size - n)
    if start >= size or start > end:
        handler.send_response(416)
        handler.send_header("Content-Range", f"bytes */{size}")
        handler.end_headers()
        return
    handler.send_response(206 if m else 200)
    handler.send_header("Content-Type", "video/mp4")
    handler.send_header("Accept-Ranges", "bytes")
    if download:
        from urllib.parse import quote
        safe = re.sub(r'[\\/:*?"<>|\r\n]+', " ", str(name or "")).strip()[:80] or "ssiro_clip"
        handler.send_header("Content-Disposition", "attachment; filename=\"ssiro_clip.mp4\"; filename*=UTF-8''" + quote(safe + ".mp4"))
    handler.send_header("Content-Length", str(end - start + 1))
    if m:
        handler.send_header("Content-Range", f"bytes {start}-{end}/{size}")
    handler.end_headers()
    with open(p, "rb") as f:
        f.seek(start)
        left = end - start + 1
        while left > 0:
            chunk = f.read(min(65536, left))
            if not chunk:
                break
            try:
                handler.wfile.write(chunk)
            except Exception:
                break
            left -= len(chunk)


def _srt_time(s):
    ms = int(round(s * 1000))
    return f"{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d},{ms%1000:03d}"


def _srt_secs(t):
    h, m, rest = t.split(":")
    sec, ms = rest.replace(".", ",").split(",")
    return int(h) * 3600 + int(m) * 60 + int(sec) + int(ms) / 1000


def _make_srt(src, ranges, dst):
    txt = Path(src).read_text(encoding="utf-8", errors="replace")
    cues = re.findall(r"(\d+:\d+:\d+[,.]\d+)\s*-->\s*(\d+:\d+:\d+[,.]\d+)\s*\n(.*?)(?=\n\s*\n|\Z)", txt, re.S)
    out, n, offset = [], 1, 0.0
    for a, b in ranges:
        for cs, ce, body in cues:
            s, e = _srt_secs(cs), _srt_secs(ce)
            if e <= a or s >= b:
                continue
            s2, e2 = max(s, a) - a + offset, min(e, b) - a + offset
            out.append(f"{n}\n{_srt_time(s2)} --> {_srt_time(e2)}\n{body.strip()}\n")
            n += 1
        offset += b - a
    Path(dst).write_text("\n".join(out), encoding="utf-8")


def _probe(src):
    """(height, fps) of the first video stream; safe defaults when ffprobe fails."""
    try:
        rc, out = G["run_cmd"](["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=height,r_frame_rate", "-of", "csv=p=0", str(src)])
        parts = [x for x in str(out).strip().splitlines()[-1].replace(",", " ").split() if x]
        h = fps = 0
        for x in parts:
            if "/" in x:
                n, d = x.split("/")
                fps = float(n) / max(float(d), 1)
            elif x.isdigit():
                h = int(x)
        return (h or 1080, fps or 30.0)
    except Exception:
        return (1080, 30.0)


_FPS_MODE = []


def _fps_passthrough():
    """Both passes must see the same frames, or x264 pass 2 fails ("Incomplete MB-tree stats") and some ffmpeg builds hang."""
    if not _FPS_MODE:
        opt = ["-vsync", "0"]
        try:
            rc, out = G["run_cmd"](["ffmpeg", "-hide_banner", "-version"])
            m = re.search(r"ffmpeg version n?(\d+)\.(\d+)", str(out))
            if m is None or (int(m.group(1)), int(m.group(2))) >= (5, 1):
                opt = ["-fps_mode", "passthrough"]
        except Exception:
            pass
        _FPS_MODE.append(opt)
    return _FPS_MODE[0]


def _audio_kbps(dur, max_mb):
    """Speech-first audio: clear voice, few bits. Mono below 96k."""
    if not max_mb:
        return 128
    return 48 if dur > 2400 else 64 if dur > 600 else 96


def _video_kbps(dur, max_mb):
    if not max_mb:
        return 0
    total = (float(max_mb) * 0.955 * 8192.0) / max(dur, 5)  # ~4.5% kept for the mp4 container and rate wobble
    return max(70, int(total - _audio_kbps(dur, max_mb)))


def _target_height(v_kbps, fps=30.0):
    """Highest resolution that still gets enough bits per pixel for clean faces and text (two-pass x264, talking-head video)."""
    if not v_kbps:
        return 1080
    k = max(min(fps, 60.0), 24.0) / 30.0  # 60fps needs about twice the bits of 30fps
    for h, need in ((1080, 2300), (720, 1000), (540, 560), (480, 420)):
        if v_kbps >= need * k:
            return h
    return 360


def download_height(dur, max_mb):
    """Download only as much resolution as the final file can hold (faster, same quality)."""
    return _target_height(_video_kbps(dur, max_mb)) if max_mb else 1080


def _bleep_filter(bleeps, ranges):
    """v232 Smart Bleep in Clip Studio: absolute video times of abusive words -> mute on the joined clip's timeline."""
    out, base = [], 0.0
    for a, b in ranges:
        for r in bleeps or []:
            try:
                s, e = float(r[0]), float(r[1])
            except Exception:
                continue
            if e <= a or s >= b or e - s > 8:
                continue
            s_rel, e_rel = base + max(s, a) - a, base + min(e, b) - a
            out.append(f"volume=enable='between(t,{max(0.0, s_rel - 0.1):.2f},{e_rel + 0.1:.2f})':volume=0")
        base += b - a
    return ",".join(out)


def _final_encode(jid, src, dst, fmt, dur, max_mb, vf, enhance_voice, vertical=False, mute=""):
    af = G["audio_filter"](False, enhance_voice, [], 0) if enhance_voice else ""
    af = ",".join(x for x in [mute, af] if x)
    if fmt == "mp3":
        cmd = ["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(src)] + (["-af", af] if af else []) + ["-vn", "-ac", "1", "-b:a", "96k", str(dst)]
        rc, out = G["run_cmd"](cmd)
        if rc != 0:
            raise RuntimeError("Audio encode failed: " + out[-120:])
        return
    src_h, src_fps = _probe(src)
    a_kbps = _audio_kbps(dur, max_mb)
    v_kbps = _video_kbps(dur, max_mb)
    # Long clips: a slightly faster preset keeps the PC from working for hours; quality difference is small at the same bitrate.
    preset = "slow" if dur <= 900 else "medium" if dur <= 2700 else "faster"
    audio = (["-af", af] if af else []) + ["-c:a", "aac", "-b:a", f"{a_kbps}k", "-ac", "1" if a_kbps < 96 else "2"]
    tail = ["-movflags", "+faststart", str(dst)]
    passlog = str(Path(dst).with_name(f"__2pass_{jid}"))
    mb = 0.0
    for attempt in range(3):
        fps = src_fps
        fps_f = None
        if v_kbps and src_fps > 31 and v_kbps < 4500:
            fps, fps_f = 30.0, "fps=30"  # 60fps doubles the bits needed; 30fps looks the same for a debate
        h = min(_target_height(v_kbps, fps), src_h) if v_kbps else src_h
        if vertical:
            w9, h16 = {1080: (1080, 1920), 720: (720, 1280), 540: (540, 960), 480: (480, 854)}.get(h, (360, 640))
            core = (VERTICAL_916.replace("1080:1920", f"{w9}:{h16}").replace("scale=1080:-2", f"scale={w9}:-2")) if v_kbps else VERTICAL_916
            vfs = ",".join(x for x in [fps_f, core, vf] if x)
        else:
            scale = f"scale=-2:{h}:flags=lanczos" if v_kbps and h < src_h else None
            vfs = ",".join(x for x in [fps_f, scale, vf] if x)
        base = ["ffmpeg", "-nostdin", "-y", "-loglevel", "error", "-i", str(src)] + (["-vf", vfs] if vfs else []) + [
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-profile:v", "high", "-preset", preset]
        if not v_kbps:
            rc, out = G["run_cmd"](base + ["-crf", "19"] + audio + tail, jid)
            if rc != 0:
                raise RuntimeError("Encode failed: " + out[-160:])
            return
        rate = ["-b:v", f"{v_kbps}k", "-maxrate", f"{int(v_kbps * 1.6)}k", "-bufsize", f"{int(v_kbps * 3)}k"] + _fps_passthrough()
        G["log_job"](jid, f"Encoding {h}p @ {v_kbps} kbps (2-pass, {preset})" + (" · 30fps" if fps_f else ""))
        two = rate + ["-passlogfile", passlog]
        rc, out = G["run_cmd"](base + two + ["-pass", "1", "-an", "-f", "null", os.devnull], jid)
        if rc == 0:
            rc, out = G["run_cmd"](base + two + ["-pass", "2"] + audio + tail, jid)
        for f in Path(dst).parent.glob(f"__2pass_{jid}*"):
            f.unlink(missing_ok=True)
        if rc != 0:  # two-pass not possible on this ffmpeg: one pass at the same bitrate still respects the cap
            G["log_job"](jid, "2-pass failed, using 1-pass")
            rc, out = G["run_cmd"](base + rate + audio + tail, jid)
        if rc != 0:
            raise RuntimeError("Encode failed: " + out[-160:])
        mb = dst.stat().st_size / 1048576
        if mb <= max_mb:
            return
        v_kbps = max(60, int(v_kbps * (max_mb / mb) * 0.95))
        G["log_job"](jid, f"{mb:.1f}MB > {max_mb}MB, retrying smaller...")
    G["log_job"](jid, f"WARNING: {mb:.0f}MB is still over the {max_mb}MB cap - split this clip")


VERTICAL_916 = ("split=2[ssa][ssb];[ssa]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:2[ssbg];"
                "[ssb]scale=1080:-2[ssfg];[ssbg][ssfg]overlay=(W-w)/2:(H-h)/2")


_WIN_RESERVED = {"CON", "PRN", "AUX", "NUL"} | {f"COM{i}" for i in range(1, 10)} | {f"LPT{i}" for i in range(1, 10)}


def _fs_name(name, fallback="clip", limit=60):
    """v232: a file/folder name that keeps Hindi (and any other) letters; only characters Windows forbids are removed.
    The old ASCII-only name turned every Hindi title into the same "clip", so exports mixed and overwrote each other."""
    t = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', " ", str(name or "")).strip()
    t = re.sub(r"\s+", "_", t).strip("._ ")[:limit].strip("._ ")
    if not t or t.upper() in _WIN_RESERVED:
        t = fallback
    return t


def _video_id(url):
    m = re.search(r"(?:v=|youtu\.be/|/shorts/|/live/)([\w-]{11})", str(url or ""))
    return m.group(1) if m else ""


def worker_export(jid, p):
    tmp = None
    try:
        url = p["url"]
        out_root = Path(p.get("out_dir") or default_output_dir())
        vid = _video_id(p.get("url"))
        proj = _fs_name(p.get("project") or "clips", "clips", 50)
        if vid and vid not in proj:
            proj = f"{proj}_{vid}"  # one folder per video, even when two videos share a title
        out_dir = out_root / proj
        out_dir.mkdir(parents=True, exist_ok=True)
        tmp = out_dir / f"__tmp_{jid}"
        tmp.mkdir(exist_ok=True)
        fmt = "mp3" if p.get("fmt") == "mp3" else "mp4"
        max_mb = int(p.get("max_mb") or 0)
        pad_a, pad_b = float(p.get("pad_start", 0.6)), float(p.get("pad_end", 0.9))
        clips = p.get("clips") or []
        sub_src = None
        if fmt == "mp4" and p.get("burn_captions"):
            sd = tmp / "subs"
            sd.mkdir(exist_ok=True)
            G["log_job"](jid, "Fetching subtitles...")
            G["run_cmd"](["yt-dlp"] + (["--js-runtimes", "node"] if shutil.which("node") else []) + ["--skip-download", "--write-auto-sub", "--write-sub", "--sub-lang", "hi,en", "--convert-subs", "srt", "-o", str(sd / "cap.%(ext)s"), "--", url], jid)
            s = list(sd.glob("*.srt"))
            sub_src = s[0] if s else None
        made = []
        for i, c in enumerate(clips, 1):
            ranges = _ranges(c.get("ranges"))
            if not ranges:
                continue
            ranges[0] = (max(0, ranges[0][0] - pad_a), ranges[0][1])
            ranges[-1] = (ranges[-1][0], ranges[-1][1] + pad_b)
            dur = sum(b - a for a, b in ranges)
            label = _fs_name(c.get("label") or f"clip_{i}", f"clip_{i}", 60)
            G["log_job"](jid, f"[{i}/{len(clips)}] {label} ({dur/60:.1f} min)")
            height = download_height(dur, max_mb)
            files = _fetch_ranges(jid, url, ranges, tmp, f"c{i}", height)
            joined = tmp / f"joined_{i}.mp4"
            _concat(jid, files, joined)
            vf_sub = None
            if sub_src:
                vf_sub = tmp / f"clip_{i}.srt"
                _make_srt(sub_src, ranges, vf_sub)
            vf = G["build_video_filter"](watermark=p.get("watermark", ""), fade_edges=bool(p.get("fade_edges")), sub_path=vf_sub)
            # Shorts (9:16, whole picture on a blurred copy) are framed inside _final_encode, sized to the MB cap
            ext = "mp3" if fmt == "mp3" else "mp4"
            dst = out_dir / f"{i:02d}_{label}.{ext}"
            k = 1
            while dst.exists():
                dst = out_dir / f"{i:02d}_{label}_{k}.{ext}"
                k += 1
            mute = _bleep_filter(c.get("bleeps"), ranges)
            if mute:
                G["log_job"](jid, f"Smart Bleep: {mute.count('volume=0')} word(s) muted")
            _final_encode(jid, joined, dst, fmt, dur, max_mb, vf, bool(p.get("enhance_voice", True)), vertical=bool(fmt == "mp4" and c.get("vertical")), mute=mute)
            joined.unlink(missing_ok=True)
            pk = c.get("package") or {}
            lines = [f"TITLE: {pk.get('title','')}", "", "DESCRIPTION:", pk.get("description", ""), "", "TAGS: " + ", ".join(pk.get("tags") or []),
                     "", f"HOOK: {pk.get('hook','')}", f"WHY CUT: {pk.get('why_cut','')}", f"WHY RE-UPLOAD: {pk.get('why_reupload','')}",
                     f"SOURCE: {url}", "RANGES: " + " + ".join(f"{_fmt(a)[:-4]}-{_fmt(b)[:-4]}" for a, b in ranges)]
            dst.with_suffix(".txt").write_text("\n".join(lines), encoding="utf-8")
            mb = dst.stat().st_size / 1048576
            made.append({"name": dst.name, "path": str(dst), "mb": round(mb, 1), "label": label, "minutes": round(dur / 60, 1)})
            G["set_job"](jid, files_done=made)
            G["log_job"](jid, f"✓ {dst.name} · {mb:.1f} MB")
        # v232: earlier exports into this folder stay listed (so the app can still delete them)
        pkg = out_dir / "_package.json"
        old = {}
        try:
            old = json.loads(pkg.read_text(encoding="utf-8")) if pkg.exists() else {}
        except Exception:
            old = {}
        names = {m["name"] for m in made}
        keep = [c for c in (old.get("clips") or []) if c.get("name") not in names and (out_dir / str(c.get("name", ""))).exists()]
        pkg.write_text(json.dumps({"source": url, "clips": keep + made, "created": old.get("created") or time.strftime("%Y-%m-%d %H:%M:%S"), "updated": time.strftime("%Y-%m-%d %H:%M:%S")}, indent=2, ensure_ascii=False), encoding="utf-8")
        shutil.rmtree(tmp, ignore_errors=True)
        G["set_job"](jid, status="done", files=[m["name"] for m in made], out_dir=str(out_dir), results=made)
    except Exception as e:
        if tmp is not None:
            shutil.rmtree(tmp, ignore_errors=True)  # temp downloads can be GBs; never leave them behind on failure
        G["set_job"](jid, status="error", error=str(e)[:400])


def delete_clip_file(path_str, name=""):
    """Delete one file made by Clip Studio (and its .txt package). Only files listed in that folder's _package.json."""
    p = Path(str(path_str or "")).expanduser()
    if not p.is_absolute():
        p = default_output_dir() / str(name or p.name)
    p = p.resolve()
    if p.suffix.lower() not in (".mp4", ".mp3"):
        raise PermissionError("Only clip video/audio files can be deleted")
    pkg = p.parent / "_package.json"
    data = {}
    try:
        data = json.loads(pkg.read_text(encoding="utf-8")) if pkg.exists() else {}
    except Exception:
        data = {}
    clips = data.get("clips") or []
    listed = any(c.get("name") == p.name or (c.get("path") and Path(c["path"]).resolve() == p) for c in clips)
    if not listed:
        raise PermissionError("This file was not made by Clip Studio, so it is not deleted")
    if p.exists():
        p.unlink()
    txt = p.with_suffix(".txt")
    if txt.exists():
        txt.unlink()
    data["clips"] = [c for c in clips if c.get("name") != p.name]
    try:
        pkg.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    except Exception:
        pass
    return str(p)


def start_job(target, *args):
    jid = uuid.uuid4().hex[:8]
    with G["JOBS_LOCK"]:
        G["JOBS"][jid] = {"status": "running", "logs": [], "updated_ts": time.time()}
    threading.Thread(target=target, args=(jid,) + args, daemon=True).start()
    return jid
