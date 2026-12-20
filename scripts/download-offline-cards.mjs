// Fetch the already-referenced Limitless artwork for the private offline training build.
// Keep generated binaries out of Git; publish only a complete verified set.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,readFile,rename,rm} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {offlineImageURLs} from '../site/src/offline-card-images.js';
import {imageSourceCandidates,validCardPNG,MAX_IMAGE_BYTES} from '../lib/offline-card-image.js';
const exec=promisify(execFile),target=new URL('../site/offline/card-images/',import.meta.url);
const urls=offlineImageURLs(),failed=[];let next=0,done=0,bytes=0,compactBytes=0;
async function download(href){
 const path=new URL(href).pathname,filename=resolve(target.pathname,'.'+path),tmp=filename+'.partial';
 await mkdir(dirname(filename),{recursive:true});
 try{
  for(const source of imageSourceCandidates(path)){
   const {stdout}=await exec('curl',['--silent','--show-error','--max-time','45','--max-filesize',String(MAX_IMAGE_BYTES),'--output',tmp,'--write-out','%{http_code}',source]);
   if(stdout==='404')continue;
   if(stdout!=='200')throw Error('HTTP '+stdout);
   const image=await readFile(tmp);if(!validCardPNG(image))throw Error('Invalid PNG data');
   await rename(tmp,filename);bytes+=image.length;
   const webp=filename.replace(/\.png$/,'.webp');
   // Preserve artwork and text; only resize/re-encode for local mobile storage.
   await exec('cwebp',['-quiet','-q','85','-m','4','-resize','640','0',filename,'-o',webp]);
   let compact=await readFile(webp);
   if(compact.length>115000){
    await exec('cwebp',['-quiet','-size','100000','-pass','6','-m','4','-resize','640','0',filename,'-o',webp]);compact=await readFile(webp);
   }
   if(compact.toString('ascii',0,4)!=='RIFF'||compact.toString('ascii',8,12)!=='WEBP'||compact.length>120000)throw Error('Invalid or too large offline WebP');
   compactBytes+=compact.length;return;
  }
  throw Error('Image not found');
 }finally{await rm(tmp,{force:true});}
}
async function worker(){
 for(;;){const i=next++;if(i>=urls.length)return;
  try{await download(urls[i]);done++;if(done%25===0||done===urls.length)console.log('Verified '+done+' / '+urls.length+' Limitless PNGs');}
  catch(err){failed.push([urls[i],err.message]);console.error('Failed:',urls[i],err.message);}
 }
}
await Promise.all(Array.from({length:4},worker));
if(failed.length)throw Error(failed.length+' / '+urls.length+' images unavailable; refusing incomplete offline build.');
if(compactBytes>40*1024*1024)throw Error('Compact artwork package exceeds 40 MiB');
console.log('Complete Limitless offline pack: '+done+' images, '+bytes+' original bytes, '+compactBytes+' offline WebP bytes');
