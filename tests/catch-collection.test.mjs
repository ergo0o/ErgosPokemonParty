import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../site/src/progress.js',import.meta.url),'utf8');
function setup(){
 const account={name:'a',generation:1,online:true,testing:false},select={value:'a'};
 let request=async()=>({catches:[{id:'x',count:2}],missingMatches:0});
 const context=vm.createContext({MESEngine:{deckNames:{}},data:{pokemon:[{id:'x'},{id:'y'}]},TCGAccount:account,$:()=>select,window:{TCGTransport:{request:(...args)=>request(...args)}},read:()=>({})});
 vm.runInContext(source,context);
 return {account,select,setRequest:f=>request=f,scope:()=>vm.runInContext('catchScope()',context),load:(s,p)=>context.catchCollection(s,p)};
}
test('combine online and computer catches without mutating the profile or accumulating on reopens',async()=>{
 const x=setup(),p={fangs:{x:{count:1,first:1},y:{count:3,first:2}}};
 for(let i=0;i<3;i++){const r=await x.load(x.scope(),p);assert.equal(r.profile.fangs.x.count,3);assert.equal(r.profile.fangs.y.count,3);}
 assert.equal(p.fangs.x.count,1);
});
test('same species can be caught independently and a response from an old account is discarded',async()=>{
 const x=setup();let resolve;
 x.setRequest(()=>new Promise(r=>resolve=r));
 const previous=x.load(x.scope(),{});x.account.name='b';x.account.generation++;x.select.value='b';resolve({catches:[{id:'x',count:9}]});
 assert.equal(await previous,null);
 x.setRequest(async(_,opts)=>{assert.equal(opts.account,'b');return {catches:[{id:'x',count:1}]}});
 assert.equal((await x.load(x.scope(),{})).profile.fangs.x.count,1);
});
test('same-account relogin invalidates previous responses; guest and test do not load archive',async()=>{
 const x=setup();let resolve;x.setRequest(()=>new Promise(r=>resolve=r));
 const previous=x.load(x.scope(),{});x.account.generation++;resolve({catches:[{id:'x',count:9}]});assert.equal(await previous,null);
 let called=0;x.setRequest(()=>{called++;throw Error('unexpected');});
 x.account.testing=true;assert.equal(Object.keys((await x.load(x.scope(),{})).profile.fangs).length,0);
 x.account.testing=false;x.account.online=false;await x.load(x.scope(),{});assert.equal(called,0);
});
test('missing archive and request failures are visible and local catches are preserved',async()=>{
 const x=setup(),p={fangs:{x:{count:1,first:1}}};
 x.setRequest(async()=>({catches:[],missingMatches:2}));assert.match((await x.load(x.scope(),p)).note,/2 archivierte/);
 x.setRequest(async()=>{throw Error('offline')});const r=await x.load(x.scope(),p);assert.match(r.note,/nicht geladen/);assert.equal(r.profile.fangs.x.count,1);
});
