#!/usr/bin/env python3
"""
SSIRO YT OS — Zero-CMD Auto Clipper (Local File / YouTube URL)
Double-click Start_SSIRO_Clipper.bat — no Command Prompt typing required!
Features: Real ffprobe duration, Studio Vocal EQ (-14 LUFS), Multi-Clip Batching & <88MB Gemini Compression.
"""
import os, re, shutil, subprocess, tkinter as tk, urllib.parse, uuid
from tkinter import filedialog, simpledialog, messagebox

OUT_DIR = r"D:\SSIRO_Clips"
TARGET_MAX_MB = 88.0
YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"}
STUDIO_AF = (
    "highpass=f=60,afftdn=nf=-25,"
    "equalizer=f=110:t=q:w=1.1:g=4.0,"
    "equalizer=f=300:t=q:w=1.4:g=-2.5,"
    "equalizer=f=3200:t=q:w=1.2:g=3.0,"
    "equalizer=f=8500:t=q:w=1.4:g=2.2,"
    "acompressor=threshold=-16dB:ratio=2.5:attack=10:release=140:makeup=2,"
    "alimiter=limit=0.92,loudnorm=I=-14:TP=-1.0:LRA=9"
)


def is_valid_youtube_url(url):
    u = (url or "").strip()
    if not u or u.startswith("-"):
        return False
    try:
        p = urllib.parse.urlparse(u)
        return p.scheme in ("http", "https") and (p.hostname or "").lower() in YOUTUBE_HOSTS
    except Exception:
        return False


def get_duration_sec(media_path):
    res = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", media_path],
        capture_output=True, text=True, check=False
    )
    try:
        return max(10.0, float(res.stdout.strip().splitlines()[-1]))
    except Exception:
        return 1200.0


def to_sec(ts):
    parts = [int(float(p)) for p in str(ts).strip().split(":")]
    if len(parts) == 3:
        return parts[0] * 3600 + parts[1] * 60 + parts[2]
    if len(parts) == 2:
        return parts[0] * 60 + parts[1]
    return parts[0]


def sanitize_overlay_text(raw):
    return re.sub(r"[^A-Za-z0-9 @._\-]", "", str(raw or "")).strip()[:36]


def export_gemini_safe(raw_path, gemini_path, dur_sec, is_vertical, polish_audio=True, watermark=""):
    total_kbps = (TARGET_MAX_MB * 8192.0) / max(dur_sec, 10.0)
    audio_kbps = 96
    video_kbps = max(240, min(3500, int(total_kbps - audio_kbps)))
    vf_parts = ["crop=ih*9/16:ih,scale=720:1280" if is_vertical else "scale=-2:720"]
    safe_wm = sanitize_overlay_text(watermark)
    if safe_wm:
        vf_parts.append(f"drawtext=text='{safe_wm}':fontcolor=white@0.85:fontsize=18:x=w-tw-16:y=h-th-16:box=1:boxcolor=black@0.45:boxborderw=5")
    cmd = ["ffmpeg", "-y", "-i", raw_path, "-vf", ",".join(vf_parts)]
    if polish_audio:
        cmd += ["-af", STUDIO_AF]
    cmd += [
        "-c:v", "libx264", "-preset", "slow",
        "-b:v", f"{video_kbps}k", "-maxrate", f"{int(video_kbps * 1.25)}k", "-bufsize", f"{video_kbps * 2}k",
        "-c:a", "aac", "-b:a", f"{audio_kbps}k", "-movflags", "+faststart", gemini_path
    ]
    subprocess.run(cmd, check=True)


def main():
    root = tk.Tk()
    root.withdraw()
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        messagebox.showerror("Missing FFmpeg", "FFmpeg/FFprobe PATH में नहीं मिला। कृपया पहले FFmpeg इंस्टॉल करें।")
        return

    global OUT_DIR
    try:
        os.makedirs(OUT_DIR, exist_ok=True)
    except OSError:  # no D: drive on this PC: use a folder in the user's home instead
        OUT_DIR = os.path.join(os.path.expanduser("~"), "SSIRO_Clips")
        os.makedirs(OUT_DIR, exist_ok=True)
    choice = messagebox.askyesnocancel(
        "SSIRO Auto-Clipper",
        "Yes = Select a Downloaded Video on your PC\nNo = Paste a YouTube Link (URL)\nCancel = Exit"
    )
    if choice is None:
        return

    temp_download = None
    try:
        if choice:
            src = filedialog.askopenfilename(title="Select Video / Debate File", filetypes=[("Video Files", "*.mp4 *.mkv *.mov *.webm")])
            if not src:
                return
        else:
            if not shutil.which("yt-dlp"):
                messagebox.showerror("Missing yt-dlp", "YouTube से डाउनलोड करने के लिए yt-dlp ज़रूरी है।")
                return
            yt_url = simpledialog.askstring("YouTube Link", "Paste YouTube Video / Live Link:")
            if not yt_url:
                return
            if not is_valid_youtube_url(yt_url):
                messagebox.showerror("Invalid URL", "कृपया केवल सही YouTube URL (https://youtube.com/... या youtu.be/...) डालें।")
                return
            temp_download = os.path.join(OUT_DIR, f"_downloaded_{uuid.uuid4().hex[:6]}.mp4")
            subprocess.run([
                "yt-dlp", "--force-overwrites",
                "-f", "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
                "--merge-output-format", "mp4",
                "-o", temp_download, "--", yt_url.strip()
            ], check=True)
            src = temp_download

        polish = messagebox.askyesno("Pro Studio Audio", "क्या Studio Vocal EQ (-14 LUFS Bass/Crisp Voice) लागू करना है?")
        wm_raw = simpledialog.askstring("Watermark (Optional)", "चैनल वॉटरमार्क लिखें (जैसे @DecodingIndology) या खाली छोड़ें:") or ""
        safe_wm = sanitize_overlay_text(wm_raw)
        timestamps = simpledialog.askstring(
            "Clip Timestamps",
            "Start-End डालें (जैसे 04:15-27:30, 27:30-51:40)\nया पूरा वीडियो <90MB Gemini कॉपी के लिए खाली छोड़ें:"
        )
        if timestamps and "-" in timestamps:
            created = []
            ranges = [r.strip() for r in re.split(r"[,;\n]+", timestamps) if r.strip()]
            for idx, r in enumerate(ranges, 1):
                m = re.search(r"(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—]+\s*(\d{1,2}:\d{2}(?::\d{2})?)", r)
                if not m:
                    continue
                st, en = m.group(1), m.group(2)
                dur = max(10, to_sec(en) - to_sec(st))
                is_vert = dur <= 185 and messagebox.askyesno("Vertical Short?", f"Clip {idx} ({st}-{en}, {dur}s) क्या 9:16 Vertical Short बनाना है?")
                out_path = os.path.join(OUT_DIR, f"ssiro_clip_{idx:02d}_{uuid.uuid4().hex[:4]}.mp4")
                cmd = ["ffmpeg", "-y", "-ss", st, "-to", en, "-i", src]
                vf_parts = ["fade=t=in:st=0:d=0.4"] if (is_vert or safe_wm) else []
                if is_vert:
                    vf_parts.append("crop=ih*9/16:ih,scale=1080:1920")
                if safe_wm:
                    vf_parts.append(f"drawtext=text='{safe_wm}':fontcolor=white@0.85:fontsize=20:x=w-tw-20:y=h-th-20:box=1:boxcolor=black@0.45:boxborderw=6")
                if vf_parts:
                    cmd += ["-vf", ",".join(vf_parts), "-c:v", "libx264", "-preset", "fast"]
                else:
                    cmd += ["-c:v", "copy"]
                if polish:
                    cmd += ["-af", STUDIO_AF, "-c:a", "aac", "-b:a", "192k"]
                elif not vf_parts:
                    cmd += ["-c:a", "copy"]
                else:
                    cmd += ["-c:a", "aac", "-b:a", "192k"]
                cmd += ["-movflags", "+faststart", out_path]
                subprocess.run(cmd, check=True)

                if os.path.getsize(out_path) / (1024 * 1024) > TARGET_MAX_MB:
                    gem_path = out_path.replace(".mp4", "_gemini_under90MB.mp4")
                    export_gemini_safe(out_path, gem_path, dur, is_vert, polish_audio=False, watermark=safe_wm)
                    created.append(gem_path)
                else:
                    created.append(out_path)
            messagebox.showinfo("Done", f"Saved {len(created)} clip(s) to:\n" + "\n".join(created))
        else:
            real_dur = get_duration_sec(src)
            gem_path = os.path.join(OUT_DIR, f"ssiro_gemini_under90MB_{uuid.uuid4().hex[:4]}.mp4")
            export_gemini_safe(src, gem_path, real_dur, False, polish_audio=polish, watermark=safe_wm)
            size_mb = os.path.getsize(gem_path) / (1024 * 1024)
            messagebox.showinfo("Done", f"Saved {size_mb:.1f} MB (<90MB) Gemini-ready video to:\n{gem_path}")
    except Exception as err:
        messagebox.showerror("SSIRO Clipper Error", f"प्रक्रिया के दौरान त्रुटि आई:\n{err}")
    finally:
        if temp_download and os.path.exists(temp_download):
            try:
                os.remove(temp_download)
            except Exception:
                pass


if __name__ == "__main__":
    main()
