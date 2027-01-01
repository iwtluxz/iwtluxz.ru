import {open} from 'node:fs/promises';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';

export async function media(req,res,root,suffix,types){
  const found=/^[0-9a-f-]{36}\/[0-9a-f]{32}\.([a-z0-9]{3,5})$/.exec(suffix);
  const type=found?.[1]==='jpeg'?'image/jpeg':types[found?.[1]];
  if(!found||!type||!['GET','HEAD'].includes(req.method)){res.writeHead(404).end();return;}
  const handle=await open(join(root,suffix),'r').catch(()=>null);
  if(!handle){res.writeHead(404).end();return;}
  try{
    const {size}=await handle.stat();
    const headers={'cache-control':'public,max-age=31536000,immutable','accept-ranges':'bytes','content-type':type,
      'x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; sandbox"};
    let start=0,end=size-1;
    const range=req.headers.range;
    if(range){
      const parts=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(!parts||(!parts[1]&&!parts[2])){res.writeHead(416,{'content-range':'bytes */'+size}).end();return;}
      if(!parts[1])start=Math.max(0,size-Number(parts[2]));
      else {start=Number(parts[1]);if(parts[2])end=Math.min(end,Number(parts[2]));}
      if(start>end){res.writeHead(416,{'content-range':'bytes */'+size}).end();return;}
      headers['content-range']='bytes '+start+'-'+end+'/'+size;
    }
    res.writeHead(range?206:200,{...headers,'content-length':end-start+1});
    if(req.method==='HEAD')res.end();
    else await pipeline(handle.createReadStream({start,end}),res);
  }finally{await handle.close();}
}
