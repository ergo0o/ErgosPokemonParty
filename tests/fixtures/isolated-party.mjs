import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {onRequest} from '../../functions/api/[[route]].js';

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
);
CREATE TABLE tcg_match_results (
 game_id TEXT PRIMARY KEY,
 mode TEXT NOT NULL,
 variant TEXT NOT NULL,
 player0_key TEXT NOT NULL,
 player1_key TEXT NOT NULL,
 player0_name TEXT NOT NULL,
 player1_name TEXT NOT NULL,
 winner INTEGER,
 score0 INTEGER NOT NULL,
 score1 INTEGER NOT NULL,
 end_reason TEXT NOT NULL,
 ended_at INTEGER NOT NULL,
 duration_ms INTEGER NOT NULL,
 replay TEXT
);`;
export const origin='https://private.example.test';
export const password='isolated-test-passphrase';
export const invite='isolated-player-invite-123';
export const adminInvite='isolated-admin-invite-456';
export function setup(t){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;'+schema);
  sqlite.exec(readFileSync(new URL('../../migrations/party-invitations.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../../migrations/party-pokemon-claims.sql',import.meta.url),'utf8'));
 sqlite.exec(readFileSync(new URL('../../migrations/party-password-resets.sql',import.meta.url),'utf8'));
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
    const request=new Request(origin+'/api/'+route,{method,headers:{Origin:origin,...(token?{Cookie:token}:{}),...(expectedAccount?{'X-Party-Account':encodeURIComponent(expectedAccount)}:{}),'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const r=await onRequest({request,env,params:{route:route.split('?')[0].split('/')}});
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
  return {sqlite,env,call,register,create,request,requestId,setBefore(fn){before=fn},setAfter(fn){after=fn}};
}
export function gate(){
  let entered,release;
  return {entered:new Promise(r=>entered=r),releasePromise:new Promise(r=>release=r),enter:()=>entered(),release:()=>release()};
}

