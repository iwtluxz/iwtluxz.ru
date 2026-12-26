"""Create a separate SQLite copy for the cutover. The original is never opened for writing."""
import argparse
import json
import os
from pathlib import Path
import sqlite3

OLD = 'https://hxgboekmqvhpuotddart.supabase.co/storage/v1/object/public/profile-assets/'
NEW = 'https://iwtxz.su/storage/v1/object/public/profile-assets/'


def migrate(source, destination, manifest):
    paths = {item['name'] for item in json.loads(manifest.read_text())['media']}
    with sqlite3.connect(source.resolve().as_uri() + '?mode=ro', uri=True) as db:
        with destination.open('xb'):
            pass
        try:
            with sqlite3.connect(destination) as out:
                db.backup(out)
                changes = []
                for key, owner, url in out.execute('select id,owner,url from tracks'):
                    if not url.startswith(OLD):
                        continue
                    name = url[len(OLD):]
                    if not name.startswith(owner + '/') or name not in paths:
                        raise ValueError('Uploaded track missing from media manifest')
                    changes.append((NEW + name, key))
                out.executemany('update tracks set url=? where id=?', changes)
                if out.execute('pragma integrity_check').fetchone() != ('ok',):
                    raise ValueError('Invalid SQLite snapshot')
                out.commit()
                return len(changes)
        except Exception:
            destination.unlink(missing_ok=True)
            raise


if __name__ == '__main__':
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ['source', 'destination', 'manifest']:
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    migrate(args.source, args.destination, args.manifest)
    print('Music copy verified. Active database unchanged.')
