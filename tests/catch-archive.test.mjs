import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {archivedCatchCounts} from '../lib/catch-archive.js';

function fixture(t){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 sqlite.exec("CREATE TABLE tcg_match_results (game_id TEXT PRIMARY KEY,mode TEXT,player0_key TEXT,player1_key TEXT,winner INTEGER,ended_at INTEGER,replay TEXT)");
 const stmt=sqlite.prepare('INSERT OR IGNORE INTO tcg_match_results VALUES(?,?,?,?,?,?,?)');
 const put=(id,a,b,winner,events,mode='catch',when=1)=>stmt.run(id,mode,a,b,winner,when,events===null?null:typeof events==='string'?events:JSON.stringify({mode,events}));
 const db={prepare(sql){return{bind(...args){return{async all(){return {results:sqlite.prepare(sql).all(...args)}}}}}}};
 return {put,db,sqlite};
}
const event=(p,caught)=>[p,42,0,caught,null,null,0,1,100];
test('each account receives only its own catches, including losses, draws and repeated species across games',async t=>{
 const {put,db}=fixture(t);
 put('one','alice','bob',0,[event(0,'CARD'),event(1,'OTHER'),event(1,null)],'catch',10);
 put('two','bob','alice',0,[event(0,'CARD'),event(1,'CARD')],'catch',20);
 put('three','alice','bob',null,[event(1,'OTHER'),event(0,'CARD')],'catch',30);
 put('foreign','other','third',0,[event(0,'CARD')],'catch',5);
 put('unrelated','alice','bob',0,[event(0,'FAKE')],'mes',5);
 const a=await archivedCatchCounts(db,'alice'),b=await archivedCatchCounts(db,'bob');
 assert.deepEqual(a,{catches:[{id:'CARD',count:3,firstAt:10}],missingMatches:0});
 assert.deepEqual(b,{catches:[{id:'OTHER',count:2,firstAt:10},{id:'CARD',count:1,firstAt:20}],missingMatches:0});
 assert.deepEqual(await archivedCatchCounts(db,'spectator'),{catches:[],missingMatches:0});
});
test('repeated archive reads and duplicate match completion do not increment counts',async t=>{
 const {put,db,sqlite}=fixture(t);
 put('unique','alice','bob',1,[event(0,'CARD')]);put('unique','alice','bob',1,[event(0,'CARD')]);
 const first=await archivedCatchCounts(db,'alice');for(let i=0;i<4;i++)assert.deepEqual(await archivedCatchCounts(db,'alice'),first);
 assert.equal(first.catches[0].count,1);assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM tcg_match_results').get().n,1);
});
test('missing or malformed archived replays are reported without inventing catches',async t=>{
 const {put,db}=fixture(t);
 put('missing','alice','bob',0,null);
 put('broken','alice','bob',0,'not json');
 put('wrong-shape','alice','bob',0,JSON.stringify({mode:'catch',events:{a:event(0,'CARD')}}));
 put('wrong-mode','alice','bob',0,JSON.stringify({mode:'mes',events:[event(0,'CARD')]}));
 put('empty','alice','bob',0,[]);
 put('valid','alice','bob',0,[null,'invalid',{},['0',2,0,'FAKE'],event(0,11),event(0,'CARD')]);
 assert.deepEqual(await archivedCatchCounts(db,'alice'),{catches:[{id:'CARD',count:1,firstAt:1}],missingMatches:4});
});
