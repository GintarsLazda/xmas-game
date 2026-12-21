/* Komandas telefons (?join=<peerId>): nosaukums → „Gatavi!” → gaida sākumu → liela poga */
import { h, mount } from './lib/dom.js';
import { lsGet, lsSet } from './lib/storage.js';
import { rand, medal, cleanName, vibrate, helpUrl } from './lib/util.js';
import { makeClient } from './net/peer.js';
import { applyTheme, brandEl, isXmas } from './lib/theme.js';
import { STORAGE, MAX_NAME, TIMING } from './config.js';

const DRAW_TITLE = 'Un komanda, kura uzsāks spēli šovakar, būūūūsss…';

export function playerMain(hostId){
  // telefons atceras savu komandu (id + nosaukums), lai pēc pārlādes pievienotos atpakaļ
  const KEY = STORAGE.team(hostId);
  const stored = lsGet(KEY, null);
  const ident = { id: (stored && stored.id) || rand(12), name: (stored && stored.name) || '' };
  const saveIdent = () => lsSet(KEY, ident);
  saveIdent();

  let S = null, online=false, status='Savienojas…';
  let myTeam = null, editing = false, joining = false, pendingName = '', joinErr = '', joinTimer = null, draft = null;
  let pressedKey = null, earlyUntil = 0, earlyQid = null, penaltyQid = null, lastAnswering = null;
  const inPenalty = () => S && S.phase==='open' && S.qid===penaltyQid && Date.now()<earlyUntil;
  let wakeLock = null;
  let screen = null, form = null, wonDraw = false, finBuzz = '';

  const client = makeClient(hostId,
    c => { online=true; if (ident.name) c.send({t:'join', id:ident.id, name:ident.name, re:true}); render(); },
    d => {
      if (!d) return;
      if (d.t==='state'){ S=d; applyTheme(S.theme); onState(); render(); }
      else if (d.t==='err'){ joining=false; clearTimeout(joinTimer); joinErr=String(d.msg||'Kļūda'); render(); }
    },
    s => { if (s){ online=false; status=s; } render(); });

  function onState(){
    const mine = (S.me!=null && S.teams[S.me]) || null;
    myTeam = mine ? S.me : null;
    if (mine){
      if (joining && mine.name.toLowerCase()===pendingName.toLowerCase()){ joining=false; editing=false; joinErr=''; draft=null; clearTimeout(joinTimer); }
      if (ident.name !== mine.name){ ident.name = mine.name; saveIdent(); }
    }
    if (S.phase!=='open') pressedKey = (S.phase==='answering' && pressedKey) ? pressedKey : null;
    // TV ignorē spiedienus 1 s pēc pogu atvēršanas, ja komanda spieda par agru – rādām to arī telefonā
    if (S.phase==='open' && earlyQid===S.qid){ earlyQid = null; penaltyQid = S.qid; earlyUntil = Date.now()+TIMING.earlyPenaltyMs; setTimeout(render, TIMING.earlyPenaltyMs+50); }
    if (S.final && myTeam!=null){
      const row = S.final.rows.find(x=>x.i===myTeam);
      const shown = S.final.rows.slice(S.final.rows.length - S.final.shown);
      const key = row && (S.final.champ || shown.includes(row)) ? (row.place===1 && S.final.champ ? 'champ' : 'place') : '';
      if (key && key !== finBuzz){ finBuzz = key; vibrate(key==='champ' ? [400,100,400,100,800] : 150); }
    } else finBuzz = '';
    if (S.draw && S.draw.winner!=null && S.draw.winner===myTeam){ if (!wonDraw){ wonDraw = true; vibrate([300,100,300,100,500]); } }
    else wonDraw = false;
    if (S.phase==='answering' && S.answering===myTeam && myTeam!=null && lastAnswering!==S.qid+'-'+S.order.length){
      lastAnswering = S.qid+'-'+S.order.length;
      vibrate([200,80,200]);
    }
  }
  async function keepAwake(){
    try{ if ('wakeLock' in navigator && (!wakeLock || wakeLock.released)) wakeLock = await navigator.wakeLock.request('screen'); }catch(e){}
  }
  document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState==='visible') keepAwake(); });

  function submit(){
    const name = cleanName(form.inp.value, MAX_NAME);
    if (!name){ joinErr='Ievadiet komandas nosaukumu'; render(); return; }
    if (joining) return;
    pendingName = name; joinErr = '';
    if (!client.send({t:'join', id:ident.id, name})){ joinErr='Nav savienojuma – mēģiniet vēlreiz'; render(); return; }
    joining = true; keepAwake();
    clearTimeout(joinTimer);
    joinTimer = setTimeout(()=>{ if (joining){ joining=false; joinErr='Neizdevās pievienoties – mēģiniet vēlreiz'; render(); } }, 6000);
    render();
  }
  function buildForm(){
    const inp = h('input',{type:'text', maxlength:MAX_NAME, placeholder:'Komandas nosaukums', autocomplete:'off', enterkeyhint:'done',
      value: draft!=null ? draft : ident.name, oninput:e=>{ draft=e.target.value; }});
    inp.addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); submit(); } });
    const btn = h('button',{class:'gold', onclick:submit}, 'Gatavi!');
    const err = h('div',{class:'err'});
    const cancel = h('button',{class:'link', onclick:()=>{ editing=false; joinErr=''; draft=null; render(); }}, 'Atcelt');
    form = {inp, btn, err, cancel};
    return h('div',{class:'ph', style:'justify-content:flex-start;gap:18px'},
      h('div',{style:'margin-top:24px'}, brandEl('40px')),
      h('div',{class:'msg',text:'Ievadiet savas komandas nosaukumu'}),
      h('div',{class:'joinform'}, inp, btn, err),
      cancel,
      h('a',{class:'helplink', href: helpUrl(), target:'_blank', rel:'noopener'}, '📖 Kā spēlēt?'));
  }
  function show(name, node){ screen = name; mount(node); }

  function press(e){
    e.preventDefault(); keepAwake();
    if (!S || myTeam==null) return;
    if (S.phase==='answering' && (S.bonus || S.answering===myTeam)) return;   // poga bloķēta – nekas nav jāspiež
    client.send({t:'buzz'});
    vibrate(40);
    if (S.phase==='reading'){ earlyUntil = Date.now()+TIMING.earlyPenaltyMs; earlyQid = S.qid; render(); setTimeout(render, TIMING.earlyPenaltyMs+50); }
    else if (S.phase==='open' && !inPenalty()){ pressedKey = S.qid; render(); }
  }

  function render(){
    if (!online || !S){
      show('spin', h('div',{class:'ph', style:'justify-content:center'},
        brandEl('40px'), h('div',{class:'spin'}), h('div',{class:'msg',text:status})));
      return;
    }
    if (myTeam==null || editing){
      // formu nepārzīmē, kamēr tajā raksta – atjauno tikai pogu un kļūdu
      if (screen!=='form'){ show('form', buildForm()); setTimeout(()=>{ try{ form.inp.focus(); }catch(e){} }, 50); }
      form.btn.disabled = joining; form.btn.textContent = joining ? 'Pievienojas…' : 'Gatavi!';
      form.inp.disabled = joining;
      form.err.textContent = joinErr;
      form.cancel.classList.toggle('hidden', !(editing && myTeam!=null));
      return;
    }
    const me=myTeam, t=S.teams[me];
    const rename = h('button',{class:'link', onclick:()=>{ editing=true; draft=t.name; render(); }},'Mainīt nosaukumu');
    if (!S.started){
      show('wait', h('div',{class:'ph', style:'justify-content:center;gap:20px'},
        h('div',{style:'font-size:64px',text:'✅'}),
        h('h1',{style:'color:'+t.color+';margin:0',text:t.name}),
        h('div',{class:'msg',text:'Jūs esat pieteikušies!'}),
        h('div',{class:'muted',style:'font-size:18px',text:'Gaidiet, kamēr vadītājs sāk spēli…'}),
        h('div',{class:'muted',style:'font-size:15px',text:'Komandas: ' + S.teams.map(x=>x.name).join(', ')}),
        rename));
      return;
    }
    if (S.final){
      const F = S.final, row = F.rows.find(x=>x.i===me);
      const shownRows = F.rows.slice(F.rows.length - F.shown);
      const mine = row && (F.champ || shownRows.includes(row));
      const champs = F.rows.filter(x=>x.place===1);
      show('final', h('div',{class:'ph', style:'justify-content:center;gap:22px'},
        h('div',{class:'msg',style:'color:var(--accent)',text: F.champ ? '🎉 Šī vakara čempioni!' : 'Un šī vakara uzvarētāji ir…'}),
        F.champ ? h('div',{class:'drawwin'}, h('div',{class:'party',text:'🏆'}),
            champs.map(x=> h('div',{class:'wname', style:'--c:'+S.teams[x.i].color, text:S.teams[x.i].name}))) : null,
        mine ? (row.place===1 && F.champ
                 ? h('div',{class:'msg',text:'Jūs esat čempioni! 🥳 ' + row.score + ' punkti'})
                 : h('div',{class:'msg',text: medal(row.place) + (row.place>3 ? '' : ' ' + row.place + '.') + ' vieta – ' + row.score + ' punkti'}))
             : (F.drum ? h('div',{class:'drum',text:'🥁'}) : null)));
      return;
    }
    if (S.draw){
      const w = S.draw.winner!=null ? S.teams[S.draw.winner] : null;
      show('draw', h('div',{class:'ph', style:'justify-content:center;gap:24px'},
        h('div',{class:'msg',style:'color:var(--accent)',text:DRAW_TITLE}),
        w ? h('div',{class:'drawwin', style:'--c:'+w.color},
              h('div',{class:'party',text: S.draw.winner===me ? '🥳' : isXmas() ? '🎅' : '🎉'}), h('div',{class:'wname',text:w.name}),
              S.draw.winner===me ? h('div',{class:'msg',text:'Jūs izvēlaties pirmo jautājumu un atbildat uz to pirmie!'}) : null)
          : h('div',{class:'count',text:String(S.draw.n)})));
      return;
    }
    // izšķirošais jautājums: spēlē tikai neizšķirtās komandas
    if (S.tb){
      const inTb = S.tb.teams.includes(me), names = S.tb.teams.map(i=>S.teams[i].name).join(', ');
      if (S.tb.hug){
        show('tb', h('div',{class:'ph', style:'justify-content:center;gap:22px'},
          h('div',{style:'font-size:80px',text:'🤗'}),
          h('div',{class:'msg',text:'Jūs apnikāt neatbildēt uz jautājumiem, tāpēc apķeriet viens otru – paliek neizšķirts!'})));
        return;
      }
      if (S.tb.intro || !inTb){
        show('tb', h('div',{class:'ph', style:'justify-content:center;gap:22px'},
          h('div',{class:'msg',style:'color:var(--accent)',text:'⚔️ Neizšķirts! Izšķirošais jautājums ' + S.tb.n + '/' + S.tb.of}),
          h('div',{class:'buzz locked', style:'--c:'+t.color}, inTb ? '⚔️' : '🔒'),
          h('div',{class:'msg',text: inTb ? 'Gatavojieties! Kura komanda pirmā atbildēs pareizi – čempione.' : 'Spēlē tikai: ' + names})));
        return;
      }
    }
    const blocked = S.blocked.includes(me);
    let cls='', label='', msg='';
    if (S.phase==='board'){ cls=''; label= S.over ? '🏁' : '⏳'; msg = S.over ? 'Visi jautājumi izspēlēti' : S.chooser===me ? (S.firstAnswer===me ? '🎯 Izvēlieties pirmo jautājumu – jūs atbildēsiet pirmie!' : '🎯 Jūs izvēlaties jautājumu!') : 'Gaidiet jautājumu'; }
    else if (S.phase==='reading'){
      if (Date.now()<earlyUntil){ cls='early'; label='PAR AGRU!'; msg='Pagaidiet, kamēr pogas atveras'; }
      else { cls='wait'; label='GATAVI…'; msg='Lasiet jautājumu'; }
    }
    else if (S.phase==='open'){
      if (blocked){ cls=''; label='✕'; msg='Jūs jau atbildējāt'; }
      else if (inPenalty()){ cls='early'; label='SODS 1 s'; msg='Spiedāt par agru – pagaidiet mirkli'; }
      else if (pressedKey===S.qid){ cls='wait'; label='✓'; msg='Nospiests!'; }
      else { cls='go'; label='SPIED!'; msg='Spiediet, ja zināt atbildi!'; }
    }
    else if (S.phase==='answering'){
      if (S.answering===me){
        cls='win locked';
        if (S.bonus){ label='🎤'; msg='🎉 Izlozes balva – nekas nav jāspiež, sakiet atbildi!'; }
        else { label='JŪS!'; msg='Jūs atbildat pirmie! Sakiet atbildi'; }
      }
      else {
        const pos = S.order.findIndex(o=>o.team===me);
        cls = S.bonus ? 'locked' : ''; label = S.bonus ? '🔒' : pos>0 ? (pos+1)+'.' : '…';
        msg = 'Atbild: ' + S.teams[S.answering].name + (S.bonus ? ' (izlozes balva)' : '');
      }
    }
    else if (S.phase==='reveal'){ cls=''; label='⏳'; msg='Atbilde ir uz ekrāna'; }

    const btn = h('div',{class:'buzz '+cls, style:'--c:'+t.color, onpointerdown:press, oncontextmenu:e=>e.preventDefault()}, label);
    show('buzz', h('div',{class:'ph'},
      h('div',{class:'hdr'}, h('span',{style:'color:'+t.color,text:t.name}), h('span',{class:'sc',text:String(t.score)})),
      h('div',{class:'msg',text:msg}),
      btn,
      rename));
  }
  render();
}

