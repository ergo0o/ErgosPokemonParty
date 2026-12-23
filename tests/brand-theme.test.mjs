import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=(path,encoding='utf8')=>readFileSync(new URL('../site/'+path,import.meta.url),encoding);
test('online and offline use the same brand stylesheet and logo; installed identity is stable',()=>{
 const css=read('src/brand.css'),sw=read('offline/sw.js'),manifest=JSON.parse(read('offline/manifest.webmanifest'));
 for(const path of ['index.html','offline/index.html']){
  const html=read(path);
  assert.match(html,/href="\/src\/brand\.css\?v=2"/);
  assert.match(html,/class="brandLogo"[^>]*src="[^"]*icon-192\.png"/);
  assert.match(html,/name="theme-color" content="#100d12"/);
 }
 assert.match(css,/--brand-red:#e52d3b/);
 assert.match(css,/--brand-black:#100d12/);
 assert.match(css,/--brand-gold:#ddb55e/);
 assert.ok(sw.includes("'/src/brand.css?v=2'"));
 assert.ok(sw.includes("'/src/ergos-pixel.woff'"));
 assert.equal(read('src/ergos-pixel.woff',null).subarray(0,4).toString(),'wOFF');
 assert.match(css,/@font-face[\s\S]*font-family:"Ergos Pixel"/);
 assert.match(css,/--retro-radius:2px/);
 assert.equal(manifest.id,'/offline/');
 assert.equal(manifest.scope,'/offline/');
 assert.equal(manifest.start_url,'/offline/');
 assert.equal(manifest.theme_color,'#100d12');
 assert.equal(manifest.background_color,'#100d12');
 assert.equal(manifest.icons.length,3);
 assert.ok(manifest.icons.some(i=>i.purpose==='maskable'));
 for(const icon of manifest.icons){
  const path='offline/'+icon.src.replace('./',''),png=read(path,null);
  assert.equal(png.subarray(1,4).toString(),'PNG');
  const [w,h]=icon.sizes.split('x').map(Number);
  assert.equal(png.readUInt32BE(16),w);
  assert.equal(png.readUInt32BE(20),h);
  assert.ok(sw.includes("'/"+path+"'"));
 }
});
