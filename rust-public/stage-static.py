"""Prepare a separate static release from the live tree, without switching production."""
import hashlib
from pathlib import Path
import re
import shutil
import sys
import tempfile

repo = Path(__file__).resolve().parents[1]
known = {
    'login-gallery.js': '24e06bab446f98e0cbd44f66fa68fad5daf1e0f0ebb87160420a1f96cba8288a',
    'media-catalog.js': 'd01a276a1a610fa5eeb77fc9cdcb349cd3e357c5500e2be925d94676c908e4ad',
    'profile.js': '732d3dd6a4f64681ae726d898baf5d8e4e994815b526052ca58f03921af6829b',
}
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def stage(live, output):
    original = live.resolve(strict=True)
    if output.exists() or output.is_symlink() or output.resolve().is_relative_to(original):
        raise SystemExit('Choose a new directory outside the release')
    for path in original.rglob('*'):
        if path.is_symlink() or not (path.is_file() or path.is_dir()):
            raise SystemExit('Review non-regular file in release before staging')
    for name, old in known.items():
        if sha(original / name) not in (old, sha(repo / name)):
            raise SystemExit('Changed on VPS, merge first: ' + name)
    index = (original / 'index.html').read_text()
    if not all(name in index for name in ['iw-client.js','backend-client.js','media-catalog.js','profile-decorations.js']):
        raise SystemExit('Missing PostgreSQL client or catalog')
    if sha(original/'profile-decorations.js') != 'f054d93c08961affef1234cb751a29424a9ee4e8604137cc710a209720b4aba4':
        raise SystemExit('Review updated decoration picker')
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        target = Path(tmp)/'static'
        shutil.copytree(original, target)
        for name in known:
            shutil.copyfile(repo/name,target/name)
        for page in target.rglob('*.html'):
            html = page.read_text()
            new = html
            if page == target/'index.html':
                new = re.sub(r'<!-- decoration-picker:start -->.*?<!-- decoration-picker:end -->','',new,count=1,flags=re.S)
            for name in known:
                new = re.sub(r'(?<=["/])'+re.escape(name)+r'(?:\?v=[a-f0-9]+)?(?=")',name+'?v='+sha(target/name)[:12],new)
            if html != new:
                page.write_text(new)
        if live.resolve() != original:
            raise SystemExit('Active release changed during staging')
        target.rename(output)
    print('Prepared',output,'from',original)
    print('index.html bytes', (original/'index.html').stat().st_size, '->', (output/'index.html').stat().st_size)
if __name__ == '__main__':
    if len(sys.argv)!=3:
        raise SystemExit('Usage: python3 stage-static.py CURRENT NEW_DIRECTORY')
    stage(Path(sys.argv[1]),Path(sys.argv[2]))
