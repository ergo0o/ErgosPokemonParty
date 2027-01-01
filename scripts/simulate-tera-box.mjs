// Compatibility entry point for the screenshot list, not the retired custom Tera Box.
const [count='100',seed='930197',opponents='dragapult-hammers']=process.argv.slice(2);
process.argv.splice(2,Infinity,'tera-box',count,seed,opponents);
await import('./simulate-tournament-lists.mjs');
