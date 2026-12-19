/* Shared transport for private account and lobby requests. Never retries writes. */
window.TCGTransport=(()=>{
  async function request(route,{method='GET',body,account,timeout=12000}={}){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const headers={'Content-Type':'application/json'};
      if(account)headers['X-Party-Account']=account;
      const r=await fetch('/api/'+route,{method,headers,credentials:'same-origin',cache:'no-store',signal:controller.signal,body:body===undefined?undefined:JSON.stringify(body)});
      let j;
      try{j=await r.json();}catch(e){
        if(controller.signal.aborted)throw e;
        throw Object.assign(Error(r.status===401?'Sitzung abgelaufen. Bitte erneut anmelden.':'Ungültige Serverantwort.'),{status:r.status});
      }
      if(!r.ok)throw Object.assign(Error(j?.error||'Verbindung fehlgeschlagen.'),{status:r.status});
      return j;
    }catch(e){
      if(controller.signal.aborted)throw Object.assign(Error('Zeitüberschreitung. Verbindung wird erneut geprüft.'),{status:0});
      if(e?.status!==undefined)throw e;
      throw Object.assign(Error('Verbindung unterbrochen. Bitte erneut versuchen.'),{status:0});
    }finally{clearTimeout(timer);}
  }
  return {request};
})();
