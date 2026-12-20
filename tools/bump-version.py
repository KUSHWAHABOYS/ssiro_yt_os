#!/usr/bin/env python3
"""Sets ONE version number everywhere, so an open phone app always picks up a new release.

Usage:  python3 tools/bump-version.py 231
  - js/08-app-init.js   APP_VERSION = 'v231'
  - sw.js               CACHE_NAME = 'ssiro-yt-os-v231' and every ?v= of the app's own js/css
  - index.html          every ?v= of the app's own js/css
  - sw.js CORE_ASSETS   rebuilt from the <script> list in index.html (a new js file is never missed)
Run it before every push that changes app code.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main():
    if len(sys.argv) != 2 or not sys.argv[1].isdigit():
        print(__doc__)
        sys.exit(1)
    v = sys.argv[1]
    idx = ROOT / 'index.html'
    html = idx.read_text(encoding='utf-8')
    html = re.sub(r'(\./(?:js|styles)/[\w.-]+\.(?:js|css))\?v=\d+', lambda m: f'{m.group(1)}?v={v}', html)
    idx.write_text(html, encoding='utf-8')
    scripts = re.findall(r'<script defer src="(\./js/[\w.-]+\.js)\?v=\d+"', html)

    app = ROOT / 'js' / '08-app-init.js'
    a = app.read_text(encoding='utf-8')
    a, n = re.subn(r"const APP_VERSION = 'v\d+';", f"const APP_VERSION = 'v{v}';", a)
    assert n == 1, 'APP_VERSION not found'
    app.write_text(a, encoding='utf-8')

    sw = ROOT / 'sw.js'
    s = sw.read_text(encoding='utf-8')
    s, n = re.subn(r"const CACHE_NAME = 'ssiro-yt-os-v\d+';", f"const CACHE_NAME = 'ssiro-yt-os-v{v}';", s)
    assert n == 1, 'CACHE_NAME not found'
    s = re.sub(r"\./styles/main\.css\?v=\d+", f"./styles/main.css?v={v}", s)
    js_line = '  ' + ', '.join(f"'{p}?v={v}'" for p in scripts) + ','
    s, n = re.subn(r"(?m)^  '\./js/.*,\n(?:  '\./js/.*,\n)*", js_line + '\n', s)
    assert n == 1, 'js asset lines not found in sw.js'
    sw.write_text(s, encoding='utf-8')
    print(f'version v{v}: {len(scripts)} scripts')


if __name__ == '__main__':
    main()
