import {readFile,writeFile} from 'node:fs/promises';
// Each production deployment gets an immutable core cache, including when only engine code changed.
const path=new URL('../site/offline/sw.js',import.meta.url);
const sha=process.env.GITHUB_SHA;
if(!/^[0-9a-f]{40}$/.test(sha??''))throw Error('Missing valid build SHA');
const code=await readFile(path,'utf8');
if(!code.includes("const VERSION='ergo-offline-v1';"))throw Error('Offline version placeholder not found');
await writeFile(path,code.replace("const VERSION='ergo-offline-v1';","const VERSION='ergo-offline-"+sha+"';"));
