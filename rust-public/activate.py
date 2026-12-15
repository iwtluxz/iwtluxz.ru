"""One-time systemd switch on iwtxz.su. No database or nginx changes."""
import hashlib
import http.client
import json
import os
from pathlib import Path
import signal
import stat
import subprocess
import sys
import time

REV = '754e3a80c836dec2e3bdde0e92739b0f3a0eb15b'
SOURCE = Path('/home/deploy/iwtxz-rust-' + REV)
BIN = Path('/opt/iwtxz-rust-' + REV)
SYSTEM = Path('/etc/systemd/system')
CHECKSUMS = {
    'accounts':'ee38b22d5ca981b5bd8c0eb0a119c12fe594042665a5fef19ef1332c9ef486f6',
    'discord-live':'fb5e6f65175dbb92e1a732b4ff8908b7754ad088a1f2666d3267adbf37052151',
    'pinterest':'61c22a4518917d37528b5d9d7e61226da1955071a689e6063ebf0773f629c9ca',
}
REFRESH='iwtxz-pinterest-refresh'
UNITS = {'iwtxz-accounts-local':'accounts','discord-live':'discord-live','iwtxz-pinterest-search':'pinterest'}
os.environ['PATH']='/usr/sbin:/usr/bin:/sbin:/bin'

def ctl(*args):
    return subprocess.check_output(['systemctl','--no-pager',*args],text=True,timeout=60).strip()

def drop(name):
    return SYSTEM/(name+'.service.d')/('90-iwtxz-rust-'+REV[:12]+'.conf')

def copy_binaries():
    if not BIN.exists():
        BIN.mkdir(mode=0o755)
    if BIN.is_symlink() or BIN.stat().st_uid or BIN.stat().st_mode & 0o022:
        raise RuntimeError('Unsafe destination')
    for exe in set(UNITS.values()):
        fd=os.open(SOURCE/exe,os.O_NOFOLLOW|os.O_RDONLY|os.O_NONBLOCK)
        with os.fdopen(fd,'rb') as f:
            if not stat.S_ISREG(os.fstat(fd).st_mode):
                raise RuntimeError('Unexpected file type')
            data=f.read(32*1024*1024)
        if hashlib.sha256(data).hexdigest()!=CHECKSUMS[exe]:
            raise RuntimeError('Checksum mismatch: '+exe)
        path=BIN/exe
        if path.exists():
            if path.is_symlink() or path.stat().st_uid or path.stat().st_mode&0o022 or path.read_bytes()!=data:
                raise RuntimeError('Unexpected binary: '+exe)
        else:
            with path.open('xb') as f:
                f.write(data)
        path.chmod(0o755)

def request(port,path,body=None,expected=200):
    c=http.client.HTTPConnection('127.0.0.1',port,timeout=5)
    try:
        c.request('GET' if body is None else 'POST',path,None if body is None else json.dumps(body),
                  {'Origin':'https://iwtxz.su','Content-Type':'application/json'})
        r=c.getresponse()
        if r.status!=expected:
            raise RuntimeError(f'{path} HTTP {r.status}')
        return json.loads(r.read())
    finally:
        c.close()

def account_state():
    settings=request(8816,'/auth/v1/settings')
    email=request(8816,'/api/iw/email-ready')
    capabilities=request(8816,'/api/iw/rpc/builder_capabilities',{})
    request(8816,'/api/iw/read/profile_drafts',{},401)
    items=request(8816,'/api/iw/gallery',{'count':18})
    if not items or not settings.get('external') or not email.get('ready'):
        raise RuntimeError('Account prerequisites missing')
    return (settings,email,capabilities,sorted(row['username'] for row in items))

def ready(name,baseline):
    if ctl('is-active',name)!='active':return False
    pid=ctl('show','-p','MainPID','--value',name)
    if os.readlink('/proc/'+pid+'/exe')!=str(BIN/UNITS[name]):return False
    if name=='iwtxz-accounts-local':return account_state()==baseline
    if name=='discord-live':return request(8788,'/discord/health').get('ready') is True
    return request(18764,'/search',expected=400).get('error')=='Invalid query'

def rollback(names):
    for name in names:
        drop(name).unlink(missing_ok=True)
    ctl('daemon-reload')
    for name in reversed(names):
        if name==REFRESH:continue
        try:
            ctl('restart',name)
            print('RESTORED',name,ctl('is-active',name),flush=True)
        except Exception as exc:
            print('CHECK SERVICE',name,exc,flush=True)

def main():
    if os.geteuid()!=0:sys.exit('Run as administrator on the VPS')
    os.umask(0o022)
    if sys.argv[1:]==['--rollback']:
        return rollback([n for n in [*UNITS,REFRESH] if drop(n).exists()])
    if sys.argv[1:]:sys.exit('Unexpected argument')
    if any(drop(n).exists() for n in [*UNITS,REFRESH]):sys.exit('Existing Rust drop-in found, no changes')
    for name in [*UNITS,REFRESH]:
        if ctl('show','-p','User','--value',name) not in ('deploy','iwtxz-discord'):
            sys.exit('Check service user: '+name)
    for name in UNITS:
        if ctl('is-active',name)!='active':sys.exit('Service inactive: '+name)
    baseline=account_state()
    if not request(8788,'/discord/health').get('ready'):sys.exit('Discord offline before deployment')
    request(18764,'/search',expected=400)
    copy_binaries()
    restore=BIN/'activate.py'
    if not restore.exists():
        with restore.open('xb') as f:
            f.write(Path(__file__).read_bytes())
        restore.chmod(0o600)
    changed=[]
    try:
        for name,exe in UNITS.items():
            dest=drop(name)
            dest.parent.mkdir(exist_ok=True,mode=0o755)
            cfg='[Service]\nExecStart=\nExecStart='+str(BIN/exe)+'\n'
            if exe=='accounts':cfg+='Environment=IWTXZ_ACCOUNTS_PORT=8816\n'
            with dest.open('x') as file:
                changed.append(name)
                file.write(cfg)
            ctl('daemon-reload')
            ctl('restart',name)
            until=time.monotonic()+(65 if exe=='discord-live' else 20)
            while time.monotonic()<until:
                try:
                    if ready(name,baseline):break
                except (OSError,ValueError,RuntimeError,subprocess.CalledProcessError,http.client.HTTPException):
                    pass
                time.sleep(1)
            else:raise RuntimeError('Health check failed: '+name)
            print('RUST OK',name,flush=True)
        if ctl('show','-p','Type','--value',REFRESH)=='oneshot' and '--home' in ctl('show','-p','ExecStart','--value',REFRESH):
            dest=drop(REFRESH)
            dest.parent.mkdir(exist_ok=True,mode=0o755)
            with dest.open('x') as file:
                changed.append(REFRESH)
                file.write('[Service]\nExecStart=\nExecStart='+str(BIN/'pinterest')+' --home\n')
            ctl('daemon-reload')
            if str(BIN/'pinterest') not in ctl('show','-p','ExecStart','--value',REFRESH):
                raise RuntimeError('Refresh override rejected')
            print('Feed refresh scheduled for the next timer')
        else:
            print('Existing feed refresh preserved')
        print('RUST ACTIVATED',REV,flush=True)
    except BaseException:
        rollback(changed)
        raise

if __name__=='__main__':
    signal.signal(signal.SIGHUP,signal.default_int_handler)
    signal.signal(signal.SIGTERM,signal.default_int_handler)
    main()
