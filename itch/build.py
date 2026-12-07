"""Packages the game for itch.io as itch/release/minifolk-meadows-<version>-itch.zip.

It is the same single self-contained page the APK and the web app ship, zipped as index.html, which is
what itch.io plays in a frame on the game's page. No manifest and no service worker: an itch.io frame
cannot be installed to a home screen. itch/head.html goes into the page instead: it hides the
"Add to Home Screen" tip and warns on the title screen when the browser gives the frame nowhere to save.
Usage: python itch/build.py
"""
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parent
out = here / 'build'
shutil.rmtree(out, ignore_errors=True)
out.mkdir()

subprocess.run([sys.executable, str(root / 'android' / 'bundle.py'), str(root / 'web'), str(out / 'index.html')], check=True)
html = (out / 'index.html').read_text(encoding='utf8')
if '<!--pwa-->' not in html:
    sys.exit('itch/build.py: web/index.html has lost its <!--pwa--> marker')
html = html.replace('<!--pwa-->', (here / 'head.html').read_text(encoding='utf8').strip())

# itch.io serves the page from a folder of its own: anything it loads must be inside the zip
tags = re.sub(r'<script\b[^>]*>.*?</script>', '', html, flags=re.S)
outside = re.findall(r'<(?:link|img|audio|video|source|iframe)\b[^>]*\b(?:src|href)="(?!data:)[^"]*"', tags)
if outside:
    sys.exit('itch/build.py: the page loads files that are not in the zip:\n  ' + '\n  '.join(outside[:10]))
(out / 'index.html').write_text(html, encoding='utf8')

version = re.search(r'<div class="ver">v([^<]+)</div>', html).group(1)
rel = here / 'release'
rel.mkdir(exist_ok=True)
target = rel / ('minifolk-meadows-%s-itch.zip' % version)
with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.write(out / 'index.html', 'index.html')
with zipfile.ZipFile(target) as z:
    names = z.namelist()
    size = sum(i.file_size for i in z.infolist())
if names != ['index.html']:
    sys.exit('itch/build.py: unexpected files in the zip: %s' % names)
print('itch.io package v%s: %s (%d KB zipped, %d KB as played)' % (version, target, target.stat().st_size // 1024, size // 1024))
