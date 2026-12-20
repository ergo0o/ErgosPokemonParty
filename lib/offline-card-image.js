import {LIMITLESS_ORIGIN,offlineImageURLs} from '../site/src/offline-card-images.js';
const allowed=new Set(offlineImageURLs().map(href=>new URL(href).pathname));
const MAX_BYTES=5*1024*1024;
const err=(status,message)=>new Response(message,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function offlineCardImage(request,fetchImage=(...args)=>globalThis.fetch(...args)){
 if(request.method!=='GET')return err(405,'GET required');
 const url=new URL(request.url);const path=url.searchParams.get('path');
 if([...url.searchParams].length!==1||!allowed.has(path))return err(404,'Unknown training card');
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),20000);
 try{
  // Limitless card pages link to the full-resolution PNG without _LG.
  // Older catalog URLs sometimes point to thumbnails no longer served.
  const fullPath=path.replace(/_LG\.png$/,'.png');
  const options={redirect:'error',credentials:'omit',signal:controller.signal,headers:{Accept:'image/png'}};
  let upstream=await fetchImage(LIMITLESS_ORIGIN+fullPath,options);
  // Only retry the originally catalogued URL if the full-size variant is missing.
  if(upstream.status===404&&fullPath!==path)upstream=await fetchImage(LIMITLESS_ORIGIN+path,options);
  if(!upstream.ok)return err(upstream.status===429?429:502,'Limitless image unavailable (HTTP '+upstream.status+')');
  if(upstream.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='image/png')return err(502,'Unexpected image type');
  if(Number(upstream.headers.get('content-length'))>MAX_BYTES)return err(502,'Image too large');
  const reader=upstream.body?.getReader();if(!reader)return err(502,'Image missing');
  const chunks=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();return err(502,'Image too large');}chunks.push(value);}
  const bytes=new Uint8Array(size);let pos=0;for(const chunk of chunks){bytes.set(chunk,pos);pos+=chunk.length;}
  const png=[137,80,78,71,13,10,26,10];
  if(size<45||!png.every((x,i)=>bytes[i]===x)||String.fromCharCode(...bytes.slice(12,16))!=='IHDR'||String.fromCharCode(...bytes.slice(-8,-4))!=='IEND')return err(502,'Invalid PNG');
  return new Response(bytes,{headers:{'Content-Type':'image/png','Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'}});
 }catch(error){console.warn('Offline image delivery failed:',error?.name,error?.message);return err(502,'Limitless image unavailable ('+(error?.name==='AbortError'?'timeout':'transport error')+')');}finally{clearTimeout(timer);}
}
