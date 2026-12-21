/* Vadītāja pults: telefonā (?join=<peerId>&k=<key>, caur PeerJS) vai vadītāja logs šajā datorā (?presenter=1, caur BroadcastChannel).
   Redz jautājumu ar pareizo atbildi, punktus un var vadīt spēli. */
import { h, mount, isTyping } from './lib/dom.js';
import { baseUrl, withTestServer, medal } from './lib/util.js';
import { makeClient } from './net/peer.js';
import { applyTheme } from './lib/theme.js';
import { PRESENTER_CHANNEL, TIMING } from './config.js';

export function remoteMain(hostId, key, local){
  let S=null, online=false, status='Savienojas…', client;
  if (local){
    // vadītāja logs tajā pašā datorā: bez interneta, caur BroadcastChannel
    status = 'Gaida spēles logu… (atver spēli citā logā vai cilnē)';
    if (!('BroadcastChannel' in window)){ status = 'Šis pārlūks neatbalsta vadītāja logu.'; client = {send(){return false;}}; }
    else {
      const bc = new BroadcastChannel(PRESENTER_CHANNEL);
      bc.onmessage = e => { const d = e.data; if (d && d.t==='host'){ online=true; S=d; applyTheme(S.theme); render(); } };
      const hello = () => bc.postMessage({t:'hello'});
      hello(); setInterval(()=>{ if (S) bc.postMessage({t:'ping'}); else hello(); }, TIMING.presenterPingMs);
      window.addEventListener('pagehide', ()=>{ try{ bc.postMessage({t:'bye'}); }catch(e){} });
      client = { send(d){ bc.postMessage(d); return true; } };
      document.title = 'Vadītāja logs – Kurš zina?';
      document.addEventListener('keydown', e=>{
        if (!S || isTyping(e)) return;
        const k = e.key.toLowerCase();
        if (k==='enter' || k==='p') ctl('ok');
        else if (k==='n' || k==='backspace') ctl('bad');
        else if (k==='a') ctl('reveal');
        else if (k==='escape') ctl('board');
        else if (k===' '){ e.preventDefault(); ctl('unlock'); }
      });
    }
  } else client = makeClient(hostId,
    c => { online=true; c.send({t:'remote', k:key}); render(); },
    d => { if (d && d.t==='host'){ S=d; applyTheme(S.theme); render(); } },
    s => { if (s){ online=false; status=s; } render(); });
  const title = local ? '🖥 Vadītāja logs' : '🎛 Vadītāja pults';
  // telefona pultij: skaidri pasaka, ka tā ir tikai vadītājam, un piedāvā ceļu komandām, kas noskenējušas nepareizo kodu
  const intro = () => local ? null : h('div',{class:'muted',style:'font-size:14px;display:flex;flex-direction:column;gap:4px;align-items:flex-start'},
    h('span',{text:'Tikai spēles vadītājam – šeit redzamas pareizās atbildes.'}),
    h('button',{class:'link',style:'padding:0', onclick:()=>{ location.href = withTestServer(baseUrl() + '?join=' + encodeURIComponent(hostId)); }},
      'Esat komanda? Pievienojieties šeit →'));
  const cls = local ? 'rm pc' : 'rm';
  const ctl = (a, extra) => client.send(Object.assign({t:'ctl', a}, extra||{}));

  function render(){
    if (!online || !S){
      mount(h('div',{class:cls}, h('h2',{text:title}), intro(), h('div',{class:'spin'}), h('div',{class:'muted',text: online?'Gaida atļauju…':status})));
      return;
    }
    const T=S.teams;
    const scores = h('div',{class:'row'}, T.map((t,i)=> h('span',{style:`padding:4px 10px;border-radius:8px;background:var(--bg2);border-left:5px solid ${t.color}`},
      (t.online?'':'⚠ ') + t.name + ': ', h('b',{text:String(t.score)}))));
    let body;
    if (S.final){
      const F = S.final, shownRows = F.rows.slice(F.rows.length - F.shown);
      const champs = F.rows.filter(x=>x.place===1);
      body = [
        h('div',{class:'q',text: F.champ ? '🏆 Čempioni: ' + champs.map(x=>T[x.i].name).join(', ') : (F.drum ? '🥁 Rezultāti…' : 'Rezultāti…')}),
        shownRows.map(x=> h('div',{class:'muted',style:'font-size:18px',text: medal(x.place) + ' ' + T[x.i].name + ' – ' + x.score})),
        h('div',{class:'big'},
          h('button',{class:'gold', onclick:()=>ctl('board')},'Uz tabulu →'),
          S.hasSong && F.champ ? h('button',{onclick:()=>ctl('music')}, S.songOn ? '⏸ Mūzika' : '▶ Mūzika') : null)];
    } else if (S.draw){
      const w = S.draw.winner!=null ? T[S.draw.winner] : null;
      body = [h('div',{class:'q',text: w ? '🎉 Pirmo jautājumu izvēlas un pirmie atbild: ' + w.name : 'Izloze… ' + S.draw.n}),
        w ? h('div',{class:'big'}, h('button',{class:'gold', onclick:()=>ctl('board')},'Uz tabulu →')) : null];
    } else if (S.tb && S.tb.hug){
      body = [h('div',{class:'q',text:'🤗 Paliek neizšķirts: ' + S.tb.teams.map(i=>T[i].name).join(', ')}),
        h('div',{class:'big'}, h('button',{class:'gold', onclick:()=>ctl('board')},'Uz rezultātiem →'))];
    } else if (S.tb && S.tb.intro){
      body = [h('div',{class:'q',text:'⚔️ Neizšķirts: ' + S.tb.teams.map(i=>T[i].name).join(', ')}),
        h('div',{class:'muted',text:'Izšķirošais jautājums ' + S.tb.n + '/' + S.tb.of + ' – sāksies pats pēc dažām sekundēm.'}),
        h('div',{class:'big'}, h('button',{class:'gold', onclick:()=>ctl('board')},'Sākt jautājumu →'))];
    } else if (S.phase==='board'){
      const cols=S.cats.length, rows=Math.max(...S.cats.map(c=>c.vals.length));
      const grid=h('div',{class:'rgrid', style:`grid-template-columns:repeat(${cols},1fr)`});
      S.cats.forEach(c=>grid.append(h('div',{class:'h',text:c.name})));
      for (let r=0;r<rows;r++) S.cats.forEach((c,ci)=>{
        const v=c.vals[r];
        grid.append(v ? h('button',{disabled:v.used, onclick:()=>ctl('open',{c:ci,r})}, v.used?'·':String(v.v)) : h('div'));
      });
      body=[h('div',{class:'q',text: S.over ? '🏁 Visi jautājumi izspēlēti' : T[S.chooser] ? 'Izvēlas: '+T[S.chooser].name : 'Komandas vēl nav pieteikušās'}), grid,
        T.length ? h('button',{class: S.over ? 'gold' : '', onclick:()=>{ if (confirm('Beigt spēli un rādīt rezultātus?')) ctl('final'); }},'🏆 Rādīt rezultātus') : null];
    } else {
      let st='';
      if (S.phase==='reading') st='Pogas vēl bloķētas…';
      else if (S.phase==='open') st='Pogas atvērtas – gaida spiedienu';
      else if (S.phase==='answering') st='Atbild: '+T[S.answering].name + (S.bonus ? ' (izlozes balva)' : '');
      else st='Atbilde parādīta';
      body=[
        h('div',{class:'muted',text:`${S.cat} · ${S.val}`}),
        h('div',{class:'q',text:S.q}),
        h('div',{class:'a',text:'✓ '+S.a}),
        h('div',{class:'q', style:S.phase==='answering'?'color:'+T[S.answering].color:'', text:st}),
        S.order.length ? h('div',{class:'muted',text:S.order.map((o,n)=>`${n+1}. ${T[o.team].name}`).join('  ·  ')}) : null,
        h('div',{class:'big'},
          h('button',{class:'ok', disabled:S.phase!=='answering', onclick:()=>ctl('ok')},'✓ Pareizi'),
          h('button',{class:'bad', disabled:S.phase!=='answering', onclick:()=>ctl('bad')},'✗ Nepareizi')),
        h('div',{class:'row'},
          S.phase==='reading' ? h('button',{onclick:()=>ctl('unlock')},'Atvērt pogas') : null,
          S.phase!=='reveal' ? h('button',{onclick:()=>ctl('reveal')},'Rādīt atbildi') : null,
          h('button',{class:S.phase==='reveal'?'gold':'', onclick:()=>ctl('board')}, S.tb ? (S.phase==='reveal'?'Tālāk →':'Izlaist jautājumu') : S.phase==='reveal'?'Uz tabulu →':'Atcelt jautājumu'))
      ];
    }
    const soundWarn = S.audioOk === false ? h('div',{class:'warn',text:'🔇 Spēles logā (uz TV) skaņa vēl nav ieslēgta. Noklikšķini vienreiz jebkur spēles logā – citādi nebūs bungu un dziesmas.'}) : null;
    mount(h('div',{class:cls}, h('h2',{text:title}), intro(), soundWarn, scores, ...body,
      local ? h('div',{class:'muted',style:'font-size:13px',text:'Taustiņi: Enter = pareizi · N = nepareizi · A = atbilde · Esc = uz tabulu · Atstarpe = atvērt pogas'}) : null));
  }
  render();
}
