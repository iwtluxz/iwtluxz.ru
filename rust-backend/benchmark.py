"""Local-only A/B smoke and latency benchmark; never targets a public host."""
import argparse
import concurrent.futures
import math
import os
import statistics
import time
import urllib.request
from urllib.error import HTTPError

def run(port, path, count, concurrency, headers):
    def one(_):
        start = time.perf_counter()
        try:
            request = urllib.request.Request(f"http://127.0.0.1:{port}{path}", headers=headers)
            with urllib.request.urlopen(request, timeout=15) as result:
                data = result.read()
                ok = result.status in (200, 206)
            return (time.perf_counter()-start)*1000, ok, len(data)
        except (OSError, HTTPError):
            return (time.perf_counter()-start)*1000, False, 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as pool:
        list(pool.map(one, range(min(10,count))))
        start = time.perf_counter()
        results = list(pool.map(one, range(count)))
        elapsed = time.perf_counter()-start
    good = sorted(ms for ms, ok, _ in results if ok)
    if not good:
        print(f"{port}: 0/{count} successful requests")
        return False
    print(f"{port}: {len(good)}/{count} OK; p50={statistics.median(good):.2f}ms "
          f"p95={good[math.ceil(.95*len(good))-1]:.2f}ms; {len(good)/elapsed:.1f} successful req/s")
    return len(good)==count

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--path",choices=["health","library","media"],default="health")
    p.add_argument("--media-id",default="")
    p.add_argument("--count",type=int,default=200)
    p.add_argument("--concurrency",type=int,default=8)
    args=p.parse_args()
    if not 1<=args.count<=10000 or not 1<=args.concurrency<=32:
        p.error("count 1..10000, concurrency 1..32")
    path="/health"; headers={}
    if args.path=="library":
        token=os.environ.get("MUSIC_TEST_TOKEN")
        if not token: p.error("set MUSIC_TEST_TOKEN locally; never paste it into chat or logs")
        headers["Authorization"]="Bearer "+token
        path="/v1/library"
    if args.path=="media":
        import re
        if not re.fullmatch(r"[a-f0-9]{32}",args.media_id):p.error("valid media id required")
        path="/media/"+args.media_id+".mp3"
        headers["Range"]="bytes=0-65535"
    print(f"{args.path}: Python 8787 vs Rust 8797; {args.count} requests, concurrency {args.concurrency}")
    first=run(8787,path,args.count,args.concurrency,headers)
    second=run(8797,path,args.count,args.concurrency,headers)
    raise SystemExit(0 if first and second else 1)
