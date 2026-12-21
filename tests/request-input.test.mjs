import test from 'node:test';
import assert from 'node:assert/strict';
import {cookieToken,parseObject,readJsonObject,RequestInputError} from '../lib/request-input.js';
import {onRequest} from '../functions/api/[[route]].js';
import {digest} from '../lib/party-auth.js';

const origin='https://example.test';
const token='a'.repeat(64);
const tokenHash=await digest(token);
function req(route,{method='POST',body,cookie='party_session='+token,headers={}}={}){
  return new Request(origin+'/api/'+route,{method,headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json',...headers},...(body===undefined?{}:{body})});
}
function envFor({locked=false,role='player'}={}){
  const writes=[];
  return {writes,TCG_DB:{
    prepare(sql){
      let binds=[];
      return {
        bind(...args){binds=args;return this;},
        async first(){
          if(sql.includes('FROM party_sessions s JOIN party_users'))return binds[0]===tokenHash?{key:'u1',username:'TestPlayer',role}:null;
          if(sql.includes('__tcg_site_settings__'))return {payload:JSON.stringify({locked})};
          if(sql.includes('__tcg_pause_clock__'))return null;
          if(sql.includes('FROM party_users WHERE username'))return null;
          if(sql.includes('party_login_limits'))return {attempts:1};
          throw Error('Unexpected query: '+sql);
        },
        async run(){writes.push({sql,binds});return {meta:{changes:1}};}
      };
    }
  }};
}
async function call(route,options={},env=envFor()){
  const response=await onRequest({request:req(route,options),env,params:{route:route.split('/')}});
  return {response,body:await response.json(),env};
}

test('session cookie parsing rejects malformed encoding and invalid tokens',()=>{
  assert.equal(cookieToken(req('profile',{method:'GET',cookie:'other=1; party_session='+token})),token);
  assert.equal(cookieToken(req('profile',{method:'GET',cookie:'party_session=%61'+token.slice(1)})),token);
  for(const value of ['%','%E0%A4%A','short','A'.repeat(64),''])assert.equal(cookieToken(req('profile',{method:'GET',cookie:'party_session='+value})),'');
});

test('JSON input must be an object and limits count bytes, not characters',async()=>{
  for(const invalid of ['null','[]','42','"x"','{'])assert.equal(parseObject(invalid),null);
  assert.deepEqual(await readJsonObject(req('login',{body:'{"a":1}'}),7),{a:1});
  await assert.rejects(readJsonObject(req('login',{body:'{"v":"ä"}'}),9),e=>e instanceof RequestInputError&&e.status===413);
  await assert.rejects(readJsonObject(req('login',{body:'null'})),e=>e instanceof RequestInputError&&e.status===400);
  await assert.rejects(readJsonObject(req('login',{body:'{}',headers:{'Content-Length':'99999'}}),1024),e=>e instanceof RequestInputError&&e.status===413);
});

test('damaged session cookie returns 401 and logout cannot overwrite a newer cookie',async()=>{
  const invalid='party_session=%E0%A4%A';
  const profile=await call('profile',{method:'GET',cookie:invalid});
  assert.equal(profile.response.status,401);
  assert.deepEqual(profile.env.writes,[]);
  const logout=await call('logout',{cookie:invalid});
  assert.equal(logout.response.status,200);
  // A delayed response may arrive after another tab has set a newer session.
  assert.equal(logout.response.headers.get('Set-Cookie'),null);
  assert.deepEqual(logout.env.writes,[]);
  const valid=await call('logout');
  assert.equal(valid.response.status,200);
  assert.equal(valid.response.headers.get('Set-Cookie'),null);
  assert.deepEqual(valid.env.writes.map(x=>x.binds),[[tokenHash]]);
});

test('invalid login, profile, lobby and admin JSON receives 400 with no writes',async()=>{
  const routes=[['login','POST','player'],['register','POST','player'],['profile','PUT','player'],['lobby/create','POST','player'],['lobby/join','POST','player'],['admin/pause','POST','admin'],['admin/access','POST','admin']];
  for(const [route,method,role] of routes){
    for(const body of ['{','null','[]']){
      const got=await call(route,{method,body},envFor({role}));
      assert.equal(got.response.status,400,route+' '+body);
      assert.deepEqual(got.env.writes,[],route);
    }
  }
});

test('locked registration cannot create a regular player account',async()=>{
  const env=envFor({locked:true});
  env.PARTY_INVITE='test-invite-long-enough';
  const regular=await call('register',{body:JSON.stringify({username:'Bisasam',password:'test-password-long',invite:env.PARTY_INVITE})},env);
  assert.equal(regular.response.status,423);
  assert.equal(regular.body.locked,true);
  assert.deepEqual(env.writes,[]);
  const admin=await call('register',{body:JSON.stringify({username:'Ho-Oh',password:'test-password-long',invite:'invalid'})},env);
  assert.equal(admin.response.status,403);
  assert.deepEqual(env.writes,[]);
});

test('profile rejects invalid nested data and foreign account keys without modifying storage',async()=>{
  for(const [nested,status] of [['{',400],['42',400],['null',400],['[]',400],['{"AnotherPlayer":{}}',403]]){
    const got=await call('profile',{method:'PUT',body:JSON.stringify({username:'TestPlayer',revision:0,values:{'tcg-v21-profiles':nested}})});
    assert.equal(got.response.status,status,nested);
    assert.deepEqual(got.env.writes,[]);
  }
});

test('input limits and origin checks apply before DB mutation',async()=>{
  const oversized=await call('login',{body:JSON.stringify({username:'a'.repeat(4100)})});
  assert.equal(oversized.response.status,413);
  assert.deepEqual(oversized.env.writes,[]);
  const crossOrigin=await call('lobby/create',{body:'{}',headers:{Origin:'https://other.test'}});
  assert.equal(crossOrigin.response.status,403);
  assert.deepEqual(crossOrigin.env.writes,[]);
});

