import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {handleTournament} from '../lib/swiss-service.js';

// Infrastructure-only fixtures; no production accounts, game moves or live DB.
const schema=`
CREATE TABLE tcg_profiles(account_key TEXT PRIMARY KEY,revision INTEGER NOT NULL,payload TEXT NOT NULL);
CREATE TABLE tcg_tournaments(id TEXT PRIMARY KEY,name TEXT,mode TEXT,variant TEXT,status TEXT DEFAULT 'open',
 flamingo_plays INTEGER,created_at INTEGER,round_count INTEGER,finished_at INTEGER,revision INTEGER DEFAULT 0,operation_id TEXT);
CREATE UNIQUE INDEX one_active_tournament ON tcg_tournaments((1)) WHERE status IN ('open','running');
CREATE TABLE tcg_tournament_players(tournament_id TEXT,account_key TEXT,account_name TEXT,deck_key TEXT,joined_at INTEGER,withdrawn_at INTEGER,
 PRIMARY KEY(tournament_id,account_key),FOREIGN KEY(tournament_id) REFERENCES tcg_tournaments(id));
CREATE TABLE tcg_tournament_rounds(tournament_id TEXT,round_number INTEGER,starts_at INTEGER,
 PRIMARY KEY(tournament_id,round_number));
CREATE TABLE tcg_tournament_pairings(tournament_id TEXT,round_number INTEGER,table_number INTEGER,player_a TEXT,player_b TEXT,outcome TEXT,
 game_id TEXT UNIQUE,state TEXT,revision INTEGER DEFAULT 0,finished_at INTEGER,PRIMARY KEY(tournament_id,round_number,table_number));
`;
const admin={key:'admin',username:'Ergo',role:'admin'};
const person=n=>({key:'p'+n,username:'Person'+n,role:'player'});
const clock=(now=100000,paused=false,revision=-1)=>({now,real:now,paused,revision});
const gate=()=>{let enter,release;return {entered:new Promise(r=>enter=r),resume:new Promise(r=>release=r),enter:()=>enter(),release:()=>release()}};
function setup(t){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;'+schema);t.after(()=>sql.close());
 let after=async()=>{};
 const db={prepare(query){let params=[];return {
   bind(...args){params=args;return this;},
   execute(kind){const stmt=sql.prepare(query);if(kind==='first')return stmt.get(...params)||null;if(kind==='all')return {results:stmt.all(...params)};return {meta:{changes:Number(stmt.run(...params).changes)}};},
   async first(){const v=this.execute('first');await after(query,params,v);return v;},
   async all(){const v=this.execute('all');await after(query,params,v);return v;},
   async run(){return this.execute('run');}
 };},async batch(stmts){sql.exec('BEGIN');try{const r=stmts.map(s=>s.execute('run'));sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 async function call(route,p,body,c=clock(),raw){
   const method=body===undefined&&raw===undefined?'GET':'POST';
   const req=new Request('https://test.example/api/tournaments/'+route,{method,...(method==='POST'?{body:raw??JSON.stringify(body)}:{})});
   const response=(data,status=200)=>({status,data});
   return handleTournament(req,'tournaments/'+route,p,db,c,response,()=>{throw Error('Game result not expected in infrastructure test');});
 }
 async function create(){const r=await call('create',admin,{name:'Test event',mode:'catch',variant:'short',flamingoPlays:false,timed:false});assert.equal(r.status,201);return r.data.tournament.id;}
 async function join(id,p){assert.equal((await call('join',p,{tournament:id})).status,200);}
 return {sql,call,create,join,setAfter(fn){after=fn}};
}
function holdRoster(x,id){
 const g=gate();let once=false;
 x.setAfter(async(query,params)=>{if(!once&&query.startsWith('SELECT account_key,account_name,deck_key,withdrawn_at')&&params[0]===id){once=true;g.enter();await g.resume;}});
 return g;
}
test('late join invalidates the stale start without partial rounds or pairings',{timeout:15000},async t=>{
 const x=setup(t),id=await x.create();await x.join(id,person(1));await x.join(id,person(2));
 const g=holdRoster(x,id),start=x.call('start',admin,{tournament:id});await g.entered;
 try{await x.join(id,person(3));}finally{g.release();}
 assert.equal((await start).status,409);
 assert.equal(x.sql.prepare('SELECT status FROM tcg_tournaments').get().status,'open');
 assert.equal(x.sql.prepare('SELECT COUNT(*) n FROM tcg_tournament_rounds').get().n,0);
 assert.equal(x.sql.prepare('SELECT COUNT(*) n FROM tcg_tournament_pairings').get().n,0);
 const retry=await x.call('start',admin,{tournament:id});assert.equal(retry.status,200);
 assert.equal(retry.data.tournament.members,3);assert.equal(retry.data.tournament.matches.length,2);
});
test('late withdrawal cannot start a tournament using a removed participant',{timeout:15000},async t=>{
 const x=setup(t),id=await x.create();await x.join(id,person(1));await x.join(id,person(2));
 const g=holdRoster(x,id),start=x.call('start',admin,{tournament:id});await g.entered;
 try{assert.equal((await x.call('withdraw',person(2),{tournament:id})).status,200);}finally{g.release();}
 assert.equal((await start).status,409);
 assert.equal(x.sql.prepare('SELECT COUNT(*) n FROM tcg_tournament_pairings').get().n,0);
 assert.equal((await x.call('start',admin,{tournament:id})).status,409);
});
test('invalid tournament and match bodies are rejected as client input errors',async t=>{
 const x=setup(t);
 for(const raw of ['{','null','[]']){
  await assert.rejects(x.call('create',admin,undefined,clock(),raw),e=>e.status===400);
  await assert.rejects(x.call('match/forfeit',person(1),undefined,clock(),raw),e=>e.status===400);
 }
 assert.equal(x.sql.prepare('SELECT COUNT(*) n FROM tcg_tournaments').get().n,0);
});
test('intermission uses the virtual clock, preserves untimed setting and advances only once',{timeout:15000},async t=>{
 const x=setup(t),id=await x.create();for(let i=1;i<=3;i++)await x.join(id,person(i));
 assert.equal((await x.call('start',admin,{tournament:id},clock(100000))).status,200);
 // Mark the first-round fixtures completed directly: this tests scheduling, not game rules.
 x.sql.prepare("UPDATE tcg_tournament_pairings SET outcome=CASE WHEN player_b IS NULL THEN 'bye' ELSE 'draw' END,finished_at=110000 WHERE tournament_id=?").run(id);
 const before=await x.call('current',person(1),undefined,clock(139999));assert.equal(before.data.tournament.round,1);assert.equal(before.data.tournament.nextAt,140000);
 const paused=await x.call('current',person(1),undefined,clock(150000,true));assert.equal(paused.data.tournament.round,1);assert.equal(paused.data.tournament.paused,true);
 const results=await Promise.all([x.call('current',person(1),undefined,clock(140000)),x.call('current',person(2),undefined,clock(140000))]);
 assert.ok(results.every(r=>r.status===200));
 assert.equal(x.sql.prepare('SELECT COUNT(*) n FROM tcg_tournament_rounds').get().n,2);
 const current=await x.call('current',person(1),undefined,clock(140001));assert.equal(current.data.tournament.round,2);assert.equal(current.data.tournament.timed,false);
});
