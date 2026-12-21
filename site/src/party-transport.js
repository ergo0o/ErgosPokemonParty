/* Shared transport for private account and lobby requests. Never retries writes. */
window.TCGTransport=(()=>{
  async function request(route,{method='GET',body,account,timeout=12000}={}){
    if(account&&window.TCGAccount&&(!window.TCGAccount.online||window.TCGAccount.name!==account))throw Object.assign(Error('Sitzung abgelaufen oder Konto gewechselt.'),{status:401});
    const scoped=account&&window.TCGAccount?.online&&window.TCGAccount.name===account;const generation=scoped?window.TCGAccount.generation:undefined;const current=()=>!scoped||(window.TCGAccount.name===account&&window.TCGAccount.generation===generation);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const headers={'Content-Type':'application/json'};
      if(account)headers['X-Party-Account']=encodeURIComponent(account);
      const r=await fetch('/api/'+route,{method,headers,credentials:'same-origin',cache:'no-store',signal:controller.signal,body:body===undefined?undefined:JSON.stringify(body)});
      if(r.status===401&&scoped&&current())window.TCGAccount.invalidateSession(account,generation);
      if(!current())throw Object.assign(Error('Sitzung abgelaufen oder Konto gewechselt.'),{status:401});
      let j;
      try{j=await r.json();}catch(e){
        if(controller.signal.aborted)throw e;
        throw Object.assign(Error(r.status===401?'Sitzung abgelaufen. Bitte erneut anmelden.':'Ungültige Serverantwort.'),{status:r.status});
      }
      if(!current())throw Object.assign(Error('Sitzung abgelaufen oder Konto gewechselt.'),{status:401});
      if(!r.ok)throw Object.assign(Error(j?.error||'Verbindung fehlgeschlagen.'),{status:r.status});
      return j;
    }catch(e){
      if(!current())throw Object.assign(Error('Sitzung abgelaufen oder Konto gewechselt.'),{status:401});
      if(controller.signal.aborted)throw Object.assign(Error('Zeitüberschreitung. Verbindung wird erneut geprüft.'),{status:0});
      if(e?.status!==undefined)throw e;
      throw Object.assign(Error('Verbindung unterbrochen. Bitte erneut versuchen.'),{status:0});
    }finally{clearTimeout(timer);}
  }
  return {request};
})();


