// Small bounded cache for generated text fallback images, not downloaded art.
export function textImageCache({maxEntries=32,maxChars=2_000_000}={}){
 const entries=new Map();let chars=0;
 return {
  get(key){const value=entries.get(key);if(value!==undefined){entries.delete(key);entries.set(key,value);}return value;},
  set(key,value){
   if(entries.has(key)){chars-=entries.get(key).length;entries.delete(key);}
   if(value.length>maxChars||maxEntries<1)return;
   entries.set(key,value);chars+=value.length;
   while(entries.size>maxEntries||chars>maxChars){const first=entries.keys().next().value;chars-=entries.get(first).length;entries.delete(first);}
  },
  get size(){return entries.size;},get chars(){return chars;}
 };
}
// One pass at a time, coalescing DOM bursts and deduplicating repeated URLs.
export function offlineImageScanner({isOffline,images,known,openCache,fallback,schedule=queueMicrotask}){
 let requested=false,running=false,scheduled=false;
 async function pass(){
  scheduled=false;if(running||!requested)return;running=true;requested=false;
  try{
   if(!isOffline())return;
   const grouped=new Map();
   for(const img of images()){const url=img.src;if(!known(url))continue;if(!grouped.has(url))grouped.set(url,[]);grouped.get(url).push(img);}
   if(!grouped.size)return;
   const cache=await openCache();
   const entries=[...grouped.entries()];
   for(let i=0;i<entries.length&&isOffline();i+=8)await Promise.all(entries.slice(i,i+8).map(async([url,items])=>{
    if(await cache.match(url,{ignoreVary:true})||!isOffline())return;
    for(const img of items)if(img.isConnected&&img.src===url)fallback(img);
   }));
  }catch{}finally{running=false;if(requested)queue();}
 }
 function queue(){if(!isOffline())return;requested=true;if(!running&&!scheduled){scheduled=true;schedule(pass);}}
 return {queue};
}
