import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {onRequest} from '../functions/api/[[route]].js';
import {digest} from '../lib/party-auth.js';
function fixture(){
 const db=new DatabaseSync(':memory:');
 for(const name of ['schema','party-auth'])db.exec(readFileSync(new URL('../db/'+name+'.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../migrations/party-invitations.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../migrations/party-pokemon-claims.sql',import.meta.url),'utf8'));
 db.exec(readFileSync(new URL('../migrations/party-password-resets.sql',import.meta.url),'utf8'));
 const env={PARTY_INVITE:'fixture-player-invite-123456',PARTY_ADMIN_INVITE:'fixture-admin-invite-123456',TCG_DB:{async batch(statements){db.exec('BEGIN');try{const out=[];for(const statement of statements)out.push(await statement.run());db.exec('COMMIT');return out;}catch(error){db.exec('ROLLBACK');throw error;}},prepare(sql){const s=db.prepare(sql);const bind=(...args)=>({first:async()=>s.get(...args),all:async()=>({results:s.all(...args)}),run:async()=>({meta:s.run(...args)})});return {bind,...bind()}}}};
 async function call(route,{body,cookie,origin='https://party.test',ip='192.0.2.1'}={}){
 const r=await onRequest({request:new Request('https://party.test/api/'+route,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':ip,...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)}),env,params:{route:[route]}});
 return {status:r.status,body:await r.json(),setCookie:r.headers.get('set-cookie')};
 }
 return {db,env,call};
}
test('independent registration, login, role, expiry, logout and hashed tokens',async()=>{
 const {db,env,call}=fixture();
 const user={username:'Pikachu',password:'correct horse battery staple',invite:env.PARTY_INVITE};
 assert.equal((await call('register',{body:{...user,invite:'invalid'}})).status,403);
 assert.equal((await call('register',{body:{...user,username:'Ho-Oh'}})).status,403);
 assert.equal((await call('register',{body:user,origin:'https://other.test'})).status,403);
 const registered=await call('register',{body:user});
 assert.equal(registered.status,200);assert.equal(registered.body.identity.role,'player');
 assert.match(registered.setCookie,/HttpOnly/i);assert.match(registered.setCookie,/Secure/i);assert.match(registered.setCookie,/SameSite=Strict/i);
 const cookie=registered.setCookie.split(';')[0],token=cookie.split('=')[1];
 const row=db.prepare('SELECT * FROM party_users WHERE username=?').get(user.username);
 assert.notEqual(row.password_hash,user.password);assert.equal(row.iterations,600000);
 assert.equal(db.prepare('SELECT token_hash FROM party_sessions').get().token_hash,await digest(token));
 assert.equal((await call('profile',{cookie})).body.identity.username,user.username);
 assert.equal((await call('register',{body:user})).status,409);
 assert.equal((await call('login',{body:{username:user.username,password:'wrong'}})).status,401);
 const login=await call('login',{body:user,cookie});assert.equal(login.status,200);
 assert.equal((await call('profile',{cookie})).status,401);
 const cookie2=login.setCookie.split(';')[0];assert.equal((await call('profile',{cookie:cookie2})).status,200);
 assert.equal((await call('logout',{body:{},cookie:cookie2})).status,200);
 assert.equal((await call('profile',{cookie:cookie2})).status,401);
 const admin=await call('register',{body:{...user,username:'Ho-Oh',invite:env.PARTY_ADMIN_INVITE}});
 assert.equal(admin.status,200);assert.equal(admin.body.identity.role,'admin');
 const adminCookie=admin.setCookie.split(';')[0];db.prepare('UPDATE party_sessions SET expires_at=0').run();
 assert.equal((await call('profile',{cookie:adminCookie})).status,401);
 db.close();
});
test('rate limit and guest endpoint',async()=>{
 const {db,call}=fixture();
 assert.equal((await call('access')).status,200);assert.equal((await call('profile')).status,401);
 for(let i=0;i<8;i++)assert.equal((await call('register',{body:{username:'Glumanda',password:'long-test-password',invite:'wrong'}})).status,403);
 assert.equal((await call('register',{body:{username:'Glumanda',password:'long-test-password',invite:'wrong'}})).status,429);
 db.close();
});

