window.TCGTournament = (() => {
  const esc = escapeStat, badge=name=>window.partyAccountBadge?.(name)??esc(name);
  const date = new Intl.DateTimeFormat('de-CH',{timeZone:'Europe/Zurich',day:'2-digit',month:'2-digit',year:'numeric'});
  let host, timer, countdown, generation = 0, matchId, current, redrawKey, pending;
  let lastPollAt = 0, sessionEnded=false, archiveView=null;
  let miniModule,standardDecks=[];

  function format(t) {
    return t.mode==='tcg'?'Grosses TCG · TEF–DLR · 60 Karten':t.mode === 'mes' ? 'Mein erstes Spiel' : 'Pokémon Catch · ' + (t.variant === 'long' ? 6 : 4) + ' Punkte';
  }
  function titleInfo(t) {
    return esc(format(t)+' · '+date.format(t.createdAt));
  }
  function title(t) {
    return esc(t.name)+' – '+esc(date.format(t.createdAt));
  }
  function stopMatch() {
    if (!matchId) return;
    matchId=null;
    miniModule?.stopMiniTcgOnline();
    window.TCGMESOnline.stop();
    window.TCGOnline.stop();
  }
  function stop() {
    generation++;
    clearTimeout(timer);
    clearInterval(countdown);
    stopMatch();
    host=null;current=null;redrawKey=null;pending=false;sessionEnded=false;archiveView=null;
  }

  async function api(route, body) {
    return window.TCGTransport.request('tournaments/'+route,{method:body===undefined?'GET':'POST',body,account:TCGAccount.name});
  }

  const block = () => host.querySelector('[data-tournament-body]');
  const notice = value => { if (host) host.querySelector('[role=status]').textContent=value; };

  function drawStandings(t) {
    const done=t.status==='finished';
    const rows=t.standings.map(p=>`<tr${done&&p.rank===1?' class="tournamentWinning"':''}>
      <td>${p.rank}</td><th scope="row">${badge(p.name)}${p.withdrawn?' <small>Zurückgezogen</small>':''}</th>
      <td>${p.points}</td><td>${p.wins}</td><td>${p.draws}</td><td>${p.losses}</td><td>${p.byes}</td></tr>`).join('');
    if (!rows) return '<p>Die Teilnehmerliste ist noch leer.</p>';
    const champs = done ? t.standings.filter(p=>p.rank===1).map(p=>badge(p.name)).join(', ') : '';
    return `<h3>${done?'Abschlussrangliste':'Rangliste'}</h3>
      ${champs?`<p><strong>1. Platz</strong> · ${champs}</p>`:''}
      <div class="tournamentTable"><table>
        <thead><tr><th>Rang</th><th>Name</th><th>Punkte</th><th>Siege</th><th>Remis</th><th>Niederlagen</th><th>Freilose</th></tr></thead>
        <tbody>${rows}</tbody></table></div>`;
  }

  function createForm() {
    return `<section><h2>Turnier erstellen</h2><form data-tournament-create>
      <label>Turniername<input name="name" maxlength="80" required></label>
      <label>Spielmodus<select name="mode"><option value="mes">Mein erstes Spiel</option><option value="catch">Pokémon Catch</option><option value="tcg">Grosses TCG · TEF–DLR · 60 Karten</option></select></label>
      <label hidden>Spielziel<select name="variant"><option value="short">4 Punkte</option><option value="long">6 Punkte</option></select></label>
      <label>Zeitlimit<select name="timed"><option value="yes">Mit Zeit</option><option value="no">Ohne Zeit</option></select></label><label class="tournamentCheck"><input name="flamingoPlays" type="checkbox"> Ich spiele als Ho-Oh mit</label>
      <button class="primary">Turnier eröffnen</button></form></section>`;
  }

  function registration(t) {
    if (TCGAccount.admin&&!t.flamingoPlays) return '<p>Du leitest dieses Turnier.</p>';
    const choices=(t.mode==='tcg'?standardDecks.map(d=>[d.id,d.name]):Object.entries(MESEngine.deckNames)).map(([type,name])=>
      `<option value="${type}"${t.viewer.deck===type?' selected':''}>${esc(name)}</option>`).join('');
    if (t.viewer.joined&&t.mode==='catch') return '<p>Du bist angemeldet.</p>';
    const select=t.mode!=='catch'?`<label>Starterdeck<select name="deck" required>
      <option value="" disabled${t.viewer.deck?'':' selected'}>Bitte wählen</option>${choices}</select></label>`:'';
    return `<form data-tournament-join>${select}<button class="primary"${t.paused?' disabled':''}>${t.viewer.joined?'Deck speichern':'Turnier beitreten'}</button></form>`;
  }

  function resultLabel(pair) {
    if (pair.outcome==='a') return 'Sieg für '+pair.first;
    if (pair.outcome==='b') return 'Sieg für '+pair.second;
    return {draw:'Unentschieden',bye:'Freilos · 3 Turnierpunkte',pending:'Partie läuft'}[pair.outcome];
  }

  function drawArchivedRounds(t) {
    const rounds=Array.from({length:t.round},(_,i)=>i+1);
    return rounds.map(round=>`<section><h3>Runde ${round}</h3>
      ${t.results.filter(pair=>pair.round===round).map(pair=>`<div class="studioRow"><div>
        <strong>${badge(pair.first)+(pair.second?' – '+badge(pair.second):'')}</strong>
        <small>${esc(resultLabel(pair))}</small></div></div>`).join('')}</section>`).join('');
  }

  function drawFixtures(t) {
    return `<section><h3>Runde ${t.round} von ${t.rounds}</h3>
      ${t.nextAt!==null?`<p data-break>${t.paused?'Rundenpause angehalten':'Nächste Runde wird vorbereitet …'}</p>`:''}
      ${t.matches.map(p=>{
        let label = p.second ? badge(p.first)+' – '+badge(p.second) : badge(p.first)+' · Freilos';
        if (p.own) label += ' · Deine Paarung';
        const result=resultLabel(p);
        const button = p.game && ((p.own && p.outcome==='pending'&&!t.viewer.withdrawn)||(t.viewer.canWatch&&p.outcome==='pending'));
        return `<div class="studioRow"><div><strong>${label}</strong><small>${esc(result)}</small></div>
          ${button?`<button type="button" data-tournament-game="${esc(p.game)}">${p.own?'Zur Partie':'Zuschauen'}</button>`:''}</div>`;
      }).join('')}</section>`;
  }

  function draw(t) {
    const nextKey=JSON.stringify(t?{...t,serverNow:0}:null);
    if (nextKey===redrawKey) return;
    redrawKey=nextKey;
    if (!t) {
      block().innerHTML='<section><p>Momentan ist kein Turnier offen.</p></section>'+(TCGAccount.admin?createForm():'');
    } else {
      const open=t.status==='open';
      const adminStart=TCGAccount.admin&&open
        ? `<button class="primary" data-tournament-start${t.ready<2||t.paused||t.flamingoPlays&&!t.viewer.joined?' disabled':''}>Turnier starten</button>`:'';
      const withdraw=t.viewer.joined&&!t.viewer.withdrawn&&t.status!=='finished'
        ? `<button data-tournament-withdraw${t.paused?' disabled':''}>${open?'Abmelden':'Aus Turnier zurückziehen'}</button>`:'';
      const cancel=TCGAccount.admin&&t.status!=='finished'
        ? `<button data-tournament-cancel${t.paused?' disabled':''}>Turnier abbrechen</button>`:'';
      block().innerHTML=`<section><h2>${title(t)}</h2><p>${esc(format(t))} · ${t.timed===false?'Ohne Zeit':'Mit Zeit'}</p>
        <p>${t.members} angemeldet${open?' · Anmeldung offen':t.status==='finished'?' · Abgeschlossen':''}</p>
        ${t.paused&&t.status==='running'?'<p>Ho-Oh hat alle Multiplayer-Spiele pausiert.</p>':''}
        ${open?registration(t):''}<div class="tournamentActions">${adminStart}${withdraw}${cancel}</div></section>
        ${t.round&&t.status!=='finished'?drawFixtures(t):''}
        <section>${drawStandings(t)}</section>${t.status==='finished'?drawArchivedRounds(t):''}
        ${t.status==='finished'&&TCGAccount.admin?createForm():''}`;
    }
    const create=block().querySelector('[data-tournament-create]');
    if (create) {
      const mode=create.elements.namedItem('mode'), variant=create.elements.namedItem('variant');
      mode.onchange=()=>{variant.closest('label').hidden=mode.value!=='catch';};
      create.onsubmit=event=>{
        event.preventDefault();
        const form=new FormData(create);
        update('create',{name:form.get('name'),mode:mode.value,variant:mode.value!=='catch'?'standard':variant.value,
          flamingoPlays:form.has('flamingoPlays'),timed:form.get('timed')==='yes'});
      };
    }
    const join=block().querySelector('[data-tournament-join]');
    if (join) join.onsubmit=event=>{event.preventDefault();update('join',{tournament:t.id,deck:new FormData(join).get('deck')});};
    const start=block().querySelector('[data-tournament-start]');
    if (start) start.onclick=()=>update('start',{tournament:t.id});
    const withdraw=block().querySelector('[data-tournament-withdraw]');
    if (withdraw) withdraw.onclick=()=>{
      if (t.status==='open'||confirm('Möchtest du dich aus dem Turnier zurückziehen? Deine bisherigen Ergebnisse bleiben bestehen.')) {
        update('withdraw',{tournament:t.id});
      }
    };
    const cancel=block().querySelector('[data-tournament-cancel]');
    if (cancel) cancel.onclick=()=>{
      if (confirm('Möchtest du dieses Turnier abbrechen?')) update('cancel',{tournament:t.id});
    };
    block().querySelectorAll('[data-tournament-game]').forEach(button=>button.onclick=()=>{
      generation++;clearTimeout(timer);pending=false;redrawKey=null;matchId=button.dataset.tournamentGame;
      update();
    });
  }

  function updateCountdown() {
    const timerNode=host?.querySelector('[data-break]');
    if (!timerNode||current?.nextAt==null) return;
    const now=current.serverNow+(current.paused?0:Math.max(0,performance.now()-lastPollAt));
    const seconds=Math.max(0,Math.ceil((current.nextAt-now)/1000));
    timerNode.textContent=(current.paused?'Rundenpause angehalten · ':'Nächste Runde in ')+seconds+' s';
  }

  async function archive(page=0,id=null) {
    if(sessionEnded||!host?.isConnected)return;
    archiveView={page,id,failed:false};
    const g=++generation;
    pending=false;
    clearTimeout(timer);
    stopMatch();
    try {
      const data=await api(id?'archive?id='+encodeURIComponent(id):'archive?page='+page);
      if (g!==generation||!host?.isConnected) return;
      notice('');
      if (data.tournament) {
        block().innerHTML=`<section><h2>${title(data.tournament)}</h2>${drawStandings(data.tournament)}</section>
          ${drawArchivedRounds(data.tournament)}<button data-back-archive>Zurück zum Turnierarchiv</button>`;
        block().querySelector('[data-back-archive]').onclick=()=>archive(page);
        return;
      }
      block().innerHTML=`<section><h2>Turnierarchiv</h2>
        ${data.archive.length?data.archive.map(t=>`<div class="studioRow"><div><strong>${title(t)}</strong>
          <small>${esc(format(t))}</small></div><button data-archive-id="${esc(t.id)}">Rangliste</button></div>`).join(''):'<p>Es gibt noch keine abgeschlossenen Turniere.</p>'}
        <div class="tournamentActions">${page>0?'<button data-archive-previous>Vorherige Seite</button>':''}
        ${data.hasMore?'<button data-archive-next>Nächste Seite</button>':''}</div></section>`;
      block().querySelectorAll('[data-archive-id]').forEach(button=>button.onclick=()=>archive(page,button.dataset.archiveId));
      const prev=block().querySelector('[data-archive-previous]');
      const next=block().querySelector('[data-archive-next]');
      if (prev) prev.onclick=()=>archive(page-1);
      if (next) next.onclick=()=>archive(page+1);
    } catch (error) {
      if (g===generation){archiveView.failed=true;if(error.status===401){sessionEnded=true;block().textContent='Bitte melde dich über die Startseite erneut an.';}notice(error.message);}
    }
  }

  async function gameAction(action, body={}) {
    if (action==='leave') {
      generation++;clearTimeout(timer);pending=false;stopMatch();
      redrawKey=null;
      return update();
    }
    return update(action,body,true);
  }

  async function update(action,body,gameCall=false) {
    if (sessionEnded||archiveView||!host?.isConnected||pending||!TCGAccount.online||TCGAccount.testing) return;
    const g=generation;
    clearTimeout(timer);
    pending=true;
    try {
      if (matchId) {
        const command=gameCall&&action!=='current'?action:'current';
        const payload=command==='current'?await api('match/current?id='+encodeURIComponent(matchId)):
          await api('match/'+command,{...body,id:matchId,idCard:body?.id});
        if (g!==generation) return;
        const match=payload.match,expectedMatch=matchId;
        const scopedAction=(action,body)=>{if(g===generation&&matchId===expectedMatch)return gameAction(action,body);};
        if(match.mode==='tcg'){
          miniModule??=await import('./mini-tcg-board.js?v=party-recovery1');
          if(g!==generation||!matchId)return;
          miniModule.renderMiniTcgOnline(match,scopedAction);
        }else (match.mode==='mes'?window.TCGMESOnline:window.TCGOnline).render(block(),match,scopedAction);
      } else {
        const payload=await api(action||'current',body);
        const receivedAt=performance.now();
        if (g!==generation) return;
        let tournament=payload.tournament;
        if (!tournament&&!action&&current?.status==='running') {
          try {
            tournament=(await api('archive?id='+encodeURIComponent(current.id))).tournament;
          } catch (error) {
            if (error.status!==404) throw error;
          }
          if (g!==generation) return;
        }
        if(tournament?.mode==='tcg'&&!standardDecks.length){
          standardDecks=(await import('./standard-tcg-decks.js')).STANDARD_TCG_DECKS;
          if(g!==generation)return;
        }
        current=tournament??(!action&&current?.status==='finished'?current:null);
        lastPollAt=receivedAt;
        draw(current);
        updateCountdown();
      }
      notice('');
    } catch (error) {
      if (g!==generation) return;
      if(error.status===401){sessionEnded=true;stopMatch();block().textContent='Bitte melde dich über die Startseite erneut an.';notice(error.message);return;}
      if (matchId&&error.status===404){stopMatch();redrawKey=null;}
      if (matchId) {
        miniModule?.miniTcgOnlineStatus(error.message);
        window.TCGMESOnline.status(error.message);
        window.TCGOnline.status(error.message);
      }
      notice(error.message);
      if (error.status===503&&!current&&!matchId) {
        block().innerHTML='<p>Die Turnierfunktion ist zurzeit nicht verfügbar.</p>';
      }
    } finally {
      if (g===generation) {
        pending=false;
        if(!sessionEnded)timer=setTimeout(()=>update(),matchId?1800:current?.status==='running'?2200:6000);
      }
    }
  }

  function open(element) {
    stop();
    host=element;
    host.innerHTML='<div class="tournamentActions"><button data-current>Aktuelles Turnier</button><button data-archive>Turnierarchiv</button></div><div data-tournament-body></div><p role="status">Turnierstatus wird geladen …</p>';
    host.querySelector('[data-current]').onclick=()=>{
      generation++;
      pending=false;
      archiveView=null;
      redrawKey=null;
      stopMatch();
      update();
    };
    host.querySelector('[data-archive]').onclick=()=>archive();
    countdown=setInterval(updateCountdown,250);
    update();
  }

  function resume(){if(sessionEnded||!host?.isConnected||pending||document.hidden)return;if(archiveView){if(archiveView.failed)archive(archiveView.page,archiveView.id);return;}update();}
  window.addEventListener('online',resume);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)resume();});
  return { open,stop,titleInfo };
})();


