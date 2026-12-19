const enc=new TextEncoder();
export const ITERATIONS=600000;
export const SESSION_MS=12*60*60*1000;
export const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
export async function digest(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));}
export function equal(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0;}
export async function passwordHash(password,salt,iterations=ITERATIONS){const k=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations},k,256));}
export function validName(s){return typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/.test(s)&&!['gast','constructor','prototype','__proto__'].includes(s.toLowerCase());}
export async function limit(db,key,max=8){const now=Date.now();const row=await db.prepare("INSERT INTO party_login_limits(key,attempts,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN expires_at<=? THEN 1 ELSE MIN(attempts+1,100000) END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING attempts").bind(key,now+900000,now,now).first();return row.attempts<=max;}
export async function identity(env,token){if(!/^[a-f0-9]{64}$/.test(token||''))return null;return await env.TCG_DB.prepare('SELECT u.id AS key,u.username,u.role FROM party_sessions s JOIN party_users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(token),Date.now()).first();}
export async function revoke(env,token){if(/^[a-f0-9]{64}$/.test(token||''))await env.TCG_DB.prepare('DELETE FROM party_sessions WHERE token_hash=?').bind(await digest(token)).run();}
export async function session(env,user){const token=randomHex(32),now=Date.now();await env.TCG_DB.prepare('INSERT INTO party_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await digest(token),user.key,now+SESSION_MS).run();try{await env.TCG_DB.prepare('DELETE FROM party_sessions WHERE token_hash IN (SELECT token_hash FROM party_sessions WHERE expires_at<=? LIMIT 100)').bind(now).run();}catch{/* Best-effort removal of expired sessions must not break login. */}return token;}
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
export async function authenticate(env,r,b,register=false){
 const db=env.TCG_DB,name=typeof b?.username==='string'?b.username.trim():'',pass=b?.password;
 if(!validName(name)||typeof pass!=='string'||pass.length>256||pass.length<(register?12:1))return {status:400,error:'Spielername oder Passwort ungültig.'};
 const ip=r.headers.get('CF-Connecting-IP')||'unknown',ipKey='ip:'+await digest(ip),nameKey='name:'+name.toLowerCase();
 if(!await limit(db,ipKey,30)||!await limit(db,nameKey,8))return {status:429,error:'Zu viele Versuche. Bitte später erneut versuchen.'};
 let u=await db.prepare('SELECT id AS key,username,role,password_hash,salt,iterations FROM party_users WHERE username=? COLLATE NOCASE').bind(name).first();
 if(register){
  const admin=name.toLowerCase()==='ergo',secret=admin?env.PARTY_ADMIN_INVITE:env.PARTY_INVITE;
  if(typeof b.invite!=='string'||b.invite.length>256)return invalidInvite();
  const legacy=typeof secret==='string'&&secret.length>=20&&equal(await digest(secret),await digest(b.invite));
  let inviteId=null;
  if(!legacy){
   const code=b.invite.trim();if(admin||!invitePattern.test(code))return invalidInvite();
   const row=await db.prepare('SELECT id FROM party_invites WHERE code_hash=? AND '+activeInvite).bind(await digest(code.toLowerCase()),Date.now()).first();
   if(!row)return invalidInvite();inviteId=row.id;
  }
  if(u)return {status:409,error:'Spielername nicht verfügbar.'};
  const salt=randomHex(32),key=crypto.randomUUID(),role=admin?'admin':'player',hash=await passwordHash(pass,salt),now=Date.now();
  const fields=[key,name,hash,salt,ITERATIONS,role,now];
  let inserted;
  if(inviteId){
   // D1 batch is one transaction. Recheck expiry, deactivation and capacity
   // inside the INSERT; charge only when this exact, newly generated user exists.
   const results=await db.batch([
    db.prepare('INSERT OR IGNORE INTO party_users(id,username,password_hash,salt,iterations,role,created_at) SELECT ?,?,?,?,?,?,? FROM party_invites WHERE id=? AND '+activeInvite).bind(...fields,inviteId,now),
    db.prepare('UPDATE party_invites SET uses=uses+1 WHERE id=? AND EXISTS (SELECT 1 FROM party_users WHERE id=?)').bind(inviteId,key)
   ]);
   inserted=results[0];
   if(inserted.meta.changes!==1){
    if(await db.prepare('SELECT id FROM party_users WHERE username=? COLLATE NOCASE').bind(name).first())return {status:409,error:'Spielername nicht verfügbar.'};
    return invalidInvite();
   }
  }else inserted=await db.prepare('INSERT OR IGNORE INTO party_users(id,username,password_hash,salt,iterations,role,created_at) VALUES(?,?,?,?,?,?,?)').bind(...fields).run();
  if(inserted.meta.changes!==1)return {status:409,error:'Spielername nicht verfügbar.'};
  u={key,username:name,role};
 }else{
  const hash=await passwordHash(pass,u?.salt||'00000000000000000000000000000000',u?.iterations||ITERATIONS);
  if(!u||!equal(hash,u.password_hash))return {status:401,error:'Anmeldung fehlgeschlagen.'};
 }
 await db.prepare('DELETE FROM party_login_limits WHERE key=?').bind(nameKey).run();return {user:u};
}
