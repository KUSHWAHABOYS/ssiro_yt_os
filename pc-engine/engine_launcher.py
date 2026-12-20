#!/usr/bin/env python3
"""One-click launcher: called by the app via ssiro-engine://start?pin=123456 (or "engine_launcher.py update")
Updates engine files from GitHub, sets the PIN, starts the engine hidden (if not running)."""
import io, json, os, re, socket, subprocess, sys, time, urllib.parse, urllib.request, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO_ZIP = "https://codeload.github.com/KUSHWAHABOYS/ssiro_yt_os/zip/refs/heads/main"
KEEP = {"studio_config.json", "sync_local", "__pycache__", "launcher.log", "update_backup"}
EXT = "chrome-bridge-extension"  # the Chrome extension folder; kept up to date on this PC too


def extension_dir():
    """Where the up-to-date Chrome extension folder is on this PC (load it from here in chrome://extensions)."""
    return (HERE.parent / EXT) if (HERE.parent / "index.html").exists() else (HERE / EXT)
NO_WIN = getattr(subprocess, "CREATE_NO_WINDOW", 0)
LAST = {"written": [], "repo": False}  # files the last update replaced (for a rollback if the new engine does not start)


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


def _check_update(z, root):
    """Checks the downloaded files before any of them is used. Returns a reason to refuse, or ''."""
    if z.testzip() is not None:
        return "zip is damaged"
    names = z.namelist()
    for must in ("pc-engine/server.py", "pc-engine/engine_launcher.py", "index.html", "sw.js"):
        if root + must not in names:
            return f"missing {must}"
    for name in names:
        rel = name[len(root):]
        if not name.startswith(root) or ".." in rel.split("/") or rel.startswith("/") or "\\" in rel:
            return f"unsafe path {name}"
        if rel.endswith(".py"):
            try:
                compile(z.read(name), rel, "exec")
            except Exception as e:
                return f"{rel} does not compile: {e}"
        elif rel.endswith(".json"):
            try:
                json.loads(z.read(name).decode("utf-8"))
            except Exception as e:
                return f"{rel} is not valid JSON: {e}"
    return ""


def update_from_github():
    """Replace pc-engine files (and app files, if this is the full repo folder) with the latest from GitHub.
    Every file is checked first; if anything is wrong nothing is changed, and the old files are kept as a backup."""
    try:
        data = urllib.request.urlopen(urllib.request.Request(REPO_ZIP, headers={"User-Agent": "ssiro-launcher"}), timeout=40).read()
        if not (10_000 < len(data) < 200_000_000):
            log(f"update refused: unexpected size {len(data)}")
            return
        z = zipfile.ZipFile(io.BytesIO(data))
        root = z.namelist()[0].split("/")[0] + "/"
        why = _check_update(z, root)
        if why:
            log(f"update refused: {why}")
            return
        repo_dir = HERE.parent if (HERE.parent / "index.html").exists() else None
        plan = []
        for name in z.namelist():
            rel = name[len(root):]
            if not rel or name.endswith("/") or ".git/" in rel:
                continue
            parts = rel.split("/")
            if parts[0] == "pc-engine":
                if len(parts) < 2 or parts[1] in KEEP:
                    continue
                dest = HERE.joinpath(*parts[1:])
            elif repo_dir is not None:
                dest = repo_dir.joinpath(*parts)
            elif parts[0] == EXT:  # engine folder copied on its own: the extension still comes along, inside it
                dest = HERE.joinpath(*parts)
            else:
                continue
            b = z.read(name)
            if dest.exists() and dest.read_bytes() == b:
                continue
            plan.append((dest, b))
        if not plan:
            log("update ok, 0 files changed")
            return 0
        backup = HERE / "update_backup"
        written = []
        try:
            for dest, b in plan:
                if dest.exists():
                    bk = backup.joinpath(dest.relative_to(HERE.parent if repo_dir else HERE))
                    bk.parent.mkdir(parents=True, exist_ok=True)
                    bk.write_bytes(dest.read_bytes())
                dest.parent.mkdir(parents=True, exist_ok=True)
                tmp = dest.with_name(dest.name + ".new")
                tmp.write_bytes(b)
                os.replace(tmp, dest)
                written.append(dest)
        except Exception as e:
            # put back what was already replaced, so the engine never runs half-updated
            for dest in written:
                bk = backup.joinpath(dest.relative_to(HERE.parent if repo_dir else HERE))
                try:
                    if bk.exists():
                        dest.write_bytes(bk.read_bytes())
                except Exception:
                    pass
            log(f"update rolled back: {e}")
            return None
        LAST["written"], LAST["repo"] = list(written), repo_dir is not None
        ext_n = sum(1 for d in written if EXT in d.parts)
        log(f"update ok, {len(written)} files changed (old copies in update_backup)"
            + (f"; Chrome extension updated in {extension_dir()} - press Reload in chrome://extensions" if ext_n else ""))
        return len(written)
    except Exception as e:
        log(f"update skipped: {e}")


def set_pin(pin):
    if not re.fullmatch(r"\d{6}", pin or ""):
        return
    cfg_path = HERE / "studio_config.json"
    try:
        cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
    except Exception:
        log("studio_config.json could not be read; PIN not changed (settings kept as they are)")
        return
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
    start_engine(exe)
    # v232: a new engine that compiles but crashes on start is taken back: the old files return and it starts again
    if not wait_running(25) and LAST["written"]:
        rollback_last_update()
        start_engine(exe)
        log("engine started again with the previous files" if wait_running(25) else "engine did not start; see the black window or launcher.log")
    else:
        log("engine started")


def start_engine(exe):
    kw = {"creationflags": NO_WIN | 0x00000008} if os.name == "nt" else {"start_new_session": True}
    subprocess.Popen([exe, str(HERE / "server.py")], cwd=str(HERE), stdin=subprocess.DEVNULL,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, close_fds=True, **kw)


def wait_running(sec):
    end = time.time() + sec
    while time.time() < end:
        if running():
            return True
        time.sleep(1)
    return False


def rollback_last_update():
    backup = HERE / "update_backup"
    base = HERE.parent if LAST["repo"] else HERE
    n = 0
    for dest in LAST["written"]:
        bk = backup.joinpath(dest.relative_to(base))
        try:
            if bk.exists():
                dest.write_bytes(bk.read_bytes()); n += 1
        except Exception:
            pass
    log(f"new engine did not start: {n} files put back from update_backup")
    LAST["written"] = []


if __name__ == "__main__":
    main()
