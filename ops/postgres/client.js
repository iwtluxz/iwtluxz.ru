// Implements the operations used by backend-client.js against the same-origin API.
window.IwtxzLocal = {
  createClient(origin,_,{auth:opts,global}){
    let local=null,listener;
    const store=opts.storage,key=opts.storageKey;
    function token(){
      return opts.persistSession?store.getItem(key):local;
    }
    function save(value){
      local=value;
      if(opts.persistSession){
        if(value)store.setItem(key,value);else store.removeItem(key);
      }
    }
    async function call(path,body={},signal){
      const bearer=token();
      const response=await global.fetch(origin+'/api/iw/'+path,{method:'POST',signal,
        headers:{'content-type':'application/json',...(bearer?{authorization:'Bearer '+bearer}:{})},
        body:JSON.stringify(body)});
      const data=await response.json();
      return response.ok?{data}:{error:{...data,status:response.status}};
    }
    async function enter(path,body){
      const result=await call(path,body);
      if(result.data?.session?.access_token){
        save(result.data.session.access_token);listener?.('SIGNED_IN');
      }
      return result;
    }
    const auth={
      onAuthStateChange(fn){listener=fn;return {data:{subscription:{unsubscribe(){listener=null;}}}};},
      async getSession(){
        const current=token();
        if(!current)return {data:{session:null}};
        const result=await call('session');
        if(result.error?.status===401){
          if(token()===current)save(null);
          return {data:{session:null}};
        }
        if(result.data)result.data.session={user:result.data.user,access_token:current};
        return result;
      },
      getUser:()=>call('session'),
      signInWithPassword:body=>enter('login',body),
      signUp:body=>enter('signup',body),
      async signOut({scope}={}){
        const result=await call('logout',{scope});
        if(scope!=='others'){save(null);listener?.('SIGNED_OUT');}
        return result;
      },
      resetPasswordForEmail:email=>call('recover',{email}),
      updateUser:body=>call('account',body),
      linkIdentity:({provider})=>call('oauth',{provider,link:true}),
      signInWithOAuth:({provider})=>call('oauth',{provider}),
      exchangeCodeForSession:code=>enter('exchange',{code}),
      setSession:async()=>({error:{code:'invalid_grant',status:401}})
    };
    return {
      auth,rpc:(name,args)=>call('rpc/'+name,args),
      from(table){
        let where={};
        return {select(){return this;},eq(col,val){where[col]=val;return this;},order(){return this;},
          maybeSingle:()=>call('read/'+table,where),limit:count=>call('gallery',{count})};
      },
      storage:{from:bucket=>({
        upload:(path,bytes)=>call('upload',{path,bytes:bytes.toBase64?.()||btoa(Array.from({length:Math.ceil(bytes.length/16384)},(_,i)=>String.fromCharCode(...bytes.subarray(i*16384,(i+1)*16384))).join(''))}),
        getPublicUrl:path=>({data:{publicUrl:origin+'/storage/v1/object/public/'+bucket+'/'+path}})
      })},
      functions:{invoke:(name,options)=>call(name,options.body,options.signal)}
    };
  }
};
