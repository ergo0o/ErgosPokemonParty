import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {onRequest} from '../functions/api/[[route]].js';

// Isolated SQLite with the production account/lobby schema. No live data or credentials.
const schema=`CREATE TABLE party_users (id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL, iterations INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'player' CHECK(role IN ('player','admin')), created_at INTEGER NOT NULL);
CREATE TABLE party_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES party_users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE party_login_limits (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE tcg_profiles (
 account_key TEXT PRIMARY KEY,
 revision INTEGER NOT NULL DEFAULT 0,
 payload TEXT NOT NULL DEFAULT '{}',
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE tcg_lobbies (
 code TEXT PRIMARY KEY, host_key TEXT NOT NULL, host_name TEXT NOT NULL,
 guest_key TEXT, guest_name TEXT, host_ready INTEGER NOT NULL DEFAULT 0,
 guest_ready INTEGER NOT NULL DEFAULT 0, variant TEXT NOT NULL,
 expires_at INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0
, mode TEXT NOT NULL DEFAULT 'catch' CHECK(mode IN ('catch','mes')), host_deck TEXT, guest_deck TEXT);
CREATE TABLE tcg_lobby_requests (
 lobby_id TEXT NOT NULL,
 account_key TEXT NOT NULL,
 account_name TEXT NOT NULL,
 request_id TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','denied','accepted','spectator')),
 updated_at INTEGER NOT NULL,
 PRIMARY KEY(lobby_id,account_key),
 FOREIGN KEY(lobby_id) REFERENCES tcg_lobbies(code) ON DELETE CASCADE
);
CREATE TABLE tcg_matches (
 code TEXT PRIMARY KEY,
 game_id TEXT NOT NULL UNIQUE,
 state TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 FOREIGN KEY(code) REFERENCES tcg_lobbies(code) ON DELETE CASCADE
);
CREATE TABLE tcg_tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) > 0),
  mode TEXT NOT NULL,
  variant TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'running', 'finished', 'cancelled')),
  flamingo_plays INTEGER NOT NULL DEFAULT 0 CHECK(flamingo_plays IN (0, 1)),
  created_at INTEGER NOT NULL,
  round_count INTEGER CHECK(round_count >= 1),
  finished_at INTEGER,
  revision INTEGER NOT NULL DEFAULT 0,
  operation_id TEXT
);`;
const origin='https://private.example.test';
const password='isolated-test-passphrase';
const invite='isolated-player-invite-123';
const adminInvite='isolated-admin-invite-456';
function setup(t){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;'+schema);
  t.after(()=>sqlite.close());
  let before=async()=>{},after=async()=>{};
  const db={
    prepare(sql){
      let params=[];
      return {
        bind(...args){params=args;return this;},
        execute(kind){
          const s=sqlite.prepare(sql);
          if(kind==='first')return s.get(...params)||null;
          if(kind==='all')return {results:s.all(...params)};
          return {meta:{changes:Number(s.run(...params).changes)}};
        },
        async first(){await before(sql,params);const v=this.execute('first');await after(sql,params,v);return v;},
        async all(){await before(sql,params);const v=this.execute('all');await after(sql,params,v);return v;},
        async run(){await before(sql,params);const v=this.execute('run');await after(sql,params,v);return v;}
      };
    },
    async batch(stmts){
      sqlite.exec('BEGIN');
      try{const results=stmts.map(s=>s.execute('run'));sqlite.exec('COMMIT');return results;}
      catch(e){sqlite.exec('ROLLBACK');throw e;}
    }
  };
  const env={TCG_DB:db,PARTY_INVITE:invite,PARTY_ADMIN_INVITE:adminInvite};
  async function call(route,token,body,method=body===undefined?'GET':'POST',expectedAccount){
    const request=new Request(origin+'/api/'+route,{method,headers:{Origin:origin,...(token?{Cookie:token}:{}),...(expectedAccount?{'X-Party-Account':expectedAccount}:{}),'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const r=await onRequest({request,env,params:{route:route.split('/')}});
    return {status:r.status,data:await r.json(),cookie:r.headers.get('Set-Cookie')?.split(';')[0]};
  }
  async function register(username,code=invite){
    const r=await call('register',null,{username,password,invite:code});
    assert.equal(r.status,200,JSON.stringify(r.data));
    assert.ok(r.cookie);return r.cookie;
  }
  async function create(token){
    const r=await call('lobby/create',token,{mode:'catch',variant:'short'});
    assert.equal(r.status,200,JSON.stringify(r.data));assert.ok(r.data.lobby.isHost);return r.data.lobby.code;
  }
  async function request(token,code){assert.equal((await call('lobby/request',token,{code})).status,200);}
  async function requestId(host,code,username){
    const r=await call('lobby/current',host);assert.equal(r.data.lobby.code,code);
    const match=r.data.lobby.requests.find(x=>x.name===username);assert.ok(match);return match.id;
  }
  return {sqlite,call,register,create,request,requestId,setBefore(fn){before=fn},setAfter(fn){after=fn}};
}
function gate(){
  let entered,release;
  return {entered:new Promise(r=>entered=r),releasePromise:new Promise(r=>release=r),enter:()=>entered(),release:()=>release()};
}

test('isolated registration, admin separation, session switch and lobby reconnection',{timeout:15000},async t=>{
  const x=setup(t);
  const alice=await x.register('AliceTest');
  const bob=await x.register('BobTest');
  assert.equal((await x.call('register',null,{username:'aliceTEST',password,invite})).status,409);
  assert.equal((await x.call('register',null,{username:'Ergo',password,invite})).status,403);
  const admin=await x.register('Ergo',adminInvite);
  assert.equal((await x.call('profile',admin)).data.identity.role,'admin');
  assert.equal((await x.call('admin/access',alice)).status,403);
  const code=await x.create(alice);
  await x.request(bob,code);
  const id=await x.requestId(alice,code,'BobTest');
  assert.equal((await x.call('lobby/decide',alice,{code,id,decision:'accept'})).status,200);
  assert.equal((await x.call('lobby/current',bob)).data.lobby.code,code);
  const relog=await x.call('login',alice,{username:'AliceTest',password});
  assert.equal(relog.status,200);assert.notEqual(relog.cookie,alice);
  assert.equal((await x.call('profile',alice)).status,401);
  assert.equal((await x.call('lobby/current',relog.cookie)).data.lobby.code,code);
  assert.equal((await x.call('lobby/current',bob)).data.lobby.code,code);
  assert.equal((await x.call('logout',relog.cookie,{},'POST')).status,200);
  assert.equal((await x.call('profile',relog.cookie)).status,401);
  const fresh=await x.call('login',null,{username:'AliceTest',password});
  assert.equal((await x.call('lobby/current',fresh.cookie)).data.lobby.code,code);
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM party_users').get().n,3);
});

test('simultaneous ready actions for both lobby members are not lost',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('HostTest'),b=await x.register('GuestTest');
  const code=await x.create(a);await x.request(b,code);
  assert.equal((await x.call('lobby/decide',a,{code,id:await x.requestId(a,code,'GuestTest'),decision:'accept'})).status,200);
  const g=gate();let arrivals=0;
  x.setAfter(async(sql)=>{
    if(sql.startsWith('SELECT l.*, EXISTS(SELECT 1 FROM tcg_matches')&&arrivals<2){
      if(++arrivals===2)g.release();await g.releasePromise;
    }
  });
  const results=await Promise.all([x.call('lobby/ready',a,{code,ready:true}),x.call('lobby/ready',b,{code,ready:true})]);
  assert.deepEqual(results.map(z=>z.status),[200,200]);
  const current=await x.call('lobby/current',a);
  assert.equal(current.data.lobby.hostReady,true);assert.equal(current.data.lobby.guestReady,true);
  const duplicate=await x.call('lobby/ready',a,{code,ready:true});
  assert.equal(duplicate.status,200);assert.equal(duplicate.data.lobby.hostReady,true);
});

test('a concurrent spectator acceptance prevents creation of another lobby',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('HostTest'),b=await x.register('GuestTest');
  const code=await x.create(a);await x.request(b,code);
  const id=await x.requestId(a,code,'GuestTest');
  const g=gate();let once=false;
  x.setBefore(async(sql)=>{if(!once&&sql==='DELETE FROM tcg_lobbies WHERE expires_at<=?'){once=true;g.enter();await g.releasePromise;}});
  const create=x.call('lobby/create',b,{mode:'catch',variant:'short'});
  await g.entered;
  try{assert.equal((await x.call('lobby/decide',a,{code,id,decision:'spectator'})).status,200);}
  finally{g.release();}
  const result=await create;
  assert.equal(result.status,200);assert.equal(result.data.lobby.code,code);assert.equal(result.data.lobby.spectator,true);
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM tcg_lobbies').get().n,1);
});

test('concurrent player and spectator acceptance cannot give one account two memberships',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('HostOne'),b=await x.register('HostTwo'),c=await x.register('GuestTest');
  const first=await x.create(a),second=await x.create(b);await x.request(c,first);await x.request(c,second);
  const firstId=await x.requestId(a,first,'GuestTest'),secondId=await x.requestId(b,second,'GuestTest');
  const g=gate();let once=false;
  x.setAfter(async(sql,params)=>{if(!once&&sql.startsWith('SELECT account_key,account_name FROM tcg_lobby_requests WHERE request_id=')&&params[0]===firstId){once=true;g.enter();await g.releasePromise;}});
  const accept=x.call('lobby/decide',a,{code:first,id:firstId,decision:'accept'});
  await g.entered;
  try{assert.equal((await x.call('lobby/decide',b,{code:second,id:secondId,decision:'spectator'})).status,200);}
  finally{g.release();}
  assert.equal((await accept).status,409);
  const current=await x.call('lobby/current',c);
  assert.equal(current.data.lobby.code,second);assert.equal(current.data.lobby.spectator,true);
  assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM tcg_lobbies WHERE guest_key IS NOT NULL').get().n,0);
});

test('stale ready request cannot approve a changed lobby configuration',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('HostTest'),b=await x.register('GuestTest');
  const code=await x.create(a);await x.request(b,code);
  assert.equal((await x.call('lobby/decide',a,{code,id:await x.requestId(a,code,'GuestTest'),decision:'accept'})).status,200);
  const g=gate();let once=false;
  x.setAfter(async(sql,params)=>{if(!once&&sql.startsWith('SELECT l.*, EXISTS(SELECT 1 FROM tcg_matches')){once=true;g.enter();await g.releasePromise;}});
  const ready=x.call('lobby/ready',b,{code,ready:true});
  await g.entered;
  try{assert.equal((await x.call('lobby/configure',a,{code,mode:'catch',variant:'short',timed:false})).status,200);}
  finally{g.release();}
  assert.equal((await ready).status,409);
  const current=await x.call('lobby/current',b);
  assert.equal(current.data.lobby.timed,false);assert.equal(current.data.lobby.guestReady,false);
});

test('a stale tab cannot read, change or log out the account now owning the cookie',{timeout:15000},async t=>{
  const x=setup(t),alice=await x.register('AliceTest'),bob=await x.register('BobTest');
  const code=await x.create(bob);
  assert.equal((await x.call('lobby/current',bob,undefined,'GET','AliceTest')).status,401);
  assert.equal((await x.call('lobby/leave',bob,{code},'POST','AliceTest')).status,401);
  assert.equal((await x.call('logout',bob,{},'POST','AliceTest')).status,401);
  assert.equal((await x.call('profile',bob,undefined,'GET','BobTest')).status,200);
  assert.equal((await x.call('lobby/current',bob)).data.lobby.code,code);
  assert.equal((await x.call('profile',alice)).status,200);
});

test('a spectator promotion cannot resurrect a lobby expired after the request was read',{timeout:15000},async t=>{
  const x=setup(t),a=await x.register('HostTest'),b=await x.register('GuestTest');
  const code=await x.create(a);await x.request(b,code);
  const id=await x.requestId(a,code,'GuestTest');
  assert.equal((await x.call('lobby/decide',a,{code,id,decision:'spectator'})).status,200);
  let once=false;
  x.setAfter(async(sql)=>{if(!once&&sql.startsWith('SELECT account_key,account_name FROM tcg_lobby_requests WHERE lobby_id=')&&sql.includes("status='spectator'")){once=true;x.sqlite.prepare('UPDATE tcg_lobbies SET expires_at=0 WHERE code=?').run(code);}});
  assert.equal((await x.call('lobby/role',a,{code,id,role:'player'})).status,409);
  assert.equal(x.sqlite.prepare('SELECT guest_key FROM tcg_lobbies WHERE code=?').get(code).guest_key,null);
});
