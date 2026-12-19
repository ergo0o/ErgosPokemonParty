// Request validation shared by account, profile and lobby endpoints.
export class RequestInputError extends Error {
  constructor(message,status=400){super(message);this.name='RequestInputError';this.status=status;}
}
export function cookieToken(request){
  const raw=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('party_session='));
  if(!raw)return '';
  try{
    const token=decodeURIComponent(raw.slice('party_session='.length));
    return /^[a-f0-9]{64}$/.test(token)?token:'';
  }catch{return '';}
}
export function parseObject(raw){
  try{
    const value=JSON.parse(raw);
    return value!==null&&typeof value==='object'&&!Array.isArray(value)?value:null;
  }catch{return null;}
}
export async function readJsonObject(request,maxBytes=250000,largeMessage='Anfrage zu gross.'){
  const declared=Number(request.headers.get('Content-Length'));
  if(declared>maxBytes)throw new RequestInputError(largeMessage,413);
  const reader=request.body?.getReader();
  if(!reader)throw new RequestInputError('Ungültige Anfrage.');
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let total=0,raw='';
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>maxBytes){
        await reader.cancel().catch(()=>{});
        throw new RequestInputError(largeMessage,413);
      }
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
  }catch(error){
    if(error instanceof RequestInputError)throw error;
    throw new RequestInputError('Ungültige Anfrage.');
  }finally{reader.releaseLock();}
  const value=parseObject(raw);
  if(!value)throw new RequestInputError('Ungültige Anfrage.');
  return value;
}
