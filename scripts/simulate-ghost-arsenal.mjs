// Compatibility entry point; the custom variants are retired. Use the published tournament list.
const [count='50',seed='371207',opponents='',variant='base']=process.argv.slice(2);
if(variant!=='base')throw Error('Custom Ghost Arsenal variants are retired; use base for the Hide & Sneak tournament list.');
process.argv.splice(2,Infinity,'ghost-arsenal',count,seed,opponents);
await import('./simulate-tournament-lists.mjs');
