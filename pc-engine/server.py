#!/usr/bin/env python3
"""SSIRO Studio OS v4.5 — Hardened Local PC Engine (UI + FFmpeg/yt-dlp Server)."""
import hashlib, http.server, ipaddress, json, mimetypes, os, re, secrets, shutil, socket, socketserver, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request, uuid, zipfile
from pathlib import Path

ENGINE_DIR = Path(__file__).resolve().parent
ROOT_DIR = ENGINE_DIR.parent
DOCS_DIR = ROOT_DIR / "docs"
BUILTIN_AUDIO_DIR = ENGINE_DIR / "assets" / "audio"
CONFIG_FILE = ENGINE_DIR / "studio_config.json"
PORT = 5050
NO_WIN = getattr(subprocess, "CREATE_NO_WINDOW", 0)
if sys.stdout is None:
    sys.stdout = open(os.devnull, "w")
if sys.stderr is None:
    sys.stderr = open(os.devnull, "w")

MAX_JSON_BODY = 1_048_576  # 1 MB max JSON payload
MAX_UPLOAD_BYTES = 2 * 1024 * 1024 * 1024  # 2 GB max raw upload
PIN_MAX_FAILS = 5
PIN_LOCKOUT_SEC = 300
YOUTUBE_HOSTS = {
    "youtube.com", "www.youtube.com", "m.youtube.com",
    "youtu.be", "music.youtube.com", "studio.youtube.com"
}

JOBS = {}
JOBS_LOCK = threading.Lock()
PIN_ATTEMPTS = {}  # ip -> {"fails": int, "locked_until": float}
PIN_LOCK = threading.Lock()
CACHED_GEMS = []
OLLAMA_STATE = {"installing": False, "step": "", "error": ""}


def find_ollama_bin():
    b = shutil.which("ollama")
    if b:
        return b
    cand = Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Ollama" / "ollama.exe"
    return str(cand) if cand.exists() else None


def get_ollama_status():
    exe = find_ollama_bin()
    models = []
    running = False
    try:
        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=1.5) as resp:
            if resp.status == 200:
                running = True
                data = json.loads(resp.read().decode("utf-8"))
                models = [m.get("name") for m in (data.get("models") or []) if m.get("name")]
    except Exception:
        pass
    return {
        "installed": bool(exe or running),
        "running": running,
        "models": models,
        "installing": OLLAMA_STATE["installing"],
        "step": OLLAMA_STATE["step"],
        "error": OLLAMA_STATE["error"],
    }


ENGINE_VERSION = "4.5"
_SYSINFO_CACHE = {"at": 0.0, "static": None}


def _total_ram_bytes():
    """Total RAM in bytes, best effort, never raises. psutil if present, else OS fallbacks."""
    try:
        import psutil  # optional
        return int(psutil.virtual_memory().total)
    except Exception:
        pass
    try:
        if sys.platform.startswith("linux") and os.path.exists("/proc/meminfo"):
            with open("/proc/meminfo", encoding="utf-8") as f:
                for ln in f:
                    if ln.startswith("MemTotal:"):
                        return int(ln.split()[1]) * 1024
        elif os.name == "nt":
            import ctypes

            class _MS(ctypes.Structure):
                _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong),
                            ("ullTotalPhys", ctypes.c_ulonglong), ("ullAvailPhys", ctypes.c_ulonglong),
                            ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                            ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong),
                            ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]
            ms = _MS()
            ms.dwLength = ctypes.sizeof(_MS)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(ms)):
                return int(ms.ullTotalPhys)
        elif sys.platform == "darwin":
            out = subprocess.run(["sysctl", "-n", "hw.memsize"], capture_output=True, text=True, timeout=3)
            if out.returncode == 0 and out.stdout.strip().isdigit():
                return int(out.stdout.strip())
    except Exception:
        pass
    return 0


def _gpu_name():
    """GPU name, best effort: nvidia-smi if on PATH, else Windows video controller name, else ''."""
    try:
        smi = shutil.which("nvidia-smi")
        if smi:
            out = subprocess.run([smi, "--query-gpu=name,memory.total", "--format=csv,noheader"],
                                 capture_output=True, text=True, timeout=5, creationflags=NO_WIN)
            line = (out.stdout or "").strip().splitlines()
            if out.returncode == 0 and line:
                return line[0].strip()[:120]
        if os.name == "nt":
            ps = shutil.which("powershell")
            if ps:
                out = subprocess.run([ps, "-NoProfile", "-Command",
                                      "(Get-CimInstance Win32_VideoController | Select-Object -First 1 -ExpandProperty Name)"],
                                     capture_output=True, text=True, timeout=8, creationflags=NO_WIN)
                if out.returncode == 0 and out.stdout.strip():
                    return out.stdout.strip().splitlines()[0][:120]
    except Exception:
        pass
    return ""


def _free_disk(path):
    """Free space (bytes) of the drive holding path, or its nearest existing parent."""
    try:
        p = Path(path)
        for _ in range(20):
            if p.exists():
                break
            if p.parent == p:
                break
            p = p.parent
        return int(shutil.disk_usage(str(p)).free)
    except Exception:
        return 0


def get_sysinfo():
    """Small, secret-free PC report for the app's device check and setup guide."""
    import platform
    now = time.time()
    st = _SYSINFO_CACHE.get("static")
    if not st or now - _SYSINFO_CACHE.get("at", 0) > 600:  # RAM/GPU rarely change: cache 10 min
        try:
            os_name = f"{platform.system()} {platform.release()}".strip()
        except Exception:
            os_name = sys.platform
        st = {
            "os": os_name,
            "platform": sys.platform,
            "arch": (platform.machine() or "")[:20],
            "cpu_count": os.cpu_count() or 0,
            "ram_total": _total_ram_bytes(),
            "gpu": _gpu_name(),
            "python": platform.python_version(),
        }
        _SYSINFO_CACHE.update({"at": now, "static": st})
    try:
        out_dir = str(clipstudio.default_output_dir())
    except Exception:
        out_dir = ""
    ram = st.get("ram_total") or 0
    try:
        oll = get_ollama_status()
    except Exception:
        oll = {"installed": False, "running": False, "models": []}
    return {
        **st,
        "ram_gb": round(ram / (1024 ** 3), 1) if ram else 0,
        "ffmpeg": bool(shutil.which("ffmpeg")),
        "ffprobe": bool(shutil.which("ffprobe")),
        "yt_dlp": bool(shutil.which("yt-dlp")),
        "ollama": {"installed": bool(oll.get("installed")), "running": bool(oll.get("running")),
                   "models": list(oll.get("models") or [])[:30]},
        "output_dir": out_dir,
        "disk_free": _free_disk(out_dir) if out_dir else 0,
        "engine_version": ENGINE_VERSION,
    }

def _ollama_install_worker(model_name="qwen2.5:3b"):
    OLLAMA_STATE.update({"installing": True, "step": "Checking Ollama...", "error": ""})
    try:
        exe = find_ollama_bin()
        if not exe:
            OLLAMA_STATE["step"] = "Installing Ollama on PC (via winget / official setup)..."
            ok = False
            if shutil.which("winget"):
                r = subprocess.run(
                    ["winget", "install", "-e", "--id", "Ollama.Ollama", "--accept-package-agreements", "--accept-source-agreements"],
                    capture_output=True, text=True, timeout=600, creationflags=NO_WIN
                )
                ok = (r.returncode == 0)
            if not ok:
                setup_path = Path(os.environ.get("TEMP", str(ENGINE_DIR))) / "OllamaSetup.exe"
                urllib.request.urlretrieve("https://ollama.com/download/OllamaSetup.exe", str(setup_path))
                subprocess.run([str(setup_path), "/VERYSILENT", "/NORESTART"], check=True, timeout=600, creationflags=NO_WIN)
            exe = find_ollama_bin() or "ollama"

        st = get_ollama_status()
        if not st["running"]:
            OLLAMA_STATE["step"] = "Starting Ollama background server..."
            subprocess.Popen([exe, "serve"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=NO_WIN)
            for _ in range(15):
                time.sleep(1)
                if get_ollama_status()["running"]:
                    break

        st2 = get_ollama_status()
        if model_name not in (st2["models"] or []) and not st2["models"]:
            OLLAMA_STATE["step"] = f"Downloading fast local AI model ({model_name})..."
            subprocess.run([exe, "pull", model_name], check=True, timeout=1800, creationflags=NO_WIN)

        OLLAMA_STATE["step"] = "Ready"
    except Exception as e:
        OLLAMA_STATE["error"] = str(e)
        OLLAMA_STATE["step"] = "Failed"
    finally:
        OLLAMA_STATE["installing"] = False


def detect_drive_sync_root():
    for p in [
        Path("G:/My Drive/SSIRO_Studio_Sync"),
        Path("H:/My Drive/SSIRO_Studio_Sync"),
        Path.home() / "Google Drive" / "My Drive" / "SSIRO_Studio_Sync",
        Path.home() / "My Drive" / "SSIRO_Studio_Sync",
    ]:
        if p.parent.exists():
            p.mkdir(parents=True, exist_ok=True)
            return p
    fb = ENGINE_DIR / "sync_local"
    fb.mkdir(parents=True, exist_ok=True)
    return fb


def detect_drive_music_dir():
    for p in [
        Path("G:/My Drive/MUSIC & SOUND EFECT AND VOICE OVER"),
        Path("H:/My Drive/MUSIC & SOUND EFECT AND VOICE OVER"),
        Path.home() / "Google Drive" / "My Drive" / "MUSIC & SOUND EFECT AND VOICE OVER",
    ]:
        if p.exists():
            return p
    return None


def load_cfg():
    default_cfg = {
        "pin": f"{secrets.randbelow(900000) + 100000}",
        "sync_root": str(detect_drive_sync_root()),
        "channel_url": "",
        "gemini_api_key": "",
        "scout_enabled": False,
        "allowed_origins": ["https://kushwahaboys.github.io"],
        "allow_pkg_scripts": False,
        "lan_mode": False,  # true = allow phones/PCs on your home Wi-Fi (plain HTTP: use only on trusted networks)
    }
    cfg = dict(default_cfg)
    if CONFIG_FILE.exists():
        try:
            loaded = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                cfg.update(loaded)
        except Exception:
            # Preserve corrupt config backup and regenerate cleanly
            try:
                shutil.copy2(CONFIG_FILE, ENGINE_DIR / "studio_config.corrupt.json")
            except Exception:
                pass
            CONFIG_FILE.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    else:
        CONFIG_FILE.write_text(json.dumps(cfg, indent=2), encoding="utf-8")

    global _SYNC_ROOT_FALLBACK
    root = Path(cfg["sync_root"])
    try:
        for sub in ("01_Inbox_Clips", "02_Proofs_PDF", "03_Ready_From_AI", "app_live"):
            (root / sub).mkdir(parents=True, exist_ok=True)
    except OSError as e:
        # e.g. the Google Drive letter is not mounted yet at Windows start-up: keep running on a local folder for this session
        _SYNC_ROOT_FALLBACK = ENGINE_DIR / "sync_local"
        try:
            sys.stderr.write(f"[SSIRO] sync_root {root} not available ({e}); using {_SYNC_ROOT_FALLBACK} for this session\n")
        except Exception:
            pass
        for sub in ("01_Inbox_Clips", "02_Proofs_PDF", "03_Ready_From_AI", "app_live"):
            (_SYNC_ROOT_FALLBACK / sub).mkdir(parents=True, exist_ok=True)
    return cfg


_SYNC_ROOT_FALLBACK = None


def save_cfg():
    CONFIG_FILE.write_text(json.dumps(CFG, indent=2), encoding="utf-8")


CFG = load_cfg()
SYNC_ROOT = Path(_SYNC_ROOT_FALLBACK or CFG["sync_root"]).resolve()
INBOX_DIR = SYNC_ROOT / "01_Inbox_Clips"
PROOFS_DIR = SYNC_ROOT / "02_Proofs_PDF"
READY_DIR = SYNC_ROOT / "03_Ready_From_AI"
STATE_FILE = SYNC_ROOT / "sync_state.json"
SKILLS_FILE = SYNC_ROOT / "skills_registry.json"
PLAN_FILE = SYNC_ROOT / "clip_plan.json"

DEFAULT_SKILLS = [
    {"id": "aiwalisarkar-documentary", "name": "AIWaliSarkar Evidence-Board", "badge": "1080p Board + Vintage 2D", "description": "Evidence board, zero-overlap red underlines & vintage 2D inserts."},
    {"id": "dhruv-rathee-explainer-editor", "name": "Dhruv Rathee Explainer (Character Sheet)", "badge": "Look-Alike / 3D Host", "description": "Cold hook, 3-5s cuts, yellow highlighter sweeps & Character Sheet presenter."},
    {"id": "decoding-indology-ssiro-master-editor", "name": "DECODING INDOLOGY / SSIRO Master", "badge": "2K Doc + Shorts + SEO", "description": "Full Hindi/Hinglish archaeological documentary workflow."},
]


def load_skills():
    if SKILLS_FILE.exists():
        try:
            d = json.loads(SKILLS_FILE.read_text(encoding="utf-8"))
            if isinstance(d.get("skills"), list) and d["skills"]:
                return d["skills"]
        except Exception:
            pass
        return DEFAULT_SKILLS  # unreadable file: never overwrite the user's registry with defaults
    try:
        SKILLS_FILE.write_text(json.dumps({"version": "4.5", "skills": DEFAULT_SKILLS}, indent=2, ensure_ascii=False), encoding="utf-8")
    except OSError:
        pass
    return DEFAULT_SKILLS


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def safe_name(name):
    return re.sub(r"[^A-Za-z0-9_\-\.]+", "_", name.strip()).strip("._") or "clip"


LOCKER_FILES = ("pack.json", "license-log.csv", "credits.txt", "proof-sheet.html", "all-videos.html", "all-videos.csv", "backup.json")


def locker_dirs():
    """Always a folder in Documents (it stays when the app is removed), and one in Google Drive when Drive is mounted."""
    docs = Path.home() / "Documents"
    if not docs.is_dir():
        docs = Path.home() / "OneDrive" / "Documents"
    if not docs.is_dir():
        docs = Path.home()
    out = [docs / "SSIRO Video Locker"]
    if not SYNC_ROOT.is_relative_to(ENGINE_DIR.resolve()):
        out.append(SYNC_ROOT / "04_Video_Locker")
    return out


def locker_inbox():
    """New video packs (*.ssiro-pack.json) from Downloads, Desktop and the Video Locker folder. Only these files are ever read."""
    home, seen, out = Path.home(), set(), []
    places = [home / "Downloads", home / "Desktop", home / "OneDrive" / "Desktop", *locker_dirs()]
    for d in places:
        try:
            found = [p for p in d.glob("*.ssiro-pack*.json") if p.is_file() and not p.is_symlink()]
        except OSError:
            continue
        for p in found:
            try:
                st = p.stat()
                if st.st_size > 2 * 1024 * 1024 or len(out) >= 60:
                    continue
                txt = p.read_text(encoding="utf-8-sig")
                sig = hashlib.sha256(txt.encode("utf-8")).hexdigest()[:24]
                if sig in seen or '"ssiro_pack"' not in txt:
                    continue
                seen.add(sig)
                out.append({"name": p.name, "sig": sig, "mtime": int(st.st_mtime), "text": txt})
            except (OSError, UnicodeDecodeError):
                continue
    out.sort(key=lambda x: x["mtime"])
    return out


def locker_save(d):
    """One folder per video with its licence log, credits and proof sheet (Google Drive folder when it is mounted)."""
    name = re.sub(r'[\x00-\x1f<>:"/\\|?*]+', " ", str((d or {}).get("folder") or ""))
    name = re.sub(r"\s+", " ", name).strip(" .")[:80].strip(" .")
    files = (d or {}).get("files")
    if not name or not isinstance(files, dict):
        return None
    done, written, err = [], [], None
    for base in locker_dirs():
        try:
            base.mkdir(parents=True, exist_ok=True)
            root = base.resolve()
            folder = (root / name).resolve()
            if folder.parent != root:
                return None
            folder.mkdir(exist_ok=True)
            for k in LOCKER_FILES:
                v = files.get(k)
                if not isinstance(v, str):
                    continue
                b, f = v.encode("utf-8"), folder / k
                if not (f.is_file() and f.read_bytes() == b):
                    tmp = folder / (k + ".tmp")
                    tmp.write_bytes(b)
                    os.replace(tmp, f)
                if k not in written:
                    written.append(k)
            done.append(str(root))
        except OSError as e:
            err = e
    if not done:
        raise err or OSError("no folder")
    return {"folder": done[0], "drive": len(done) > 1, "written": written}


def is_valid_youtube_url(url):
    """Validate URL is strictly http(s) pointing to an official YouTube host (no flag injection)."""
    if not url or not isinstance(url, str):
        return False
    u = url.strip()
    if u.startswith("-") or len(u) > 512:
        return False
    try:
        p = urllib.parse.urlparse(u)
    except Exception:
        return False
    if p.scheme not in ("http", "https"):
        return False
    host = (p.hostname or "").lower()
    return host in YOUTUBE_HOSTS


def is_allowed_origin(origin, allow_lan=True):
    """Strict CORS origin validation preventing prefix/suffix spoofing."""
    if not origin:
        return False
    try:
        p = urllib.parse.urlparse(origin)
    except Exception:
        return False
    if p.scheme not in ("http", "https"):
        return False
    host = (p.hostname or "").lower()
    if host in ("localhost", "127.0.0.1", "::1") and p.scheme == "http":
        return True
    try:
        ip = ipaddress.ip_address(host)
        if allow_lan and CFG.get("lan_mode") is True and ip.is_private and p.scheme == "http":
            return True
    except ValueError:
        pass
    allowed_exact = {o.rstrip("/").lower() for o in CFG.get("allowed_origins", []) if isinstance(o, str)}
    return origin.rstrip("/").lower() in allowed_exact


def _prune_jobs_locked():
    if len(JOBS) <= 80:
        return
    now = time.time()
    stale = [k for k, v in JOBS.items() if v.get("status") != "running" and now - v.get("updated_ts", now) > 3600]
    for k in stale[: len(JOBS) - 60]:
        JOBS.pop(k, None)


def log_job(jid, m):
    with JOBS_LOCK:
        if jid in JOBS:
            logs = JOBS[jid]["logs"]
            logs.append(m)
            if len(logs) > 250:
                del logs[: len(logs) - 250]
            JOBS[jid]["updated_ts"] = time.time()


def set_job(jid, **kw):
    with JOBS_LOCK:
        if jid in JOBS:
            JOBS[jid].update(kw)
            JOBS[jid]["updated_ts"] = time.time()
        _prune_jobs_locked()


def run_cmd(cmd, jid=None):
    proc = subprocess.Popen(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        creationflags=NO_WIN,
    )
    lines = []
    for ln in proc.stdout:
        ln = ln.rstrip()
        if ln:
            lines.append(ln)
            if len(lines) > 500:
                lines.pop(0)
            if jid and (len(lines) % 4 == 0 or "ERROR" in ln or "100%" in ln):
                log_job(jid, ln[:140])
    proc.wait()
    return proc.returncode, "\n".join(lines)


def ts_to_sec(ts):
    parts = [int(float(x)) for x in str(ts).strip().split(":")]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return parts[0]


def _srt_ts_to_ms(ts_str):
    h, m, rest = ts_str.strip().split(":")
    s, ms = rest.replace(".", ",").split(",")
    return (int(h) * 3600 + int(m) * 60 + int(s)) * 1000 + int(ms)


def _ms_to_srt_ts(ms):
    ms = max(0, int(ms))
    s, rem_ms = divmod(ms, 1000)
    m, s = divmod(s, 60)
    h, m = divmod(m, 60)
    return f"{h:02d}:{m:02d}:{s:02d},{rem_ms:03d}"


def shift_srt_for_clip(src_srt, offset_sec, dst_srt):
    """Shift SRT subtitle timestamps by -offset_sec so burned captions align with --download-sections clips."""
    raw = Path(src_srt).read_text(encoding="utf-8", errors="replace")
    off_ms = int(max(0, offset_sec) * 1000)
    out_blocks = []
    idx = 1
    for blk in re.split(r"\r?\n\s*\r?\n", raw.strip()):
        ls = [x.strip() for x in blk.splitlines() if x.strip()]
        if len(ls) >= 3 and "-->" in ls[1]:
            try:
                a_str, b_str = [x.strip().split(" ")[0] for x in ls[1].split("-->")]
                a_ms = _srt_ts_to_ms(a_str) - off_ms
                b_ms = _srt_ts_to_ms(b_str) - off_ms
                if b_ms <= 0:
                    continue
                a_ms = max(0, a_ms)
                out_blocks.append(f"{idx}\n{_ms_to_srt_ts(a_ms)} --> {_ms_to_srt_ts(b_ms)}\n" + "\n".join(ls[2:]))
                idx += 1
            except Exception:
                continue
    Path(dst_srt).write_text("\n\n".join(out_blocks) + "\n", encoding="utf-8")
    return Path(dst_srt)


ALLOWED_IMAGE_PROXY_HOSTS = (
    "upload.wikimedia.org",
    "commons.wikimedia.org",
    "images.metmuseum.org",
    "www.artic.edu",
    "live.staticflickr.com",
    "api.openverse.org",
    "pixabay.com",
    "cdn.pixabay.com",
    "images.pexels.com",
    "images.unsplash.com",
    "archive.org",
)


def is_safe_public_image_url(url):
    try:
        p = urllib.parse.urlparse(str(url or "").strip())
        if p.scheme != "https":
            return False
        host = (p.hostname or "").lower()
        return any(host == h or host.endswith("." + h) for h in ALLOWED_IMAGE_PROXY_HOSTS)
    except Exception:
        return False


def get_duration_sec(media_path):
    try:
        rc, out = run_cmd([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", str(media_path)
        ])
        if rc == 0 and out.strip():
            return max(1.0, float(out.strip().splitlines()[-1]))
    except Exception:
        pass
    return 0.0


def audio_filter(trim_gaps, enhance_voice, bleep_ranges=None, clip_start_s=0):
    """Build FFmpeg audio filter chain including Smart Censor Bleep muting when requested."""
    fs = []
    if bleep_ranges:
        for rng in bleep_ranges:
            m = re.match(r"^\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—to]+\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*$", str(rng), re.I)
            if not m:
                continue
            s_abs = ts_to_sec(m.group(1))
            e_abs = ts_to_sec(m.group(2))
            s_rel = max(0.0, s_abs - clip_start_s)
            e_rel = max(s_rel + 0.1, e_abs - clip_start_s)
            if e_rel > s_rel:
                fs.append(f"volume=enable='between(t,{s_rel:.2f},{e_rel:.2f})':volume=0")
    if trim_gaps:
        fs.append("silenceremove=stop_periods=-1:stop_duration=0.45:stop_threshold=-34dB")
    if enhance_voice:
        fs.append(
            "highpass=f=60,"
            "afftdn=nf=-25,"
            "equalizer=f=110:t=q:w=1.1:g=4.0,"
            "equalizer=f=300:t=q:w=1.4:g=-2.5,"
            "equalizer=f=3200:t=q:w=1.2:g=3.0,"
            "equalizer=f=8500:t=q:w=1.4:g=2.2,"
            "acompressor=threshold=-16dB:ratio=2.5:attack=10:release=140:makeup=2,"
            "alimiter=limit=0.92,"
            "loudnorm=I=-14:TP=-1.0:LRA=9"
        )
    return ",".join(fs)


def worker_scan_channel(jid, chan_url):
    global CACHED_GEMS
    try:
        if not is_valid_youtube_url(chan_url):
            set_job(jid, status="error", error="Invalid YouTube channel/playlist URL.")
            return
        log_job(jid, f"Fetching recent 40 videos from {chan_url}...")
        cmd = ["yt-dlp", "--flat-playlist", "--playlist-end", "40", "--dump-json", "--", chan_url.strip()]
        rc, out = run_cmd(cmd)
        if rc != 0:
            set_job(jid, status="error", error=out[-220:])
            return
        vids = []
        for ln in out.splitlines():
            if not ln.startswith("{"):
                continue
            try:
                j = json.loads(ln)
                dur = int(j.get("duration") or 0)
                views = int(j.get("view_count") or 0)
                vid = j.get("id")
                if not vid or dur < 300:
                    continue
                vids.append({
                    "id": vid,
                    "title": j.get("title", "Untitled"),
                    "url": f"https://www.youtube.com/watch?v={vid}",
                    "views": views,
                    "dur_min": round(dur / 60, 1),
                })
            except Exception:
                continue
        if not vids:
            set_job(jid, status="error", error="No long videos found on this channel URL.")
            return
        med_views = sorted(v["views"] for v in vids)[len(vids) // 2]
        for v in vids:
            v["tag"] = "HIDDEN GEM" if v["views"] <= med_views else "PROVEN HIT"
        vids.sort(key=lambda x: (0 if x["tag"] == "HIDDEN GEM" else 1, -x["dur_min"], x["views"]))
        CACHED_GEMS = vids[:15]
        set_job(jid, status="done", gems=CACHED_GEMS)
        log_job(jid, f"Found {len(CACHED_GEMS)} top videos! Click 'Analyze' on any video for Step 2.")
    except Exception as e:
        set_job(jid, status="error", error=str(e))


def worker_analyze(jid, url, title):
    tmp_dir = ENGINE_DIR / f"__sub_{jid}"
    try:
        if not is_valid_youtube_url(url):
            set_job(jid, status="error", error="Invalid YouTube video URL.")
            return
        tmp_dir.mkdir(exist_ok=True)
        log_job(jid, "Downloading Hindi/English transcript via yt-dlp...")
        run_cmd(
            ["yt-dlp", "--skip-download", "--write-auto-sub", "--write-sub", "--sub-lang", "hi,en",
             "--convert-subs", "srt", "-o", str(tmp_dir / "sub.%(ext)s"), "--", url.strip()],
            jid,
        )
        srts = list(tmp_dir.glob("*.srt"))
        if not srts:
            set_job(jid, status="error", error="No subtitles available on this video.")
            return
        raw_srt = srts[0].read_text(encoding="utf-8", errors="replace")
        blocks = re.split(r"\n\s*\n", raw_srt)
        compact = []
        for b in blocks:
            ls = [x.strip() for x in b.splitlines() if x.strip()]
            if len(ls) >= 3 and "-->" in ls[1]:
                t0 = ls[1].split("-->")[0].split(",")[0].strip()
                txt = re.sub(r"<[^>]+>", "", " ".join(ls[2:]))
                compact.append(f"[{t0}] {txt}")
        transcript = "\n".join(compact)[:45000]
        (INBOX_DIR / f"transcript_{safe_name(title)[:35]}.txt").write_text(transcript, encoding="utf-8")

        key = CFG.get("gemini_api_key", "").strip()
        if not key:
            set_job(
                jid,
                status="done",
                transcript=transcript,
                warning="Transcript saved to 01_Inbox_Clips! Add Gemini API Key in Step 1 for automatic timestamp extraction.",
            )
            return

        log_job(jid, "Calling Gemini 2.5 AI to find Full Debates + Viral Shorts + Smart Bleeps...")
        prompt = f"""Analyze this Hindi/English YouTube live debate transcript and return STRICT JSON ONLY (no markdown fences) with keys:
"video_url": "{url}",
"video_title": "{title}",
"long_debates": [list of 1 to 3 COMPLETE debate segments (10-30 min each). CRITICAL: A debate MUST start from the exact beginning where the caller/topic starts and run cleanly to its complete conclusion — NEVER cut mid-debate. Each item: {{"title":"short_name","start":"HH:MM:SS","end":"HH:MM:SS","summary":"1-line Hindi summary","bleeps":["HH:MM:SS-HH:MM:SS" for any abusive/profane words to mute, else []]}}],
"viral_shorts": [list of 4 to 6 standalone viral Shorts (45-90 sec each) with fresh standalone hooks and complete punchlines. Same fields: title, start, end, summary, bleeps].

Transcript:
{transcript}"""
        req_body = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }).encode("utf-8")
        text_out = None
        last_err = None
        for model_name in ("gemini-4-hydrogen", "gemini-3.8-flash", "gemini-flash-latest", "gemini-2.5-flash"):
            try:
                req = urllib.request.Request(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={urllib.parse.quote(key)}",
                    data=req_body,
                    headers={"Content-Type": "application/json"},
                )
                with urllib.request.urlopen(req, timeout=60) as resp:
                    rj = json.loads(resp.read().decode("utf-8"))
                text_out = rj["candidates"][0]["content"]["parts"][0]["text"]
                break
            except Exception as api_err:
                last_err = api_err
        if not text_out:
            raise RuntimeError(f"Gemini analysis failed: {last_err}")

        plan = json.loads(text_out)
        PLAN_FILE.write_text(json.dumps(plan, indent=2, ensure_ascii=False), encoding="utf-8")
        set_job(jid, status="done", plan=plan, transcript=transcript)
        log_job(jid, "AI Plan ready! Review checkboxes above & approve clips.")
    except Exception as e:
        set_job(jid, status="error", error=str(e))
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def parse_ts_lines(raw):
    out = []
    for i, ln in enumerate(raw.splitlines(), 1):
        ln = ln.strip()
        if not ln:
            continue
        parts = [p.strip() for p in ln.split("|")]
        m = re.search(r"(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—to]+\s*(\d{1,2}:\d{2}(?::\d{2})?)", parts[0], re.I)
        if not m:
            continue
        label = safe_name(parts[1]) if len(parts) > 1 and not parts[1].upper().startswith("BLEEP:") else f"clip_{i:02d}"
        bleeps = []
        for p in parts[1:]:
            if p.upper().startswith("BLEEP:"):
                bleeps = [x.strip() for x in p[6:].split(",") if x.strip()]
        out.append({"start": m.group(1), "end": m.group(2), "label": label, "bleeps": bleeps})
    return out


def sanitize_overlay_text(raw):
    cleaned = re.sub(r"[^A-Za-z0-9 @._\-]", "", str(raw or "")).strip()
    return cleaned[:36]


def build_video_filter(watermark="", fade_edges=False, sub_path=None):
    vfs = []
    if fade_edges:
        vfs.append("fade=t=in:st=0:d=0.4")
    safe_wm = sanitize_overlay_text(watermark)
    if safe_wm:
        vfs.append(f"drawtext=text='{safe_wm}':fontcolor=white@0.85:fontsize=20:x=w-tw-20:y=h-th-20:box=1:boxcolor=black@0.45:boxborderw=6")
    if sub_path and Path(sub_path).exists():
        # Escape path for FFmpeg subtitles filter cleanly on Windows and Linux
        sp = str(Path(sub_path).resolve())
        if re.search(r"[^A-Za-z0-9_./:\\ -]", sp):
            # v232: a quote, bracket or Hindi letter in the save path breaks the subtitles filter: use a plain copy in temp
            try:
                fd, tmp_sub = tempfile.mkstemp(suffix=Path(sp).suffix or ".srt", prefix="ssiro_sub_")
                os.close(fd)
                shutil.copyfile(sp, tmp_sub)
                sp = tmp_sub
            except Exception:
                pass
        sub_esc = sp.replace("\\", "/").replace(":", "\\:")
        vfs.append(f"subtitles='{sub_esc}':force_style='Fontsize=18,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=3'")
    return ",".join(vfs)


def worker_extract(jid, url, raw_ts, skill, fmt, trim_gaps, enhance_voice, bleep_bad, max_mb=0, watermark="", burn_captions=False, fade_edges=False):
    sub_tmp = None
    try:
        if not is_valid_youtube_url(url):
            set_job(jid, status="error", error="Invalid YouTube video URL.")
            return
        clips = parse_ts_lines(raw_ts)
        if not clips:
            set_job(jid, status="error", error="No valid timestamps.")
            return
        fmt = "mp3" if fmt == "mp3" else "mp4"
        if fmt == "mp4" and burn_captions:
            sub_dir = INBOX_DIR / f"__cap_{jid}"
            sub_dir.mkdir(exist_ok=True)
            log_job(jid, "Fetching subtitles for Auto-Captions burn-in...")
            run_cmd(
                ["yt-dlp", "--skip-download", "--write-auto-sub", "--write-sub", "--sub-lang", "hi,en",
                 "--convert-subs", "srt", "-o", str(sub_dir / "cap.%(ext)s"), "--", url.strip()],
                jid,
            )
            srts = list(sub_dir.glob("*.srt"))
            if srts:
                sub_tmp = srts[0]
        created = []
        if trim_gaps and fmt == "mp4":
            log_job(jid, "Trim gaps works on MP3 (audio-only) clips only; MP4 clips keep their full timing so lips stay in sync.")
        for idx, c in enumerate(clips, 1):
            log_job(jid, f"[{idx}/{len(clips)}] Extracting {c['start']}-{c['end']} ({c['label']})...")
            tmp_tpl = str(INBOX_DIR / f"__tmp_{jid}_{idx}.%(ext)s")
            sec = f"*{c['start']}-{c['end']}"
            cmd = (
                ["yt-dlp", "--no-playlist", "--download-sections", sec, "-x", "--audio-format", "mp3", "--audio-quality", "192K", "-o", tmp_tpl, "--", url.strip()]
                if fmt == "mp3"
                else ["yt-dlp", "--no-playlist", "--download-sections", sec, "-f", "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/b", "--merge-output-format", "mp4", "-o", tmp_tpl, "--", url.strip()]
            )
            rc, out = run_cmd(cmd, jid)
            if rc != 0:
                log_job(jid, f"Error clip {idx}: {out[-150:]}")
                continue
            ms = list(INBOX_DIR.glob(f"__tmp_{jid}_{idx}.*"))
            if not ms:
                continue
            src = ms[0]
            ext = "mp3" if fmt == "mp3" else "mp4"
            dst = INBOX_DIR / f"{c['label']}.{ext}"
            k = 1
            while dst.exists():
                dst = INBOX_DIR / f"{c['label']}_{k}.{ext}"
                k += 1

            # Trim gaps removes silence from the audio only, so it is applied to audio-only output (an mp4 would lose lip sync)
            af = audio_filter(trim_gaps and fmt == "mp3", enhance_voice, c["bleeps"] if bleep_bad else [], ts_to_sec(c["start"]))
            if fmt == "mp3":
                fcmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src)] + (["-af", af] if af else []) + ["-b:a", "192k", str(dst)]
                frc, fout = run_cmd(fcmd)
                src.unlink(missing_ok=True)
                if frc != 0:
                    log_job(jid, f"FFmpeg audio failed for {c['label']}: {fout[-120:]}")
                    continue
            else:
                clip_sub = None
                if burn_captions and sub_tmp and Path(sub_tmp).exists():
                    clip_sub = INBOX_DIR / f"__cap_{jid}_{idx}.srt"
                    try:
                        shift_srt_for_clip(sub_tmp, ts_to_sec(c["start"]), clip_sub)
                    except Exception:
                        clip_sub = sub_tmp
                vf = build_video_filter(watermark=watermark, fade_edges=fade_edges, sub_path=clip_sub)
                need_v_reencode = src.suffix.lower() != ".mp4" or bool(vf)
                v_args = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p"] if need_v_reencode else ["-c:v", "copy"]
                if af or need_v_reencode:
                    fcmd = ["ffmpeg", "-y", "-loglevel", "error", "-i", str(src)] + (["-vf", vf] if vf else []) + v_args + (["-af", af] if af else []) + ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(dst)]
                    frc, fout = run_cmd(fcmd)
                    src.unlink(missing_ok=True)
                    if clip_sub and clip_sub != sub_tmp:
                        clip_sub.unlink(missing_ok=True)
                    if frc != 0:
                        log_job(jid, f"FFmpeg failed for {c['label']}: {fout[-120:]}")
                        continue
                else:
                    src.rename(dst)

            # Optional compression target (<42MB / <88MB)
            if fmt == "mp4" and max_mb and dst.exists():
                sz_mb = dst.stat().st_size / (1024 * 1024)
                if sz_mb > float(max_mb):
                    dur_s = get_duration_sec(dst) or max(10, ts_to_sec(c["end"]) - ts_to_sec(c["start"]))
                    total_kbps = (float(max_mb) * 8192.0) / max(dur_s, 10)
                    a_kbps = 96
                    v_kbps = max(240, min(3500, int(total_kbps - a_kbps)))
                    comp_dst = dst.with_name(f"{dst.stem}_under{int(max_mb)}MB.mp4")
                    ccmd = [
                        "ffmpeg", "-y", "-loglevel", "error", "-i", str(dst),
                        "-vf", "scale='min(1280,iw)':-2",
                        "-c:v", "libx264", "-preset", "slow",
                        "-b:v", f"{v_kbps}k", "-maxrate", f"{int(v_kbps*1.25)}k", "-bufsize", f"{v_kbps*2}k",
                        "-c:a", "aac", "-b:a", f"{a_kbps}k", "-movflags", "+faststart", str(comp_dst)
                    ]
                    crc, cout = run_cmd(ccmd)
                    if crc == 0:
                        created.append(comp_dst.name)
                    else:
                        log_job(jid, f"Compression skipped for {dst.name}: {cout[-100:]}")

            created.append(dst.name)
            log_job(jid, f"✓ Synced: {dst.name}")
        STATE_FILE.write_text(
            json.dumps({"updated_at": time.strftime("%Y-%m-%d %H:%M:%S"), "source_url": url, "requested_skill": skill, "inbox_clips": created}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        set_job(jid, status="done", files=created)
    except Exception as e:
        set_job(jid, status="error", error=str(e))
    finally:
        shutil.rmtree(INBOX_DIR / f"__cap_{jid}", ignore_errors=True)


def worker_merge(jid, items, out_name):
    lf = READY_DIR / f"__concat_{jid}.txt"
    try:
        valid_paths = []
        for it in items:
            if "/" not in str(it):
                continue
            b, n = str(it).split("/", 1)
            base_dir = INBOX_DIR if b == "inbox" else READY_DIR
            p = (base_dir / os.path.basename(n)).resolve()
            if p.exists() and p.is_file() and p.is_relative_to(base_dir.resolve()):
                valid_paths.append(p)
        if not valid_paths:
            set_job(jid, status="error", error="No valid source files selected to merge.")
            return
        with open(lf, "w", encoding="utf-8") as f:
            for p in valid_paths:
                f.write("file '" + str(p).replace("'", "'\\''") + "'\n")
        fn = safe_name(out_name)
        fn = fn if fn.lower().endswith(".mp4") else fn + ".mp4"
        dst = READY_DIR / fn
        rc, _ = run_cmd(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lf), "-c", "copy", "-movflags", "+faststart", str(dst)])
        if rc != 0:
            rc2, out2 = run_cmd(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(lf), "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(dst)])
            if rc2 != 0:
                set_job(jid, status="error", error=out2[-200:])
                return
        set_job(jid, status="done", files=[fn])
        log_job(jid, f"Merged: {fn}")
    except Exception as e:
        set_job(jid, status="error", error=str(e))
    finally:
        lf.unlink(missing_ok=True)


def safe_extract_zip(zip_path, dest_dir):
    dest_resolved = dest_dir.resolve()
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            target = (dest_resolved / info.filename).resolve()
            if not target.is_relative_to(dest_resolved):
                raise ValueError(f"Blocked unsafe zip path traversal: {info.filename}")
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info, "r") as src_f, open(target, "wb") as dst_f:
                shutil.copyfileobj(src_f, dst_f)


def worker_render_pkg(jid, fn):
    work = ENGINE_DIR / f"__render_{jid}"
    try:
        if not CFG.get("allow_pkg_scripts", False):
            set_job(
                jid,
                status="error",
                error="Security Policy: Arbitrary render_all.py execution is disabled by default. Set allow_pkg_scripts=true in studio_config.json only for trusted packages.",
            )
            return
        zp = (READY_DIR / os.path.basename(fn)).resolve()
        if not zp.exists() or not zp.is_relative_to(READY_DIR.resolve()):
            set_job(jid, status="error", error="Package zip not found in 03_Ready_From_AI.")
            return
        work.mkdir(exist_ok=True)
        safe_extract_zip(zp, work)
        sc = next(work.rglob("render_all.py"), None)
        if not sc:
            set_job(jid, status="error", error="render_all.py missing.")
            return
        rc, out = run_cmd([sys.executable, str(sc), str(READY_DIR)], jid)
        if rc != 0:
            set_job(jid, status="error", error=out[-220:])
            return
        set_job(jid, status="done")
        log_job(jid, "PC Render completed!")
    except Exception as e:
        set_job(jid, status="error", error=str(e))
    finally:
        shutil.rmtree(work, ignore_errors=True)


def scout_loop():
    last_run = 0.0
    while True:
        time.sleep(30)
        if CFG.get("scout_enabled") and is_valid_youtube_url(CFG.get("channel_url", "")):
            if time.time() - last_run >= 1800:
                last_run = time.time()
                jid = "auto_" + uuid.uuid4().hex[:5]
                with JOBS_LOCK:
                    JOBS[jid] = {"status": "running", "logs": [], "updated_ts": time.time()}
                worker_scan_channel(jid, CFG["channel_url"])


threading.Thread(target=scout_loop, daemon=True).start()

# v226: keep this PC's copy of the app, the engine and the Chrome extension folder up to date while the engine runs
# (every 3 h; the same checked, backed-up update that runs at start). Set "auto_update": false in studio_config.json to stop it.
UPDATE_STATE = {"at": 0.0, "changed": 0, "ext_dir": ""}


def app_version():
    """Version of the app files this engine serves (from sw.js), e.g. 255; 0 if unknown."""
    try:
        m = re.search(r"CACHE_NAME\s*=\s*'[^']*?v(\d+)'", (ROOT_DIR / "sw.js").read_text(encoding="utf-8"))
        return int(m.group(1)) if m else 0
    except Exception:
        return 0


def github_version():
    try:
        rq = urllib.request.Request("https://raw.githubusercontent.com/KUSHWAHABOYS/ssiro_yt_os/main/sw.js", headers={"User-Agent": "ssiro-engine"})
        m = re.search(rb"CACHE_NAME\s*=\s*'[^']*?v(\d+)'", urllib.request.urlopen(rq, timeout=15).read(20000))
        return int(m.group(1)) if m else 0
    except Exception:
        return 0


UPDATE_LOCK = threading.Lock()


def update_now():
    import engine_launcher
    with UPDATE_LOCK:
        n = engine_launcher.update_from_github()
        UPDATE_STATE.update(at=time.time(), changed=int(n or 0))
        return n


def self_update_loop():
    try:
        import engine_launcher
        UPDATE_STATE["ext_dir"] = str(engine_launcher.extension_dir())
    except Exception:
        return
    last = 0.0
    while True:
        time.sleep(10 * 60)
        if CFG.get("auto_update", True) is False:
            continue
        try:
            # v255: a tiny version check every 10 min; the full download only when there is something new (or every 3 h)
            if github_version() > app_version() or time.time() - last >= 3 * 3600:
                last = time.time()
                update_now()
        except Exception:
            pass


threading.Thread(target=self_update_loop, daemon=True).start()


# v258: the desktop app (EXE) has no Chrome extension. It leaves the prompt + pictures here for a moment; send.html, open in
# the normal Chrome where the SSIRO Bridge extension lives, picks them up with a one-time secret id and hands them over.
# Kept in memory only, never on disk, gone after 15 minutes.
BRIDGE = {}
BRIDGE_LOCK = threading.Lock()
BRIDGE_MAX_BODY = 40 * 1024 * 1024
BRIDGE_KEEP_SEC = 15 * 60


def _bridge_prune_locked():
    now = time.time()
    for k in [k for k, v in BRIDGE.items() if now - v["at"] > BRIDGE_KEEP_SEC]:
        BRIDGE.pop(k, None)
    for k in sorted(BRIDGE, key=lambda k: BRIDGE[k]["at"])[:-4]:
        BRIDGE.pop(k, None)


def bridge_put(d):
    """Checks a package from the app and keeps it. Returns its secret id, or '' when it is not usable."""
    if not isinstance(d, dict) or not isinstance(d.get("prompt"), str) or not d["prompt"].strip() or len(d["prompt"]) > 200_000:
        return ""
    imgs = [x for x in (d.get("images") or []) if isinstance(x, str) and x.startswith("data:image/")][:10]
    bid = secrets.token_urlsafe(24)
    with BRIDGE_LOCK:
        BRIDGE[bid] = {"at": time.time(), "back": [], "pkg": {
            "target": "gemini" if d.get("target") == "gemini" else "chatgpt", "prompt": d["prompt"], "images": imgs,
            "code": re.sub(r"[^\w-]", "", str(d.get("code") or ""))[:12], "returnImages": d.get("returnImages") is True}}
        _bridge_prune_locked()
    return bid


def bridge_item(bid):
    with BRIDGE_LOCK:
        _bridge_prune_locked()
        return BRIDGE.get(str(bid or ""))


def find_chrome():
    """chrome.exe on this PC ('' if Chrome is not installed)."""
    if os.name == "nt":
        try:
            import winreg
            for root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
                try:
                    with winreg.OpenKey(root, r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe") as k:
                        f = winreg.QueryValue(k, None)
                        if f and os.path.isfile(f):
                            return f
                except OSError:
                    pass
        except ImportError:
            pass
        for base in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"):
            f = os.path.join(os.environ.get(base, ""), "Google", "Chrome", "Application", "chrome.exe")
            if os.path.isfile(f):
                return f
    return shutil.which("google-chrome") or ""


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *a):
        pass

    def _cors(self):
        o = self.headers.get("Origin", "")
        if is_allowed_origin(o):
            self.send_header("Access-Control-Allow-Origin", o)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-SSIRO-PIN")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Private-Network", "true")  # Chrome: public site -> localhost preflight

    def _host_ok(self):
        """Block DNS-rebinding: a web page on a domain that resolves to 127.0.0.1 must not reach the engine.
        Only raw IP addresses, localhost, or names listed in studio_config.json "allowed_hosts" are accepted."""
        host = (self.headers.get("Host") or "").strip().lower()
        if not host:
            return True
        if host.startswith("["):
            name = host[1:host.find("]")] if "]" in host else host
        else:
            name = host.rsplit(":", 1)[0] if host.count(":") == 1 else host
        if name in ("localhost",) or name in {str(h).lower() for h in CFG.get("allowed_hosts", []) if isinstance(h, str)}:
            return True
        try:
            ipaddress.ip_address(name)
            return True
        except ValueError:
            pass
        self.send_response(403)
        self.send_header("Content-Length", "0")
        self.end_headers()
        return False

    def _local_trusted(self):
        """The app on this same PC connects without a PIN. Wi-Fi/LAN devices and tunnels (forwarded headers,
        public Host names) still need the PIN, and other websites (foreign Origin / cross-site requests) are refused."""
        try:
            ip = ipaddress.ip_address(self.client_address[0])
            if getattr(ip, "ipv4_mapped", None):
                ip = ip.ipv4_mapped
            if not ip.is_loopback:
                return False
        except ValueError:
            return False
        for h in ("X-Forwarded-For", "Forwarded", "X-Real-IP", "CF-Connecting-IP", "X-Forwarded-Host", "True-Client-IP"):
            if self.headers.get(h):
                return False
        host = (self.headers.get("Host") or "").strip().lower()
        name = host[1:host.find("]")] if host.startswith("[") and "]" in host else host.rsplit(":", 1)[0]
        if name not in ("localhost", "127.0.0.1", "::1"):
            return False
        origin = self.headers.get("Origin", "")
        if origin:
            # v232: a page from another machine on the LAN (router, someone's server) open in this PC's browser is
            # never trusted without the PIN, even with lan_mode on; only localhost pages and the app's own origins are
            return is_allowed_origin(origin, allow_lan=False)
        return (self.headers.get("Sec-Fetch-Site") or "same-origin").lower() in ("same-origin", "none")

    def _pin_check(self):
        if self._local_trusted():
            return True, False
        client_ip = self.client_address[0]
        now = time.time()
        with PIN_LOCK:
            rec = PIN_ATTEMPTS.get(client_ip)
            if rec and rec["locked_until"] > now:
                return False, True
        supplied = self.headers.get("X-SSIRO-PIN", "")
        ok = bool(supplied) and secrets.compare_digest(str(supplied).encode("utf-8"), str(CFG["pin"]).encode("utf-8"))
        with PIN_LOCK:
            if ok:
                PIN_ATTEMPTS.pop(client_ip, None)
                if CFG.get("paired") is not True:
                    CFG["paired"] = True
                    try:
                        save_cfg()
                    except Exception:
                        pass
            else:
                rec = PIN_ATTEMPTS.setdefault(client_ip, {"fails": 0, "locked_until": 0.0})
                rec["fails"] += 1
                if rec["fails"] >= PIN_MAX_FAILS:
                    rec["locked_until"] = now + PIN_LOCKOUT_SEC
                    rec["fails"] = 0
        return ok, False

    def _json(self, obj, code=200):
        b = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _read_content_length(self, max_allowed):
        raw = self.headers.get("Content-Length", "0")
        try:
            n = int(raw)
        except ValueError:
            return None
        if n < 0 or n > max_allowed:
            return None
        return n

    def _read_json(self, max_allowed=MAX_JSON_BODY):
        n = self._read_content_length(max_allowed)
        if not n:
            return None
        try:
            return json.loads(self.rfile.read(n).decode("utf-8"))
        except Exception:
            return None

    def do_OPTIONS(self):
        if not self._host_ok():
            return
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if not self._host_ok():
            return
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path in ("/", "/index.html", "/manifest.json", "/sw.js", "/icon-192.png", "/icon-512.png") or parsed.path.startswith(("/icons/", "/vendor/", "/styles/", "/js/", "/fonts/")):
            rel = "index.html" if parsed.path == "/" else parsed.path.lstrip("/")
            _segs = rel.split("/")
            _low = rel.lower()
            if (".." in _segs or "\\" in rel or ":" in rel or "%" in rel or "\x00" in rel
                    or _low.startswith(("pc-engine/", "sync_local/")) or "/sync_local/" in _low
                    or any(sg.startswith("studio_config") or ".env" in sg for sg in _low.split("/"))):
                self.send_error(404)
                return
            app_live_dir = (SYNC_ROOT / "app_live").resolve()
            f = None
            if rel == "index.html" and app_live_dir.exists():
                cands = [p for p in app_live_dir.glob("index*.html") if p.is_file() and p.stat().st_size > 1000]
                if cands:
                    cands.sort(key=lambda p: p.stat().st_mtime, reverse=True)
                    f = cands[0]
            if f is None:
                live = (app_live_dir / rel).resolve()
                if live.exists() and live.is_file() and live.is_relative_to(app_live_dir):
                    f = live
            if f is None:
                root_cand = (ROOT_DIR / rel).resolve()
                if root_cand.exists() and root_cand.is_file() and root_cand.is_relative_to(ROOT_DIR.resolve()) and not root_cand.is_relative_to(ENGINE_DIR.resolve()):
                    f = root_cand
                elif DOCS_DIR.exists():
                    docs_cand = (DOCS_DIR / rel).resolve()
                    if docs_cand.exists() and docs_cand.is_file() and docs_cand.is_relative_to(DOCS_DIR.resolve()):
                        f = docs_cand
            if f and f.exists():
                b = f.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", mimetypes.guess_type(str(f))[0] or "application/octet-stream")
                self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
                self.send_header("X-Frame-Options", "DENY")  # other sites cannot load the app inside a hidden frame
                self.send_header("X-Content-Type-Options", "nosniff")
                self.send_header("Referrer-Policy", "no-referrer")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                self.wfile.write(b)
                return
            self.send_error(404)
            return

        if parsed.path == "/send.html":
            f = ENGINE_DIR / "send.html"
            if not f.is_file():
                self.send_error(404)
                return
            b = f.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
            return
        if parsed.path.startswith("/pv/"):
            _q = urllib.parse.parse_qs(parsed.query or "")
            clipstudio.serve_preview(self, parsed.path.split("/")[-1].split(".")[0], download=(_q.get("dl", [""])[0] == "1"), name=_q.get("name", [""])[0])
            return
        ok, locked = self._pin_check()
        if locked:
            self._json({"error": "Too many failed PIN attempts. Try again in 5 minutes."}, 429)
            return
        if not ok:
            self._json({"error": "Unauthorized (send valid X-SSIRO-PIN header)"}, 401)
            return

        if parsed.path == "/api/locker/inbox":
            if not self._local_trusted():
                self._json({"error": "Only from this PC"}, 403)
                return
            self._json({"ok": True, "packs": locker_inbox()})
            return
        if parsed.path == "/api/bridge/get" or parsed.path == "/api/bridge/back":
            it = bridge_item(urllib.parse.parse_qs(parsed.query).get("id", [""])[0]) if self._local_trusted() else None
            if not it:
                self._json({"error": "expired"}, 404)
            elif parsed.path == "/api/bridge/get":
                it["seen"] = True
                self._json({"ok": True, **it["pkg"]})
            else:
                with BRIDGE_LOCK:
                    items, it["back"] = it["back"], []
                    it["at"] = time.time()  # the app is still waiting for the picture
                self._json({"ok": True, "seen": bool(it.get("seen")), "items": items})
        elif parsed.path == "/api/app-version":
            self._json({"version": app_version(), "latest": github_version()})
        elif parsed.path == "/api/status":
            self._json({
                "yt_dlp": bool(shutil.which("yt-dlp")),
                "ffmpeg": bool(shutil.which("ffmpeg")),
                "ffprobe": bool(shutil.which("ffprobe")),
                "lan_url": f"http://{get_lan_ip()}:{PORT}",
                "sync_root": str(SYNC_ROOT),
                "output_dir": str(clipstudio.default_output_dir()),
                "channel_url": CFG.get("channel_url", ""),
                "has_gemini_key": bool(CFG.get("gemini_api_key")),
                "scout_enabled": bool(CFG.get("scout_enabled")),
                "cached_gems": CACHED_GEMS,
                "version": ENGINE_VERSION,
                "no_pin_local": True,
                "wifi_pin": str(CFG["pin"]) if self._local_trusted() else "",  # shown only to the app on this same PC
                "lan_mode": CFG.get("lan_mode") is True,
                "ota_mode": "Full Auto-Update (UI + Engine)",
                "extension_dir": UPDATE_STATE.get("ext_dir", "") if self._local_trusted() else "",
                "last_update": UPDATE_STATE.get("at", 0),
            })
        elif parsed.path == "/api/ollama/status":
            self._json(get_ollama_status())
        elif parsed.path == "/api/sysinfo":
            try:
                self._json(get_sysinfo())
            except Exception as ex:
                self._json({"error": f"sysinfo failed: {ex}"}, 500)
        elif parsed.path == "/api/skills":
            self._json({"skills": load_skills()})
        elif parsed.path == "/api/load_drive_plan":
            if PLAN_FILE.exists():
                try:
                    self._json({"ok": True, "plan": json.loads(PLAN_FILE.read_text(encoding="utf-8"))})
                except Exception as e:
                    self._json({"ok": False, "error": f"Corrupt clip_plan.json: {e}"}, 500)
            else:
                self._json({"ok": False, "error": "No clip_plan.json in SSIRO_Studio_Sync yet."})
        elif parsed.path == "/api/files":
            def ls(d):
                return [
                    {"name": p.name, "size_mb": round(p.stat().st_size / 1048576, 2)}
                    for p in sorted(d.iterdir(), key=lambda x: x.stat().st_mtime, reverse=True)
                    if p.is_file() and not p.name.startswith("__")
                ] if d.exists() else []
            music = [{"name": p.name, "size_mb": round(p.stat().st_size / 1048576, 2), "source": "Built-in"} for p in sorted(BUILTIN_AUDIO_DIR.glob("*")) if p.is_file()]
            dm = detect_drive_music_dir()
            if dm:
                seen = {m["name"] for m in music}
                for p in sorted(dm.glob("*")):
                    if p.is_file() and p.suffix.lower() in (".mp3", ".wav") and p.name not in seen:
                        music.append({"name": p.name, "size_mb": round(p.stat().st_size / 1048576, 2), "source": "Drive"})
            self._json({"inbox": ls(INBOX_DIR), "proofs": ls(PROOFS_DIR), "ready": ls(READY_DIR), "music": music})
        elif parsed.path.startswith("/api/job/"):
            with JOBS_LOCK:
                self._json(JOBS.get(parsed.path.split("/")[-1], {"status": "error", "error": "Unknown"}))
        elif parsed.path == "/api/image_proxy":
            qs = urllib.parse.parse_qs(parsed.query)
            img_url = (qs.get("url", [""])[0] or "").strip()
            if not is_safe_public_image_url(img_url):
                self._json({"error": "Blocked or invalid public image URL"}, 400)
                return
            try:
                req = urllib.request.Request(img_url, headers={"User-Agent": "SSIRO-Studio-OS/4.5"})
                with urllib.request.urlopen(req, timeout=15) as resp:
                    ctype = resp.headers.get("Content-Type", "image/jpeg").split(";")[0].strip()
                    if not ctype.startswith("image/"):
                        self._json({"error": "Target is not an image"}, 400)
                        return
                    data = resp.read(8 * 1024 * 1024)
                self.send_response(200)
                self._cors()
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "public, max-age=3600")
                self.end_headers()
                self.wfile.write(data)
            except Exception as e:
                self._json({"error": f"Image proxy failed: {e}"}, 502)
        elif parsed.path.startswith("/download/"):
            pts = parsed.path.split("/", 3)
            if len(pts) < 4 or not pts[3]:
                self.send_error(400)
                return
            b, fn = pts[2], os.path.basename(urllib.parse.unquote(pts[3]))
            bucket_map = {"ready": READY_DIR, "inbox": INBOX_DIR, "proofs": PROOFS_DIR, "music": BUILTIN_AUDIO_DIR}
            if b not in bucket_map:
                self.send_error(404)
                return
            base_d = bucket_map[b].resolve()
            t = (base_d / fn).resolve()
            if b == "music" and not t.exists():
                dm = detect_drive_music_dir()
                if dm:
                    base_d = dm.resolve()
                    t = (base_d / fn).resolve()
            if not t.exists() or not t.is_file() or not t.is_relative_to(base_d):
                self.send_error(404)
                return
            self.send_response(200)
            self._cors()
            self.send_header("Content-Type", mimetypes.guess_type(str(t))[0] or "application/octet-stream")
            self.send_header("Content-Disposition", f'attachment; filename="{safe_name(t.name)}"')
            self.send_header("Content-Length", str(t.stat().st_size))
            self.end_headers()
            with open(t, "rb") as f:
                shutil.copyfileobj(f, self.wfile)
        else:
            self.send_error(404)

    def do_POST(self):
        if not self._host_ok():
            return
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        if parsed.path == "/api/pair":  # one-time auto pairing: only until a PIN has been used successfully
            try:
                n = self._read_content_length(2048)
                np = str(json.loads(self.rfile.read(n).decode("utf-8")).get("pin", "")).strip() if n else ""
            except Exception:
                np = ""
            try:
                _cip = ipaddress.ip_address(self.client_address[0])
                _cip = getattr(_cip, "ipv4_mapped", None) or _cip
                _loop = _cip.is_loopback
            except Exception:
                _loop = False
            if not _loop or CFG.get("paired") is True or not is_allowed_origin(self.headers.get("Origin", "")) or not re.fullmatch(r"\d{6}", np):
                self._json({"error": "Pairing not allowed"}, 403)
                return
            CFG["pin"] = np
            CFG["paired"] = True
            save_cfg()
            self._json({"ok": True})
            return
        ok, locked = self._pin_check()
        if locked:
            self._json({"error": "Too many failed PIN attempts. Try again in 5 minutes."}, 429)
            return
        if not ok:
            self._json({"error": "Unauthorized (send valid X-SSIRO-PIN header)"}, 401)
            return

        if parsed.path == "/api/locker/save":
            if not self._local_trusted():
                self._json({"error": "Only from this PC"}, 403)
                return
            try:
                where = locker_save(self._read_json(BRIDGE_MAX_BODY))
            except OSError as e:
                self._json({"error": f"Folder not writable: {e}"[:200]}, 500)
                return
            self._json({"ok": True, **where} if where else {"error": "Nothing to save"}, 200 if where else 400)
            return
        if parsed.path in ("/api/bridge/put", "/api/bridge/back", "/api/bridge/chrome"):
            if not self._local_trusted():
                self._json({"error": "Only from this PC"}, 403)
                return
            d = self._read_json(BRIDGE_MAX_BODY)
            if parsed.path == "/api/bridge/put":
                bid = bridge_put(d)
                self._json({"ok": True, "id": bid} if bid else {"error": "Nothing to send"}, 200 if bid else 400)
                return
            bid = str((d or {}).get("id") or "") if isinstance(d, dict) else ""
            it = bridge_item(bid)
            if not it:
                self._json({"error": "expired"}, 404)
                return
            if parsed.path == "/api/bridge/back":
                with BRIDGE_LOCK:
                    it["back"] = (it["back"] + [d.get("item")])[-8:]
                self._json({"ok": True})
                return
            chrome = find_chrome()
            if chrome:
                subprocess.Popen([chrome, f"http://127.0.0.1:{PORT}/send.html#id={bid}&x=1"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            self._json({"ok": bool(chrome)})
            return

        if parsed.path == "/api/app-update":  # the app's Update button when the page is served by this engine
            if not self._local_trusted():
                self._json({"error": "Only from this PC"}, 403)
                return
            before = app_version()
            try:
                n = update_now()
            except Exception:
                n = None
            self._json({"ok": n is not None, "before": before, "version": app_version(), "changed": int(n or 0)})
            return

        if parsed.path == "/api/ollama/install":
            if not OLLAMA_STATE["installing"]:
                threading.Thread(target=_ollama_install_worker, args=("qwen2.5:3b",), daemon=True).start()
            self._json({"ok": True, **get_ollama_status()})
            return

        if parsed.path == "/api/nvidia-proxy":
            length = self._read_content_length(2 * 1024 * 1024)
            if length is None:
                self._json({"error": "Invalid or too large Content-Length"}, 413)
                return
            try:
                req_data = json.loads(self.rfile.read(length).decode("utf-8"))
            except Exception:
                self._json({"error": "Invalid JSON body"}, 400)
                return
            sub_path = str(req_data.get("path") or "chat/completions").lstrip("/")
            if sub_path not in ("chat/completions", "models"):
                self._json({"error": "Unsupported NVIDIA endpoint"}, 400)
                return
            api_key = str(req_data.get("apiKey") or "").strip()
            if not api_key:
                self._json({"error": "Missing NVIDIA API key"}, 400)
                return
            method = "GET" if str(req_data.get("method") or "POST").upper() == "GET" else "POST"
            url = f"https://integrate.api.nvidia.com/v1/{sub_path}"
            headers = {"Authorization": f"Bearer {api_key}", "Accept": "application/json", "User-Agent": "SSIRO-YT-OS/1.0"}
            body_bytes = None
            if method == "POST":
                headers["Content-Type"] = "application/json"
                body_bytes = json.dumps(req_data.get("payload") or {}).encode("utf-8")
            try:
                req = urllib.request.Request(url, data=body_bytes, headers=headers, method=method)
                with urllib.request.urlopen(req, timeout=45) as resp:
                    raw = resp.read()
                    self.send_response(resp.status)
                    self._cors()
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(raw)))
                    self.end_headers()
                    self.wfile.write(raw)
            except urllib.error.HTTPError as he:
                raw = he.read() if he.fp else b'{"error":"NVIDIA HTTP error"}'
                self.send_response(he.code)
                self._cors()
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
            except Exception as ex:
                self._json({"error": f"NVIDIA proxy error: {str(ex)}"}, 502)
            return

        if parsed.path == "/api/ollama-proxy":
            body = self._read_json() or {}
            try:
                req = urllib.request.Request(
                    "http://127.0.0.1:11434/v1/chat/completions",
                    data=json.dumps(body).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=120) as resp:
                    raw = resp.read()
                    self.send_response(resp.status)
                    self._cors()
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(raw)))
                    self.end_headers()
                    self.wfile.write(raw)
            except urllib.error.HTTPError as he:
                raw = he.read() if he.fp else b'{"error":"Ollama HTTP error"}'
                self.send_response(he.code)
                self._cors()
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
            except Exception as ex:
                self._json({"error": f"Ollama proxy error: {str(ex)}"}, 502)
            return

        if parsed.path == "/api/yt_info":
            body = self._read_json() or {}
            yt_url = str(body.get("url", "")).strip()
            if not is_valid_youtube_url(yt_url):
                self._json({"error": "Invalid YouTube URL"}, 400)
                return
            try:
                rc, out = run_cmd([
                    "yt-dlp", "--js-runtimes", "node", "--no-playlist", "--skip-download",
                    "--print", "%(title)s\t%(duration)s", "--", yt_url,
                ])
                title, duration = "", 0
                for ln in reversed(out.splitlines()):
                    if "\t" in ln and not ln.startswith("["):
                        parts = ln.split("\t", 1)
                        title = parts[0].strip()
                        try:
                            duration = int(float(parts[1].strip()))
                        except Exception:
                            duration = 0
                        break
                self._json({"title": title, "duration": duration})
            except Exception as ex:
                self._json({"error": str(ex)}, 500)
            return

        if parsed.path == "/api/yt_transcript":
            body = self._read_json() or {}
            yt_url = str(body.get("url", "")).strip()
            groq_key = str(body.get("groq_key", "")).strip()
            try:
                start_sec = max(0, int(float(body.get("start_sec") or 0)))
                end_sec = max(0, int(float(body.get("end_sec") or 0)))
            except (TypeError, ValueError, OverflowError):
                self._json({"error": "Invalid start_sec / end_sec"}, 400)
                return
            if not is_valid_youtube_url(yt_url):
                self._json({"error": "Invalid YouTube URL"}, 400)
                return
            tmp_dir = Path(tempfile.mkdtemp(prefix="ssiro_tr_"))
            try:
                rc, out = run_cmd([
                    "yt-dlp", "--js-runtimes", "node", "--skip-download",
                    "--write-auto-sub", "--write-sub",
                    "--sub-lang", "hi,en", "--convert-subs", "srt",
                    "--print", "%(title)s\t%(duration)s", "--no-simulate",
                    "-o", str(tmp_dir / "sub.%(ext)s"), "--", yt_url,
                ])
                title, duration = "", 0
                for ln in reversed(out.splitlines()):
                    if "\t" in ln and not ln.startswith("["):
                        parts = ln.split("\t", 1)
                        title = parts[0].strip()
                        try:
                            duration = int(float(parts[1].strip()))
                        except Exception:
                            duration = 0
                        break
                srts = sorted(tmp_dir.glob("*.srt"), key=lambda p: (0 if ".hi." in p.name else 1, p.name))
                items = []
                if srts:
                    raw_srt = srts[0].read_text(encoding="utf-8", errors="replace")
                    last_txt = ""
                    for blk in re.split(r"\n\s*\n", raw_srt):
                        ls = [x.strip() for x in blk.splitlines() if x.strip()]
                        if len(ls) >= 3 and "-->" in ls[1]:
                            t0 = ls[1].split("-->")[0].split(",")[0].strip()
                            txt = re.sub(r"<[^>]+>", "", " ".join(ls[2:])).strip()
                            if not txt or txt == last_txt:
                                continue
                            last_txt = txt
                            try:
                                sec = ts_to_sec(t0)
                            except Exception:
                                sec = 0
                            items.append({"t": sec, "tc": t0, "text": txt})
                    self._json({"title": title, "duration": duration, "items": items, "source": "subtitles"})
                    return

                if not groq_key:
                    self._json({"error": "YouTube blocked subtitles (429) and no Groq key was provided for audio transcription."}, 404)
                    return

                # Fallback: download low-bitrate audio once (cached by video ID) & transcribe slice via Groq Whisper
                m_vid = re.search(r"(?:v=|youtu\.be/|shorts/|live/)([\w-]{11})", yt_url)
                vid_id = m_vid.group(1) if m_vid else uuid.uuid4().hex[:11]
                aud_cache_dir = Path(tempfile.gettempdir()) / "ssiro_aud_cache"
                aud_cache_dir.mkdir(exist_ok=True)
                aud_file = next((p for p in aud_cache_dir.glob(f"{vid_id}.*") if not p.name.endswith(".part") and p.stat().st_size > 10000), None)
                if not aud_file:
                    rc_a, out_a = run_cmd([
                        "yt-dlp", "--js-runtimes", "node", "--no-playlist",
                        "-f", "ba[abr<=70]/ba",
                        "-o", str(aud_cache_dir / f"{vid_id}.%(ext)s"), "--", yt_url,
                    ])
                    aud_file = next((p for p in aud_cache_dir.glob(f"{vid_id}.*") if not p.name.endswith(".part") and p.stat().st_size > 10000), None)
                if not aud_file or not aud_file.exists():
                    self._json({"error": f"Audio download failed: {out_a[-200:] if 'out_a' in locals() else 'not found'}"}, 500)
                    return

                # Fast-seek slice & split into 20-min 32kbps mono MP3 chunks (~4.8MB each, well under Groq's 25MB limit)
                chunk_pat = str(tmp_dir / "chunk_%03d.mp3")
                ff_cmd = ["ffmpeg", "-y"]
                if start_sec > 0:
                    ff_cmd += ["-ss", str(start_sec)]
                if end_sec > start_sec:
                    ff_cmd += ["-t", str(end_sec - start_sec)]
                ff_cmd += [
                    "-i", str(aud_file),
                    "-vn", "-ac", "1", "-ar", "16000", "-b:a", "32k",
                    "-f", "segment", "-segment_time", "1200", chunk_pat,
                ]
                run_cmd(ff_cmd)
                chunks = sorted(tmp_dir.glob("chunk_*.mp3"))
                if not chunks:
                    self._json({"error": "FFmpeg audio slicing produced no chunks."}, 500)
                    return

                def _fmt_tc(s):
                    s = max(0, int(s))
                    h, rem = divmod(s, 3600)
                    m, x = divmod(rem, 60)
                    return f"{h}:{m:02d}:{x:02d}" if h else f"{m}:{x:02d}"

                base_offset = start_sec
                for idx, ch in enumerate(chunks):
                    boundary = f"----SSIRO{uuid.uuid4().hex}"
                    ch_bytes = ch.read_bytes()
                    parts_b = [
                        f"--{boundary}\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\nwhisper-large-v3-turbo\r\n".encode(),
                        f"--{boundary}\r\nContent-Disposition: form-data; name=\"response_format\"\r\n\r\nverbose_json\r\n".encode(),
                        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"{ch.name}\"\r\nContent-Type: audio/mpeg\r\n\r\n".encode(),
                        ch_bytes,
                        f"\r\n--{boundary}--\r\n".encode(),
                    ]
                    req = urllib.request.Request(
                        "https://api.groq.com/openai/v1/audio/transcriptions",
                        data=b"".join(parts_b),
                        headers={
                            "Authorization": f"Bearer {groq_key}",
                            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
                            "Accept": "application/json",
                            "Content-Type": f"multipart/form-data; boundary={boundary}",
                        },
                        method="POST",
                    )
                    try:
                        with urllib.request.urlopen(req, timeout=120) as resp:
                            wdata = json.loads(resp.read().decode("utf-8"))
                    except urllib.error.HTTPError as whe:
                        if items:
                            break
                        err_b = whe.read().decode("utf-8", errors="replace")[:180]
                        self._json({"error": f"Groq Whisper HTTP {whe.code}: {err_b}"}, whe.code)
                        return
                    segs = wdata.get("segments") or []
                    if segs:
                        for sg in segs:
                            t_abs = int(base_offset + idx * 1200 + float(sg.get("start") or 0))
                            txt = str(sg.get("text") or "").strip()
                            if txt:
                                items.append({"t": t_abs, "tc": _fmt_tc(t_abs), "text": txt})
                    elif wdata.get("text"):
                        t_abs = int(base_offset + idx * 1200)
                        items.append({"t": t_abs, "tc": _fmt_tc(t_abs), "text": str(wdata["text"]).strip()})

                self._json({"title": title, "duration": duration, "items": items, "source": "groq-whisper"})
            except Exception as ex:
                self._json({"error": f"Transcript fetch failed: {ex}"}, 500)
            finally:
                shutil.rmtree(tmp_dir, ignore_errors=True)
            return

        if parsed.path == "/api/upload_raw":
            length = self._read_content_length(MAX_UPLOAD_BYTES)
            if length is None:
                self._json({"error": "Invalid or too large Content-Length"}, 413)
                return
            raw_fn = safe_name(qs.get("filename", ["file.bin"])[0])
            ext = Path(raw_fn).suffix.lower()
            is_a = ext in (".wav", ".mp3", ".m4a", ".flac", ".ogg")
            is_v = ext in (".mp4", ".mov", ".mkv", ".webm")
            dest = INBOX_DIR if (is_a or is_v) else PROOFS_DIR
            tmp = dest / f"__up_{uuid.uuid4().hex[:6]}_{raw_fn}"
            with open(tmp, "wb") as f:
                rem = length
                while rem > 0:
                    ch = self.rfile.read(min(1048576, rem))
                    if not ch:
                        break
                    f.write(ch)
                    rem -= len(ch)
            if rem > 0:  # connection dropped mid-upload: never keep a cut-off file
                try:
                    tmp.unlink()
                except OSError:
                    pass
                self._json({"error": "Upload incomplete"}, 400)
                return
            do_c = qs.get("compress", ["1"])[0] == "1"
            do_p = qs.get("polish", ["1"])[0] == "1"
            target_ext = ".mp3" if is_a else (".mp4" if is_v else ext)
            fin = dest / f"{Path(raw_fn).stem}{target_ext}"
            k = 1
            while fin.exists():
                fin = dest / f"{Path(raw_fn).stem}_{k}{target_ext}"
                k += 1
            if (is_a or is_v) and (do_c or do_p):
                af = audio_filter(is_a, do_p)
                cmd = (
                    ["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp)] + (["-af", af] if af else []) + ["-b:a", "192k", str(fin)]
                    if is_a
                    else ["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp), "-vf", "scale='min(1280,iw)':-2", "-c:v", "libx264", "-preset", "veryfast", "-crf", "25", "-pix_fmt", "yuv420p"]
                    + (["-af", af] if af else [])
                    + ["-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(fin)]
                )
                rc, _ = run_cmd(cmd)
                if rc == 0:
                    tmp.unlink(missing_ok=True)
                else:
                    fin = dest / raw_fn
                    tmp.rename(fin)
            else:
                tmp.rename(fin)
            self._json({"ok": True, "saved_name": fin.name, "folder": dest.name, "size_mb": round(fin.stat().st_size / 1048576, 2)})
            return

        length = self._read_content_length(MAX_JSON_BODY)
        if length is None:
            self._json({"error": "Invalid or oversized JSON payload"}, 413)
            return
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            if not isinstance(body, dict):
                raise ValueError("JSON body must be an object")
        except Exception as e:
            self._json({"error": f"Invalid JSON: {e}"}, 400)
            return

        if parsed.path == "/api/scout/config":
            if body.get("channel_url"):
                cu = str(body["channel_url"]).strip()
                if not is_valid_youtube_url(cu):
                    self._json({"error": "Invalid YouTube channel URL"}, 400)
                    return
                CFG["channel_url"] = cu
            if body.get("gemini_api_key"):
                CFG["gemini_api_key"] = str(body["gemini_api_key"]).strip()
            save_cfg()
            self._json({"ok": True})
        elif parsed.path == "/api/scout/toggle":
            CFG["scout_enabled"] = bool(body.get("enabled", False))
            save_cfg()
            self._json({"enabled": CFG["scout_enabled"]})
        elif parsed.path == "/api/scout/scan":
            cu = body.get("channel_url") or CFG.get("channel_url", "")
            if not is_valid_youtube_url(cu):
                self._json({"error": "Provide a valid YouTube channel URL"}, 400)
                return
            jid = uuid.uuid4().hex[:8]
            with JOBS_LOCK:
                JOBS[jid] = {"status": "running", "logs": ["Starting channel scan..."], "updated_ts": time.time()}
            threading.Thread(target=worker_scan_channel, args=(jid, cu), daemon=True).start()
            self._json({"job_id": jid})
        elif parsed.path == "/api/scout/analyze":
            u = body.get("url", "")
            if not is_valid_youtube_url(u):
                self._json({"error": "Provide a valid YouTube video URL"}, 400)
                return
            jid = uuid.uuid4().hex[:8]
            with JOBS_LOCK:
                JOBS[jid] = {"status": "running", "logs": ["Starting AI analysis..."], "updated_ts": time.time()}
            threading.Thread(target=worker_analyze, args=(jid, u, str(body.get("title", "Video"))), daemon=True).start()
            self._json({"job_id": jid})
        elif parsed.path == "/api/extract":
            u = body.get("url", "")
            if not is_valid_youtube_url(u):
                self._json({"error": "Provide a valid YouTube video URL"}, 400)
                return
            jid = uuid.uuid4().hex[:8]
            with JOBS_LOCK:
                JOBS[jid] = {"status": "running", "logs": ["Starting extraction..."], "updated_ts": time.time()}
            threading.Thread(
                target=worker_extract,
                args=(
                    jid,
                    u,
                    str(body.get("timestamps", "")),
                    str(body.get("skill", "dhruv-rathee-explainer-editor")),
                    str(body.get("fmt", "mp4")),
                    bool(body.get("trim_gaps", False)),
                    bool(body.get("enhance_voice", True)),
                    bool(body.get("bleep_bad", True)),
                    int(body.get("max_mb", 0) or 0),
                    str(body.get("watermark", "")),
                    bool(body.get("burn_captions", False)),
                    bool(body.get("fade_edges", False)),
                ),
                daemon=True,
            ).start()
            self._json({"job_id": jid})
        elif parsed.path == "/api/merge":
            jid = uuid.uuid4().hex[:8]
            with JOBS_LOCK:
                JOBS[jid] = {"status": "running", "logs": ["Merging..."], "updated_ts": time.time()}
            threading.Thread(target=worker_merge, args=(jid, body.get("files", []), str(body.get("output_name", "Merged.mp4"))), daemon=True).start()
            self._json({"job_id": jid})
        elif parsed.path == "/api/render_pkg":
            jid = uuid.uuid4().hex[:8]
            with JOBS_LOCK:
                JOBS[jid] = {"status": "running", "logs": ["Checking render package..."], "updated_ts": time.time()}
            threading.Thread(target=worker_render_pkg, args=(jid, str(body.get("filename", ""))), daemon=True).start()
            self._json({"job_id": jid})
        elif parsed.path == "/api/clip_delete":
            try:
                self._json({"ok": True, "deleted": clipstudio.delete_clip_file(body.get("path", ""), body.get("name", ""))})
            except PermissionError as ex:
                self._json({"error": str(ex)}, 403)
            except Exception as ex:
                self._json({"error": f"Delete failed: {ex}"}, 500)
        elif parsed.path == "/api/clip_preview":
            if not is_valid_youtube_url(body.get("url", "")):
                self._json({"error": "Invalid YouTube URL"}, 400)
                return
            self._json({"job_id": clipstudio.start_job(clipstudio.worker_preview, body["url"], body.get("ranges"), body.get("mode", "edges"))})
        elif parsed.path == "/api/clip_export":
            if not is_valid_youtube_url(body.get("url", "")):
                self._json({"error": "Invalid YouTube URL"}, 400)
                return
            self._json({"job_id": clipstudio.start_job(clipstudio.worker_export, body)})
        elif parsed.path == "/api/set_output":
            try:
                self._json({"ok": True, "output_dir": clipstudio.set_output_dir(body.get("path", ""))})
            except Exception as e:
                self._json({"error": f"Cannot use this folder: {e}"}, 400)
        elif parsed.path == "/api/pick_folder":
            d = clipstudio.pick_folder()
            if d:
                try:
                    d = clipstudio.set_output_dir(d)
                except Exception as e:
                    self._json({"error": str(e)}, 400)
                    return
            self._json({"output_dir": d})
        elif parsed.path == "/api/change_pin":
            np = str(body.get("new_pin", "")).strip()
            if len(np) < 6 or not np.isalnum():
                self._json({"error": "PIN must be at least 6 alphanumeric characters"}, 400)
                return
            CFG["pin"] = np
            save_cfg()
            self._json({"ok": True})
        elif parsed.path == "/api/clear_sync":
            sc = body.get("scope", "all")
            ds = []
            if sc in ("inbox", "all"):
                ds.append(INBOX_DIR)
            if sc in ("ready", "all"):
                ds.append(READY_DIR)
            if sc == "all":
                ds.append(PROOFS_DIR)
            n = 0
            for d in ds:
                if d.exists() and d.resolve().is_relative_to(SYNC_ROOT):
                    for p in d.iterdir():
                        if p.is_file():
                            p.unlink()
                            n += 1
            if sc in ("inbox", "all") and STATE_FILE.exists():
                STATE_FILE.unlink()
            self._json({"deleted": n, "ok": True})
        else:
            self.send_error(404)


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


import clipstudio  # noqa: E402
clipstudio.init(globals())

def _prune_aud_cache(max_age_s=2 * 86400):
    """Delete cached YouTube audio older than 2 days (it is only a transcription cache and can grow large)."""
    try:
        d = Path(tempfile.gettempdir()) / "ssiro_aud_cache"
        if not d.is_dir():
            return
        cutoff = time.time() - max_age_s
        for p in d.iterdir():
            try:
                if p.is_file() and p.stat().st_mtime < cutoff:
                    p.unlink()
            except OSError:
                pass
    except Exception:
        pass


if __name__ == "__main__":
    _prune_aud_cache()
    lan = CFG.get("lan_mode") is True
    bind_host = "0.0.0.0" if lan else "127.0.0.1"
    print(f"SSIRO Studio OS v4.5 PC Engine running at http://127.0.0.1:{PORT}" + (f" (LAN: http://{get_lan_ip()}:{PORT})" if lan else " (localhost only; set \"lan_mode\": true in studio_config.json for Wi-Fi access)"))
    print(f"This PC: no PIN needed.   Phone/Wi-Fi PIN: {CFG['pin']}   - keep this window open")
    Server((bind_host, PORT), Handler).serve_forever()
