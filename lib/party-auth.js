import {pokemonAccountName} from '../site/src/pokemon-account-names.js';
const enc=new TextEncoder();
export const ITERATIONS=600000;
export const SESSION_MS=12*60*60*1000;
export const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
export async function digest(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));}
export function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
export async function passwordHash(password,salt,iterations=ITERATIONS){const k=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations},k,256));}
export function validName(s){return typeof s==='string'&&(!!pokemonAccountName(s)||/^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/.test(s)&&!['gast','constructor','prototype','__proto__'].includes(s.toLowerCase()));}
export async function limit(db,key,max=8){const now=Date.now();const row=await db.prepare("INSERT INTO party_login_limits(key,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN expires_at<=? THEN 1 ELSE MIN(attempts+1,100000) END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING attempts").bind(key,now+900000,now,now).first();return row.attempts<=max;}
export async function identity(env,token){if(!/^[a-f0-9]{64}$/.test(token||''))return null;return await env.TCG_DB.prepare('SELECT u.id AS key,u.username,u.role FROM party_sessions s JOIN party_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(token),Date.now()).first();}
export async function revoke(env,token){if(/^[a-f0-9]{64}$/.test(token||''))await env.TCG_DB.prepare('DELETE FROM party_sessions WHERE token_hash=?').bind(await digest(token)).run();}
export async function session(env,user){const token=randomHex(32),now=Date.now();const hash=await digest(token);
 // Do not mint a session based on a password that was changed after verification.
 if(user.credentialHash){const written=await env.TCG_DB.prepare('INSERT INTO party_sessions(token_hash,user_id,expires_at) SELECT ?,?,? WHERE EXISTS (SELECT 1 FROM party_users WHERE id=? AND password_hash=?)').bind(hash,user.key,now+SESSION_MS,user.key,user.credentialHash).run();if(written.meta.changes!==1)return null;}
 else await env.TCG_DB.prepare('INSERT INTO party_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(hash,user.key,now+SESSION_MS).run();try{await env.TCG_DB.prepare('DELETE FROM party_sessions WHERE token_hash IN (SELECT token_hash FROM party_sessions WHERE expires_at<=? LIMIT 100)').bind(now).run();}catch{/* Best-effort removal of expired sessions must not break login. */}return token;}
// Managed invitations are player-only, high entropy, and stored as hashes.
const invitePattern=/^EP-[a-f0-9]{32}$/i;
const activeInvite='disabled_at IS NULL AND expires_at>? AND (max_uses IS NULL OR uses<max_uses)';
const invalidInvite=()=>({status:403,error:'Einladung ungültig, abgelaufen oder aufgebraucht.'});
const inviteFields='id,label,created_at AS createdAt,expires_at AS expiresAt,max_uses AS maxUses,uses,disabled_at AS disabledAt';
export async function listInvites(db){
 const {results=[]}=await db.prepare('SELECT '+inviteFields+' FROM party_invites ORDER BY created_at DESC,id DESC').all();
 return {invitations:results,now:Date.now()};
}
export async function createInvite(db,b){
 const now=Date.now(),label=typeof b?.label==='string'?b.label.trim():'',expiresAt=b?.expiresAt,maxUses=b?.maxUses;
 if(!label||label.length>80||!Number.isSafeInteger(expiresAt)||expiresAt<=now||expiresAt>now+366*86400000||!(maxUses===null||Number.isSafeInteger(maxUses)&&maxUses>=1&&maxUses<=1000))return {status:400,error:'Bezeichnung, Ablaufdatum (maximal 366 Tage) oder Verwendungslimit (1–1000 bzw. unbegrenzt) ungültig.'};
 const id=crypto.randomUUID(),code='EP-'+randomHex(16);
 await db.prepare('INSERT INTO party_invites(id,code_hash,label,created_at,expires_at,max_uses) VALUES(?,?,?,?,?,?)').bind(id,await digest(code.toLowerCase()),label,now,expiresAt,maxUses).run();
 return {status:201,code,invitation:{id,label,createdAt:now,expiresAt,maxUses,uses:0,disabledAt:null}};
}
export async function disableInvite(db,b){
 if(b?.confirm!==true||typeof b.id!=='string'||!(/^[a-f0-9-]{36}$/).test(b.id))return {status:400,error:'Bestätigung oder Code-ID ungültig.'};
 const result=await db.prepare('UPDATE party_invites SET disabled_at=? WHERE id=? AND disabled_at IS NULL').bind(Date.now(),b.id).run();
 if(result.meta.changes!==1&&!await db.prepare('SELECT id FROM party_invites WHERE id=?').bind(b.id).first())return {status:404,error:'Einladung nicht gefunden.'};
 return {status:200,ok:true};
}
// Existing legacy usernames still work; any existing account with either official
// alias reserves the entire species even if it predates the claims table.
const availableSpecies='NOT EXISTS (SELECT 1 FROM party_pokemon_claims WHERE species_id=?) AND NOT EXISTS (SELECT 1 FROM party_users WHERE username COLLATE NOCASE IN (?,?))';
const speciesArgs=species=>[species.id,species.de,species.en];
async function speciesAvailable(db,species){
 const row=await db.prepare('SELECT CASE WHEN '+availableSpecies+' THEN 1 ELSE 0 END AS available').bind(...speciesArgs(species)).first();
 return row?.available===1;
}
export async function checkPokemonName(db,raw){
 if(typeof raw!=='string'||raw.length>64)return {valid:false};
 const species=pokemonAccountName(raw);
 if(!species)return {valid:false};
 return {valid:true,name:species.name,german:species.de,english:species.en,available:species.id!==250&&await speciesAvailable(db,species),adminOnly:species.id===250};
}
function nameTaken(){return {status:409,error:'Dieser Pokémon-Name ist bereits vergeben. Auch der Name in der anderen Sprache ist reserviert.'};}
export async function authenticate(env,r,b,register=false){
 const db=env.TCG_DB,raw=typeof b?.username==='string'?b.username.trim():'',pass=b?.password;
 const species=raw.length<=64?pokemonAccountName(raw):null,admin=species?.id===250;
 if(register&&!admin&&!species)return {status:400,error:'Bitte wähle einen deutschen oder englischen Pokémon-Namen.'};
 const name=species?.name??raw;
 if(!validName(name)||typeof pass!=='string'||pass.length>256||pass.length<(register?12:1))return {status:400,error:'Spielername oder Passwort ungültig.'};
 const ip=r.headers.get('CF-Connecting-IP')||'unknown',ipKey='ip:'+await digest(ip),nameKey='name:'+name.toLowerCase();
 if(!await limit(db,ipKey,30)||!await limit(db,nameKey,8))return {status:429,error:'Zu viele Versuche. Bitte später erneut versuchen.'};
 let u=await db.prepare('SELECT id AS key,username,role,password_hash,salt,iterations FROM party_users WHERE username=? COLLATE NOCASE').bind(name).first();
 if(register){
  const secret=admin?env.PARTY_ADMIN_INVITE:env.PARTY_INVITE;
  if(typeof b.invite!=='string'||b.invite.length>256)return invalidInvite();
  const legacy=typeof secret==='string'&&secret.length>=20&&equal(await digest(secret),await digest(b.invite));
  let inviteId=null;
  if(!legacy){
   const code=b.invite.trim();if(admin||!invitePattern.test(code))return invalidInvite();
   const row=await db.prepare('SELECT id FROM party_invites WHERE code_hash=? AND '+activeInvite).bind(await digest(code.toLowerCase()),Date.now()).first();
   if(!row)return invalidInvite();inviteId=row.id;
  }
  if(u)return admin?{status:409,error:'Spielername nicht verfügbar.'}:nameTaken();
  if(species&&!await speciesAvailable(db,species))return nameTaken();
  const salt=randomHex(32),key=crypto.randomUUID(),role=admin?'admin':'player',hash=await passwordHash(pass,salt),now=Date.now();
  const fields=[key,name,hash,salt,ITERATIONS,role,now];let inserted;
  if(species){
   // One transaction protects both species aliases and invitation capacity.
   const condition=availableSpecies+(inviteId?' AND EXISTS (SELECT 1 FROM party_invites WHERE id=? AND '+activeInvite+')':'');
   const statements=[
    db.prepare('INSERT OR IGNORE INTO party_users(id,username,password_hash,salt,iterations,role,created_at) SELECT ?,?,?,?,?,?,? WHERE '+condition).bind(...fields,...speciesArgs(species),...(inviteId?[inviteId,now]:[])),
    db.prepare('INSERT INTO party_pokemon_claims(species_id,user_id) SELECT ?,? WHERE EXISTS (SELECT 1 FROM party_users WHERE id=?)').bind(species.id,key,key)
   ];
   if(inviteId)statements.push(db.prepare('UPDATE party_invites SET uses=uses+1 WHERE id=? AND EXISTS (SELECT 1 FROM party_users WHERE id=?)').bind(inviteId,key));
   const results=await db.batch(statements);inserted=results[0];
   if(inserted.meta.changes!==1){if(!await speciesAvailable(db,species))return nameTaken();return invalidInvite();}
  }else inserted=await db.prepare('INSERT OR IGNORE INTO party_users(id,username,password_hash,salt,iterations,role,created_at) VALUES(?,?,?,?,?,?,?)').bind(...fields).run();
  if(inserted.meta.changes!==1)return {status:409,error:'Spielername nicht verfügbar.'};
  u={key,username:name,role,password_hash:hash};
 }else{
  const hash=await passwordHash(pass,u?.salt||'00000000000000000000000000000000',u?.iterations||ITERATIONS);
  if(!u||!equal(hash,u.password_hash))return {status:401,error:'Anmeldung fehlgeschlagen.'};
 }
 await db.prepare('DELETE FROM party_login_limits WHERE key=?').bind(nameKey).run();return {user:{key:u.key,username:u.username,role:u.role,credentialHash:u.password_hash}};
}

// Both security actions rotate the credential hash and revoke all existing
// sessions atomically. A parallel login verified against the old hash cannot
// mint a new session after the rotation. The username and profile stay intact.
export async function secureAccount(env,person,token,body,changePassword){
 const current=body?.currentPassword,next=body?.newPassword;
 if(typeof current!=='string'||current.length<1||current.length>256||body?.confirm!==true||
    (changePassword?(typeof next!=='string'||next.length<12||next.length>256||next===current):next!==undefined))
  return {status:400,error:'Passwort oder Bestätigung ungültig. Das neue Passwort muss mindestens 12 Zeichen haben und anders sein.'};
 const db=env.TCG_DB,rateKey='security:'+person.key;
 if(!await limit(db,rateKey,8))return {status:429,error:'Zu viele Versuche. Bitte später erneut versuchen.'};
 const sessionHash=await digest(token);
 const u=await db.prepare('SELECT password_hash,salt,iterations FROM party_users WHERE id=?').bind(person.key).first();
 const verified=await passwordHash(current,u?.salt||'00000000000000000000000000000000',u?.iterations||ITERATIONS);
 if(!u||!equal(verified,u.password_hash))return {status:403,error:'Aktuelles Passwort ist falsch.'};
 const salt=randomHex(32),hash=await passwordHash(changePassword?next:current,salt),now=Date.now();
 const results=await db.batch([
   db.prepare('UPDATE party_users SET password_hash=?,salt=?,iterations=? WHERE id=? AND password_hash=? AND EXISTS (SELECT 1 FROM party_sessions WHERE user_id=? AND token_hash=? AND expires_at>?)').bind(hash,salt,ITERATIONS,person.key,u.password_hash,person.key,sessionHash,now),
   db.prepare('DELETE FROM party_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM party_users WHERE id=? AND password_hash=?)').bind(person.key,person.key,hash),
   db.prepare('DELETE FROM party_password_resets WHERE user_id=? AND EXISTS (SELECT 1 FROM party_users WHERE id=? AND password_hash=?)').bind(person.key,person.key,hash)
 ]);
 if(results[0].meta.changes!==1)return {status:409,error:'Konto oder Sitzung wurde inzwischen geändert. Bitte erneut anmelden.'};
 // Best effort; no credentials are included in the result.
 try{await db.prepare('DELETE FROM party_login_limits WHERE key=?').bind(rateKey).run();}catch{}
 return {status:200,ok:true,reauthenticate:true};
}

// Public session references are domain-separated digests of the stored token
// hashes. The browser never receives the bearer token or the stored hash.
const publicSessionId=hash=>digest('party-session-id:v1:'+hash);
export async function listSessions(env,person,token){
 const now=Date.now(),current=await digest(token);
 const {results=[]}=await env.TCG_DB.prepare('SELECT token_hash,expires_at FROM party_sessions WHERE user_id=? AND expires_at>? ORDER BY expires_at DESC,token_hash').bind(person.key,now).all();
 return {sessions:await Promise.all(results.map(async row=>({id:await publicSessionId(row.token_hash),current:row.token_hash===current,createdAt:row.expires_at-SESSION_MS,expiresAt:row.expires_at})))};
}
async function verifySecurityPassword(env,person,current){
 if(typeof current!=='string'||current.length<1||current.length>256)return {status:400,error:'Aktuelles Passwort erforderlich.'};
 const db=env.TCG_DB;
 if(!await limit(db,'security:'+person.key,8))return {status:429,error:'Zu viele Versuche. Bitte später erneut versuchen.'};
 const u=await db.prepare('SELECT password_hash,salt,iterations FROM party_users WHERE id=?').bind(person.key).first();
 const verified=await passwordHash(current,u?.salt||'00000000000000000000000000000000',u?.iterations||ITERATIONS);
 return u&&equal(verified,u.password_hash)?{credentialHash:u.password_hash}:{status:403,error:'Aktuelles Passwort ist falsch.'};
}
async function clearSecurityLimit(db,key){try{await db.prepare('DELETE FROM party_login_limits WHERE key=?').bind('security:'+key).run();}catch{}}
export async function revokeSessionById(env,person,token,b){
 if(b?.confirm!==true||typeof b.id!=='string'||!/^[a-f0-9]{64}$/.test(b.id))return {status:400,error:'Sitzung oder Bestätigung ungültig.'};
 const verified=await verifySecurityPassword(env,person,b.currentPassword);if(!verified.credentialHash)return verified;
 const db=env.TCG_DB,current=await digest(token);
 const {results=[]}=await db.prepare('SELECT token_hash FROM party_sessions WHERE user_id=? AND expires_at>?').bind(person.key,Date.now()).all();
 let target;for(const row of results)if(equal(await publicSessionId(row.token_hash),b.id))target=row.token_hash;
 if(!target)return {status:404,error:'Sitzung nicht gefunden oder bereits beendet.'};
 const now=Date.now(),result=await db.prepare('DELETE FROM party_sessions WHERE user_id=? AND token_hash=? AND expires_at>? AND EXISTS (SELECT 1 FROM party_sessions WHERE user_id=? AND token_hash=? AND expires_at>?) AND EXISTS (SELECT 1 FROM party_users WHERE id=? AND password_hash=?)').bind(person.key,target,now,person.key,current,now,person.key,verified.credentialHash).run();
 if(result.meta.changes!==1)return {status:409,error:'Sitzung wurde inzwischen geändert. Bitte aktualisieren.'};
 await clearSecurityLimit(db,person.key);return {status:200,ok:true,reauthenticate:target===current};
}

const RESET_MS=30*60*1000,resetPattern=/^PR-[a-f0-9]{32}$/i;
const unavailableReset=()=>({status:403,error:'Wiederherstellungscode ungültig oder abgelaufen.'});
export async function adminPasswordReset(env,person,token,b,disable=false){
 if(person.role!=='admin')return {status:403,error:'Kein Adminzugriff.'};
 const name=typeof b?.username==='string'&&b.username.length<=64?b.username.trim():'';
 if(!validName(name)||b.confirm!==true)return {status:400,error:'Kontoname oder Bestätigung ungültig.'};
 const verified=await verifySecurityPassword(env,person,b.currentPassword);if(!verified.credentialHash)return verified;
 const db=env.TCG_DB,user=await db.prepare("SELECT id,username FROM party_users WHERE username=? COLLATE NOCASE AND role='player'").bind(pokemonAccountName(name)?.name??name).first();
 if(!user)return {status:404,error:'Spielerkonto nicht gefunden. Admin-Konten sind ausgeschlossen.'};
 const sessionHash=await digest(token),now=Date.now();
 const adminGuard="EXISTS (SELECT 1 FROM party_sessions s JOIN party_users a ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND a.id=? AND a.role='admin' AND a.password_hash=?)";
 const guard=[sessionHash,now,person.key,verified.credentialHash];
 if(disable){
  // Deletion is idempotent; verify the administrator still has a valid session.
  const result=await db.prepare('DELETE FROM party_password_resets WHERE user_id=? AND '+adminGuard).bind(user.id,...guard).run();
  if(!result.meta.changes&&!await identity(env,token))return {status:401,error:'Bitte erneut anmelden.'};
  await clearSecurityLimit(db,person.key);return {status:200,ok:true};
 }
 const code='PR-'+randomHex(16),codeHash=await digest(code.toLowerCase()),expiresAt=now+RESET_MS;
 const result=await db.prepare("INSERT INTO party_password_resets(user_id,code_hash,issued_at,expires_at) SELECT ?,?,?,? WHERE "+adminGuard+" AND EXISTS (SELECT 1 FROM party_users WHERE id=? AND role='player') ON CONFLICT(user_id) DO UPDATE SET code_hash=excluded.code_hash,issued_at=excluded.issued_at,expires_at=excluded.expires_at").bind(user.id,codeHash,now,expiresAt,...guard,user.id).run();
 if(result.meta.changes!==1)return {status:409,error:'Konto oder Sitzung wurde inzwischen geändert.'};
 // Bound the cleanup; an expired code is never redeemable even if retained.
 try{await db.prepare('DELETE FROM party_password_resets WHERE user_id IN (SELECT user_id FROM party_password_resets WHERE expires_at<=? LIMIT 100)').bind(now).run();}catch{}
 await clearSecurityLimit(db,person.key);return {status:201,username:user.username,code,expiresAt};
}
export async function redeemPasswordReset(env,r,b){
 const raw=typeof b?.username==='string'&&b.username.length<=64?b.username.trim():'',name=pokemonAccountName(raw)?.name??raw,code=b?.code,next=b?.newPassword;
 if(!validName(name)||typeof next!=='string'||next.length<12||next.length>256||typeof code!=='string'||!resetPattern.test(code))return {status:400,error:'Name, Code oder neues Passwort ungültig.'};
 const db=env.TCG_DB,ipKey='reset-ip:'+await digest(r.headers.get('CF-Connecting-IP')||'unknown'),nameKey='reset-name:'+name.toLowerCase();
 if(!await limit(db,ipKey,30)||!await limit(db,nameKey,8))return {status:429,error:'Zu viele Versuche. Bitte später erneut versuchen.'};
 const codeHash=await digest(code.toLowerCase()),user=await db.prepare("SELECT u.id FROM party_users u JOIN party_password_resets r ON r.user_id=u.id WHERE u.username=? COLLATE NOCASE AND u.role='player' AND r.code_hash=? AND r.expires_at>?").bind(name,codeHash,Date.now()).first();
 if(!user)return unavailableReset();
 const salt=randomHex(32),hash=await passwordHash(next,salt),now=Date.now();
 const results=await db.batch([
   db.prepare("UPDATE party_users SET password_hash=?,salt=?,iterations=? WHERE id=? AND role='player' AND EXISTS (SELECT 1 FROM party_password_resets WHERE user_id=? AND code_hash=? AND expires_at>?)").bind(hash,salt,ITERATIONS,user.id,user.id,codeHash,now),
   db.prepare('DELETE FROM party_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM party_users WHERE id=? AND password_hash=?)').bind(user.id,user.id,hash),
   db.prepare('DELETE FROM party_password_resets WHERE user_id=? AND code_hash=? AND EXISTS (SELECT 1 FROM party_users WHERE id=? AND password_hash=?)').bind(user.id,codeHash,user.id,hash)
 ]);
 if(results[0].meta.changes!==1)return unavailableReset();
 try{await db.prepare('DELETE FROM party_login_limits WHERE key=?').bind(nameKey).run();}catch{}
 return {status:200,ok:true};
}
