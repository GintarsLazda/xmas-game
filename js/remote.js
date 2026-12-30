/* Vadītāja pults: telefonā (?join=<peerId>&k=<key>, caur PeerJS) vai vadītāja logs šajā datorā (?presenter=1, caur BroadcastChannel).
   Redz jautājumu ar pareizo atbildi, punktus un var vadīt spēli. */
import { h, mount, isTyping, countdownEl, stampClock } from './lib/dom.js';
import { baseUrl, withTestServer, medal, buzzTime, teamLabel } from './lib/util.js';
import { awardText } from './lib/awards.js';
import { fitTitles } from './lib/fit.js';
import { makeClient } from './net/peer.js';
import { applyTheme, appName } from './lib/theme.js';
import { PRESENTER_CHANNEL, TIMING, SCORE_STEPS } from './config.js';
import { t, tk, onLangChange, langSwitch } from './lib/i18n.js';

export function remoteMain(hostId, key, local){
  let S=null, online=false, status=tk('Savienojas…'), denied=null, client;
  let editing=false, step=100;   // „✏️ Labot punktus” atvērts šajā pultī; solis
  if (local){
    // vadītāja logs tajā pašā datorā: bez interneta, caur BroadcastChannel
    status = tk('Gaida spēles logu… (atver spēli citā logā vai cilnē)');
    if (!('BroadcastChannel' in window)){ status = tk('Šis pārlūks neatbalsta vadītāja logu.'); client = {send(){return false;}}; }
    else {
      const bc = new BroadcastChannel(PRESENTER_CHANNEL);
      let seen = 0;   // pēdējā ziņa no spēles loga; ja tas aizvērts – atkal gaidām
      bc.onmessage = e => { const d = e.data; if (!d) return; seen = performance.now(); if (d.t==='host'){ online=true; S=d; stampClock(S); applyTheme(S.theme); render(); } };
      const hello = () => bc.postMessage({t:'hello'});
      hello(); setInterval(()=>{
        if (S && performance.now() - seen > TIMING.presenterTimeoutMs){ S = null; online = false; render(); }
        if (S) bc.postMessage({t:'ping'}); else hello();
      }, TIMING.presenterPingMs);
      window.addEventListener('pagehide', ()=>{ try{ bc.postMessage({t:'bye'}); }catch(e){} });
      client = { send(d){ bc.postMessage(d); return true; } };
      const setTitle = () => { document.title = t('Vadītāja logs') + ' – ' + appName(); };
      setTitle(); onLangChange(setTitle);
      document.addEventListener('keydown', e=>{
        if (!S || isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k==='enter' || k===' ') e.preventDefault();   // fokusā palikusi poga netiek nospiesta
        // izloze / rezultāti / neizšķirtā ekrāni – tieši kā uz TV
        if (S.final){ if (k==='escape') ctl('board'); else if (k==='m') ctl('music'); return; }
        if (S.rb){ if (k==='enter' || k===' ') ctl('board'); else if (k==='escape') ctl('back'); return; }
        if (S.tb && (S.tb.intro || S.tb.hug)){ if (k==='enter' || k===' ') ctl('board'); return; }
        if (S.draw){ if (k==='enter' || k===' ' || k==='escape') ctl('board'); return; }
        if (k==='enter' || k==='p') ctl('ok');
        else if (k==='n' || k==='backspace') ctl('bad');
        else if (k==='a') ctl('reveal');
        else if (k==='u') ctl('undo');
        else if (k==='r') ctl('replay');
        else if (k==='escape') ctl('board');
        else if (k===' '){ e.preventDefault(); ctl('unlock'); }
      });
    }
  } else client = makeClient(hostId,
    c => { online=true; c.send({t:'remote', k:key}); render(); },
    d => { if (d && d.t==='host'){ S=d; denied=null; stampClock(S); applyTheme(S.theme); render(); }
           else if (d && d.t==='err'){ S=null; denied=String(d.msg||''); render(); } },
    s => { if (s){ online=false; status=s; } render(); });
  const title = () => h('div',{class:'row'}, h('h2',{style:'flex:1;margin:0',text: local ? t('🖥 Vadītāja logs') : t('🎛 Vadītāja pults')}), langSwitch());
  // telefona pultij: skaidri pasaka, ka tā ir tikai vadītājam, un piedāvā ceļu komandām, kas noskenējušas nepareizo kodu
  const intro = () => local ? null : h('div',{class:'muted',style:'font-size:14px;display:flex;flex-direction:column;gap:4px;align-items:flex-start'},
    h('span',{text:t('Tikai spēles vadītājam – šeit redzamas pareizās atbildes.')}),
    h('button',{class:'link',style:'padding:0', onclick:()=>{ location.href = withTestServer(baseUrl() + '?join=' + encodeURIComponent(hostId)); }},
      t('Esat komanda? Pievienojieties šeit →')));
  const cls = local ? 'rm pc' : 'rm';
  const ctl = (a, extra) => client.send(Object.assign({t:'ctl', a}, extra||{}));

  function render(){
    if (denied && !S){
      mount(h('div',{class:cls}, title(), intro(), h('div',{class:'err',text:t(denied)})));
      return;
    }
    if (!online || !S){
      mount(h('div',{class:cls}, title(), intro(), h('div',{class:'spin'}), h('div',{class:'muted',text: online?t('Gaida atļauju…'):t(status)})));
      return;
    }
    const T=S.teams;
    const scores = h('div',{class:'row rscores'}, T.map((tm,i)=> h('span',{style:`padding:4px 10px;border-radius:8px;background:var(--bg2);border-left:5px solid ${tm.color}`},
      (tm.online?'':'⚠ ') + teamLabel(tm) + ': ', h('b',{text:String(tm.score)}))));
    if (!S.canScore) editing = false;   // izloze / starpekrāns / izšķirošais / rezultāti – labošana aizveras
    const fix = !S.canScore ? null : !editing
      ? h('button',{class:'fixbtn', onclick:()=>{ editing = true; render(); }}, t('✏️ Labot punktus'))
      : h('div',{class:'rscore'},
          h('div',{class:'steps'}, h('span',{class:'muted',text:t('Solis:')}),
            SCORE_STEPS.map(v=> h('button',{class: v===step ? 'gold' : '', onclick:()=>{ step = v; render(); }}, String(v)))),
          T.map((tm,i)=> h('div',{class:'srow', style:'border-left-color:'+tm.color},
            h('span',{class:'sn',text:teamLabel(tm)}),
            h('button',{class:'minus', title:t('Atņemt {n} punktus', {n: step}), onclick:()=>ctl('score',{i, n:tm.name, d:-step})}, '−' + step),
            h('b',{class:'sv',text:String(tm.score)}),
            h('button',{class:'plus', title:t('Pieskaitīt {n} punktus', {n: step}), onclick:()=>ctl('score',{i, n:tm.name, d:step})}, '+' + step))),
          h('button',{class:'gold', onclick:()=>{ editing = false; render(); }}, t('✓ Gatavs')));
    let body;
    if (S.final){
      const F = S.final, shownRows = F.rows.slice(F.rows.length - F.shown);
      const champs = F.rows.filter(x=>x.place===1);
      body = [
        h('div',{class:'q',text: F.champ ? t('🏆 Čempioni: {list}', {list: champs.map(x=>teamLabel(T[x.i])).join(', ')}) : (F.drum ? '🥁 ' + t('Rezultāti…') : t('Rezultāti…'))}),
        shownRows.map(x=> h('div',{class:'muted rfin',style:'font-size:18px',text: medal(x.place) + ' ' + teamLabel(T[x.i]) + ' – ' + x.score})),
        F.awards ? h('div',{class:'q',text:'🎖 ' + t('Apbalvojumi {n}/{of}', {n: F.awards.length, of: F.awardsOf})}) : null,
        F.awards ? F.awards.map(a=>{ const x = awardText(a); return h('div',{class:'rfin',style:'font-size:17px'}, h('b',{text:x.icon + ' ' + x.title + ': '}), a.teams.map(i=>teamLabel(T[i])).join(', ') + ' – ' + x.detail); }) : null,
        h('div',{class:'big'},
          h('button',{class:'gold', onclick:()=>ctl('board')},t('Uz tabulu →')),
          S.hasSong && F.champ ? h('button',{onclick:()=>ctl('music')}, S.songOn ? t('⏸ Mūzika') : t('▶ Mūzika')) : null)];
    } else if (S.rb){
      const s = T[S.rb.starter];
      body = [h('div',{class:'q',text: t('🎬 {n}. RAUNDS!', {n: S.rb.n}) + (S.rb.x > 1 ? ' · ×' + S.rb.x : '')}),
        s ? h('div',{class:'muted rfin',text:t('Sāk: {name} – vismazāk punktu 🎯', {name: teamLabel(s)})}) : null,
        h('div',{class:'big'}, h('button',{class:'gold', onclick:()=>ctl('board')},t('Sākt raundu →'))),
        h('button',{onclick:()=>ctl('back')},t('← Atpakaļ uz tabulu'))];
    } else if (S.draw){
      const w = S.draw.winner!=null ? T[S.draw.winner] : null;
      body = [h('div',{class:'q',text: w ? t('🎉 Pirmo jautājumu izvēlas un pirmie atbild: {name}', {name: teamLabel(w)}) : t('Izloze…') + ' ' + S.draw.n}),
        w ? h('div',{class:'big'}, h('button',{class:'gold', onclick:()=>ctl('board')},t('Uz tabulu →'))) : null];
    } else if (S.tb && S.tb.hug){
      body = [h('div',{class:'q',text:t('🤗 Paliek neizšķirts: {list}', {list: S.tb.teams.map(i=>teamLabel(T[i])).join(', ')})}),
        h('div',{class:'big'}, h('button',{class:'gold', onclick:()=>ctl('board')},t('Uz rezultātiem →')))];
    } else if (S.tb && S.tb.intro){
      body = [h('div',{class:'q',text:t('⚔️ Neizšķirts: {list}', {list: S.tb.teams.map(i=>teamLabel(T[i])).join(', ')})}),
        h('div',{class:'muted',text:t('Izšķirošais jautājums {n}/{of} – sāksies pats pēc dažām sekundēm.', {n: S.tb.n, of: S.tb.of})}),
        h('div',{class:'big'}, h('button',{class:'gold', onclick:()=>ctl('board')},t('Sākt jautājumu →')))];
    } else if (S.phase==='board'){
      const cols=S.cats.length, rows=Math.max(...S.cats.map(c=>c.vals.length));
      const grid=h('div',{class:'rgrid', style:`grid-template-columns:repeat(${cols},minmax(0,1fr))`});
      S.cats.forEach(c=>grid.append(h('div',{class:'h'}, h('span',{text:c.name}))));
      for (let r=0;r<rows;r++) S.cats.forEach(c=>{
        const ci = c.ci;   // tēmas indekss visā spēlē (tabulā – tikai šī raunda tēmas)
        const v=c.vals[r];
        grid.append(v ? h('button',{disabled:v.used, class: v.used ? 'used' : v.dbl ? 'dbl' : '', title: v.dbl ? t('Slepenais dubultais jautājums (×2) – komandas to neredz') : null, onclick:()=>ctl('open',{c:ci,r})}, (v.dbl ? '💣' : '')+String(v.v)+(v.md==='img' ? ' 🖼' : v.md==='audio' ? ' 🎵' : '')) : h('div'));
      });
      const roundDone = S.cats.every(c=>c.vals.every(v=>v.used));
      body=[S.round ? h('div',{class:'muted',text: t('{n}. raunds', {n: S.round.n}) + ' / ' + S.round.of + (S.round.x > 1 ? ' · ×' + S.round.x : '')}) : null,
        h('div',{class:'q',text: S.over ? '🏁 ' + t('Visi jautājumi izspēlēti') : T[S.chooser] ? t('Izvēlas: {name}', {name: teamLabel(T[S.chooser])}) : t('Komandas vēl nav pieteikušās')}), grid,
        S.canUndo ? h('button',{onclick:()=>ctl('undo'), title:t('Atsaukt pēdējo ✓ / ✗ (U)')},t('↶ Atsaukt')) : null,
        S.canNext ? h('button',{class: roundDone ? 'gold' : '', onclick:()=>{ if (roundDone || confirm(t('Pabeigt šo raundu un sākt nākamo? Neizspēlētie jautājumi paliks neizspēlēti.'))) ctl('next'); }},t('⏭ Nākamais raunds')) : null,
        T.length ? h('button',{class: S.over ? 'gold' : '', onclick:()=>{ if (confirm(t('Beigt spēli un rādīt rezultātus?'))) ctl('final'); }},t('🏆 Rādīt rezultātus')) : null];
    } else {
      let st='';
      if (S.phase==='reading') st=t('Pogas vēl bloķētas…');
      else if (S.phase==='open') st=t('Pogas atvērtas – gaida spiedienu');
      else if (S.phase==='answering') st=t(S.bonus ? 'Atbild: {name} (izlozes balva)' : 'Atbild: {name}', {name: teamLabel(T[S.answering])});
      else st=t('Atbilde parādīta');
      body=[
        h('div',{class:'muted',text: S.tbq ? '⚔️ ' + t('Izšķirošais jautājums {n}/{of}', {n: S.tbq[0], of: S.tbq[1]}) : `${S.cat} · ${S.val}` + (S.double ? ' ×2 💣' : '')}),
        S.q ? h('div',{class:'q',text:S.q}) : null,
        S.media ? h('div',{class: S.media.missing ? 'warn' : 'muted', text:(S.media.type==='img' ? '🖼 ' : '🎵 ') + S.media.name + (S.media.missing ? ' – ' + t('fails nav šajā pārlūkā') : S.media.type==='audio' && S.clipOn ? ' – ' + t('skan…') : '')}) : null,
        h('div',{class:'a',text:'✓ '+S.a}),
        h('div',{class:'q', style:S.phase==='answering'?'color:'+T[S.answering].color:'', text:st}),
        S.phase==='answering' && S.clock ? countdownEl(S.clock.end - Date.now(), S.clock.total, t('⏰ Laiks!')) : null,
        S.order.length ? h('div',{class:'muted rfin',text:S.order.map((o,n)=>`${n+1}. ${teamLabel(T[o.team])} ${buzzTime(S.order, n)}`).join('  ·  ')}) : null,
        h('div',{class:'big'},
          h('button',{class:'ok', disabled:S.phase!=='answering', onclick:()=>ctl('ok')},t('✓ Pareizi')),
          h('button',{class:'bad', disabled:S.phase!=='answering', onclick:()=>ctl('bad')},t('✗ Nepareizi'))),
        h('div',{class:'row'},
          S.phase==='reading' ? h('button',{onclick:()=>ctl('unlock')},t('Atvērt pogas')) : null,
          S.phase!=='reveal' ? h('button',{onclick:()=>ctl('reveal')},t('Rādīt atbildi')) : null,
          S.media && S.media.type==='audio' ? h('button',{onclick:()=>ctl('replay'), title:t('Atskaņot melodiju no sākuma (R)')},t('🔁 Melodija vēlreiz')) : null,
          S.canUndo ? h('button',{onclick:()=>ctl('undo'), title:t('Atsaukt pēdējo ✓ / ✗ (U)')},t('↶ Atsaukt')) : null,
          h('button',{class:S.phase==='reveal'?'gold':'', onclick:()=>ctl('board')}, t(S.tb ? (S.phase==='reveal'?'Tālāk →':'Izlaist jautājumu') : S.phase==='reveal'?'Uz tabulu →':'Atcelt jautājumu')))
      ];
    }
    const soundWarn = S.audioOk === false ? h('div',{class:'warn',text:t('🔇 Spēles logā (uz TV) skaņa vēl nav ieslēgta. Noklikšķini vienreiz jebkur spēles logā – citādi nebūs bungu un dziesmas.')}) : null;
    mount(h('div',{class:cls}, title(), intro(), soundWarn, editing ? null : scores, fix, ...body,   // panelī punkti jau redzami
      local ? h('div',{class:'muted',style:'font-size:13px',text:t('Taustiņi: Enter = pareizi · N = nepareizi · A = atbilde · U = atsaukt · Esc = uz tabulu · Atstarpe = atvērt pogas')}) : null));
    fitTopics();
  }
  /** Gari tēmu nosaukumi šaurās kolonnās; arī pagriežot telefonu un kad ielādējies fonts */
  const fitTopics = () => fitTitles(document.querySelectorAll('.rgrid .h span'), {min: 8});
  addEventListener('resize', fitTopics);
  if (document.fonts) document.fonts.ready.then(fitTopics);
  render();
  onLangChange(render);
}
