import {LIMITLESS_ORIGIN,offlineImageURLs} from '../site/src/offline-card-images.js';
const allowed=new Set(offlineImageURLs().map(href=>new URL(href).pathname));
export const MAX_IMAGE_BYTES=5*1024*1024;
export function imageSourceCandidates(path){
 if(!allowed.has(path))throw Error('Unknown training card');
 const full=path.replace(/_LG\.png$/,'.png');
 return [...new Set([full,path])].map(p=>LIMITLESS_ORIGIN+p);
}
export function validCardPNG(bytes){
 const png=[137,80,78,71,13,10,26,10];
 return bytes.length>=45&&bytes.length<=MAX_IMAGE_BYTES&&png.every((x,i)=>bytes[i]===x)&&String.fromCharCode(...bytes.slice(12,16))==='IHDR'&&String.fromCharCode(...bytes.slice(-8,-4))==='IEND';
}
