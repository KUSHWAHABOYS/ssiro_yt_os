#!/usr/bin/env python3
"""One-click launcher: called by the app via ssiro-engine://start?pin=123456 (or "engine_launcher.py update")
Updates engine files from GitHub, sets the PIN, starts the engine hidden (if not running)."""
import io, json, os, re, socket, subprocess, sys, time, urllib.parse, urllib.request, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO_ZIP = "https://codeload.github.com/KUSHWAHABOYS/ssiro_yt_os/zip/refs/heads/main"
KEEP = {"studio_config.json", "sync_local", "__pycache__", "launcher.log"}
NO_WIN = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def log(m):
    try:
        with open(HERE / "launcher.log", "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + m + "\n")
    except Exception:
        pass


def running():
    try:
        with socket.create_connection(("127.0.0.1", 5050), timeout=0.6):
            return True
    except OSError:
        return False


def update_from_github():
    """Replace pc-engine files (and app files, if this is the full repo folder) with the latest from GitHub."""
    try:
        data = urllib.request.urlopen(urllib.request.Request(REPO_ZIP, headers={"User-Agent": "ssiro-launcher"}), timeout=40).read()
        z = zipfile.ZipFile(io.BytesIO(data))
        root = z.namelist()[0].split("/")[0] + "/"
        repo_dir = HERE.parent if (HERE.parent / "index.html").exists() else None
        n = 0
        for name in z.namelist():
            rel = name[len(root):]
            if not rel or name.endswith("/") or ".git/" in rel:
                continue
            parts = rel.split("/")
            if parts[0] == "pc-engine":
                dest = HERE.joinpath(*parts[1:])
                if parts[1] in KEEP:
                    continue
            elif repo_dir is not None:
                dest = repo_dir.joinpath(*parts)
            else:
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            b = z.read(name)
            if dest.exists() and dest.read_bytes() == b:
                continue
            dest.write_bytes(b)
            n += 1
        log(f"update ok, {n} files changed")
    except Exception as e:
        log(f"update skipped: {e}")


def set_pin(pin):
    if not re.fullmatch(r"\d{6}", pin or ""):
        return
    cfg_path = HERE / "studio_config.json"
    try:
        cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
    except Exception:
        cfg = {}
    cfg["pin"] = pin
    cfg_path.write_text(json.dumps(cfg, indent=2), encoding="utf-8")


def main():
    q = {}
    if len(sys.argv) > 1 and "?" in sys.argv[1]:
        q = dict(urllib.parse.parse_qsl(sys.argv[1].split("?", 1)[1].rstrip("/")))
    if len(sys.argv) > 1 and sys.argv[1] == "update":  # Start_PC_Engine.bat: refresh files, then the .bat starts the engine
        update_from_github()
        return
    if running():
        log("already running")
        return
    update_from_github()
    set_pin(q.get("pin", ""))
    exe = sys.executable
    if exe.lower().endswith("pythonw.exe"):
        pass
    kw = {"creationflags": NO_WIN | 0x00000008} if os.name == "nt" else {"start_new_session": True}
    subprocess.Popen([exe, str(HERE / "server.py")], cwd=str(HERE), stdin=subprocess.DEVNULL,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, close_fds=True, **kw)
    log("engine started")


if __name__ == "__main__":
    main()
