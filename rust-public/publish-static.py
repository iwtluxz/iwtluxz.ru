"""Publish the tested overlay through the existing constrained VPS deploy helper."""
import pathlib
import re
import subprocess
import sys
import tarfile
import tempfile
import runpy

here = pathlib.Path(__file__).parent
overlay = runpy.run_path(str(here/'stage-static.py'))
current = pathlib.Path('/var/www/iwtxz-site/current')
incoming = pathlib.Path.home()/'incoming'
previous = current.resolve(strict=True)
expected = 'b1ba6950b6b9893d270c9c8298b3e3f41ea9e57c-20261215T150325Z'
revision = sys.argv[1]
if not re.fullmatch('[a-f0-9]{40}',revision) or previous.name != expected or (current.parent/'.cutover-maintenance').exists():
    sys.exit('Active release changed or maintenance enabled')
incoming.mkdir(exist_ok=True)
def package(root,dest):
    with tarfile.open(dest,'x:gz',compresslevel=2) as archive:
        for path in sorted(root.rglob('*')):
            rel = path.relative_to(root)
            if str(rel)!='.nojekyll' and any(p.startswith('.') for p in rel.parts):
                continue
            if path.is_symlink() or not (path.is_dir() or path.is_file()):
                raise ValueError('Non-regular release file')
            archive.add(path,arcname='./'+str(rel),recursive=False)
def activate(archive,sha):
    archive.replace(incoming/('iwtxz-site-'+sha+'.tar.gz'))
    subprocess.run(['sudo','-n','/usr/local/sbin/iwtxz-site-deploy',sha],check=True)
def canonical(html):
    refs = re.findall(rb'<script src="([^"?]+)',html)
    auth = [b'iw-client.js',b'backend-config.js',b'backend-client.js']
    if [r for r in refs if r in auth] != auth:
        raise RuntimeError('Invalid authentication script sequence')
    # The release helper inserts whitespace before the local adapter.
    return re.sub(rb'\s+(?=<script src="(?:iw-client|backend-config|backend-client)\.js\?)',b' ',html)
def get(path):
    return subprocess.check_output(['curl','-fsS','--max-time','15','--retry','2','--resolve','iwtxz.su:443:127.0.0.1','https://iwtxz.su/'+path])
with tempfile.TemporaryDirectory(dir=incoming) as temp:
    tmp=pathlib.Path(temp)
    staged=tmp/'release'
    overlay['stage'](current,staged)
    get('');get('u/iwtlu')
    names=list(overlay['known'])+['iw-client.js','backend-client.js','media-catalog.css','backend-config.js']
    for name in names:
        if get(name+'?preflight='+revision)!=(previous/name).read_bytes():
            sys.exit('Unexpected preflight response for '+name)
    if (staged/'index.html').stat().st_size>100000:
        sys.exit('Picker optimization was not applied')
    backup=tmp/'backup.tgz'
    package(previous,backup)
    package(staged,tmp/'new.tgz')
    if current.resolve()!=previous:
        sys.exit('Release changed during packaging')
    try:
        activate(tmp/'new.tgz',revision)
        if not current.resolve().name.startswith(revision+'-'):
            raise RuntimeError('Unexpected active release')
        for path in names+['','profile.html']:
            live = get(path+'?release='+revision)
            wanted = (staged/(path or 'index.html')).read_bytes()
            if path in ('','profile.html'):
                live, wanted = canonical(live), canonical(wanted)
            if live!=wanted:
                raise RuntimeError('Live check failed for '+path)
        get('u/iwtlu')
        print('Origin verified including login adapter, profile and catalog')
    except BaseException:
        if current.resolve().name.startswith(revision+'-'):
            activate(backup,previous.name.split('-')[0])
            print('Rolled back original static files')
        raise
