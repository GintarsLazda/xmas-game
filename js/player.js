/* Komandas telefons (?join=<peerId>): nosaukums → „Gatavi!” → gaida sākumu → liela poga */
import { h, mount, countdownEl, stampClock } from './lib/dom.js';
import { lsGet, lsSet } from './lib/storage.js';
import { rand, medal, cleanName, vibrate, helpUrl, buzzTime, teamLabel } from './lib/util.js';
import { awardText } from './lib/awards.js';
import { makeClient } from './net/peer.js';
import { applyTheme, brandEl, isXmas } from './lib/theme.js';
import { STORAGE, MAX_NAME, TIMING, TEAM_EMOJI } from './config.js';
import { t, tk, onLangChange, langSwitch } from './lib/i18n.js';

const DRAW_TITLE = tk('Un komanda, kura uzsāks spēli šovakar, būūūūsss…');

export function playerMain(hostId){
  // telefons atceras savu komandu (id + nosaukums), lai pēc pārlādes pievienotos atpakaļ
  const KEY = STORAGE.team(hostId);
  const stored = lsGet(KEY, null);
  const ident = { id: (stored && stored.id) || rand(12), name: (stored && stored.name) || '', emoji: (stored && stored.emoji) || '' };
  const saveIdent = () => lsSet(KEY, ident);
  saveIdent();

  let S = null, online=false, status=tk('Savienojas…');
  let offSince = Date.now(), hintTimer = null;   // kopš kura brīža nav savienojuma (📶 padomam)
  let myTeam = null, editing = false, joining = false, pendingName = '', joinErr = '', joinTimer = null, draft = null;
  let pick = null, pendingEmoji = null;   // formā izvēlētā emocijzīme; tā, ko nosūtīja TV
  let rejoinUntil = 0;   // pēc pārlādes / atkārtota savienojuma brīdi gaida, kamēr TV atpazīst komandu (formu nerāda)
  let pressedKey = null, earlyUntil = 0, earlyQid = null, penaltyQid = null, lastAnswering = null;
  const inPenalty = () => S && S.phase==='open' && S.qid===penaltyQid && Date.now()<earlyUntil;
  let wakeLock = null;
  let screen = null, form = null, wonDraw = false, finBuzz = '';

  const client = makeClient(hostId,
    c => { online=true; offSince=null; if (ident.name){ rejoinUntil = Date.now() + 3000; setTimeout(render, 3100); c.send({t:'join', id:ident.id, name:ident.name, emoji:ident.emoji, re:true}); } render(); },
    d => {
      if (!d) return;
      if (d.t==='state'){ S=d; stampClock(S); applyTheme(S.theme); onState(); render(); }
      else if (d.t==='err'){ joining=false; clearTimeout(joinTimer); joinErr=t(String(d.msg||'Kļūda'), d.vars); render(); }
    },
    s => { if (s){ online=false; status=s; if (offSince==null) offSince=Date.now(); } render(); });

  function onState(){
    const mine = (S.me!=null && S.teams[S.me]) || null;
    myTeam = mine ? S.me : null;
    if (mine) rejoinUntil = 0;
    if (mine){
      if (joining && mine.name.toLowerCase()===pendingName.toLowerCase() && (!pendingEmoji || mine.emoji===pendingEmoji)){ joining=false; editing=false; joinErr=''; draft=null; pick=null; clearTimeout(joinTimer); }
      if (ident.name !== mine.name || ident.emoji !== (mine.emoji || '')){ ident.name = mine.name; ident.emoji = mine.emoji || ''; saveIdent(); }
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
    if (!name){ joinErr=t('Ievadiet komandas nosaukumu'); render(); return; }
    if (joining) return;
    pendingName = name; pendingEmoji = pick; joinErr = '';
    if (!client.send({t:'join', id:ident.id, name, emoji:pick})){ joinErr=t('Nav savienojuma – mēģiniet vēlreiz'); render(); return; }
    joining = true; keepAwake();
    clearTimeout(joinTimer);
    joinTimer = setTimeout(()=>{ if (joining){ joining=false; joinErr=t('Neizdevās pievienoties – mēģiniet vēlreiz'); render(); } }, 6000);
    render();
  }
  function buildForm(){
    const inp = h('input',{type:'text', maxlength:MAX_NAME, placeholder:t('Komandas nosaukums'), autocomplete:'off', enterkeyhint:'done',
      value: draft!=null ? draft : ident.name, oninput:e=>{ draft=e.target.value; }});
    inp.addEventListener('keydown', e=>{ if (e.key==='Enter'){ e.preventDefault(); submit(); } });
    const btn = h('button',{class:'gold', onclick:submit}, t('Gatavi!'));
    const err = h('div',{class:'err'});
    const cancel = h('button',{class:'link', onclick:()=>{ editing=false; joinErr=''; draft=null; pick=null; render(); }}, t('Atcelt'));
    const mine = myTeam!=null ? S.teams[myTeam] : null;
    if (!pick) pick = (mine && mine.emoji) || (!takenEmoji().has(ident.emoji) && ident.emoji) || randomFreeEmoji();
    const emo = TEAM_EMOJI.map(e => h('button',{type:'button', class:'emo', 'aria-label':e, onclick:()=>{ pick=e; render(); }}, e));
    form = {inp, btn, err, cancel, emo};
    return h('div',{class:'ph joinph', style:'justify-content:flex-start;gap:18px'},
      h('div',{style:'margin-top:24px'}, brandEl('40px')),
      h('div',{class:'msg',text:t('Ievadiet savas komandas nosaukumu')}),
      h('div',{class:'joinform'}, inp,
        h('div',{class:'muted',text:t('Jūsu emocijzīme:')}), h('div',{class:'emogrid'}, emo),
        btn, err),
      cancel,
      h('a',{class:'helplink', href: helpUrl(S && S.theme), target:'_blank', rel:'opener'}, t('📖 Kā spēlēt?')),
      langSwitch());
  }
  function show(name, node){ screen = name; mount(node); }
  /** Emocijzīmes, kas jau ir citām komandām (savu drīkst paturēt) */
  function takenEmoji(){ return new Set(((S && S.teams) || []).filter((x, i) => i!==myTeam).map(x => x.emoji).filter(Boolean)); }
  function randomFreeEmoji(){ const taken = takenEmoji(), free = TEAM_EMOJI.filter(e => !taken.has(e)); return free[Math.floor(Math.random() * free.length)] || TEAM_EMOJI[0]; }
  /** Rezultātos: šīs komandas apbalvojumi (tie, kas uz TV jau parādīti) */
  function myAwards(F){
    const mine = (F.awards || []).filter(a=>a.teams.includes(myTeam)).map(awardText);
    if (!mine.length) return null;
    return h('div',{class:'myawards'}, h('div',{class:'muted',text:t('🎖 Jūsu apbalvojumi:')}),
      mine.map(x=> h('div',{class:'msg'}, x.icon + ' ' + x.title, h('div',{class:'muted',style:'font-size:15px',text:x.detail}))));
  }

  function press(e){
    e.preventDefault(); keepAwake();
    if (!S || myTeam==null) return;
    if (S.phase==='answering' && (S.bonus || S.answering===myTeam)) return;   // poga bloķēta – nekas nav jāspiež
    if (!client.send({t:'buzz'})){ online = false; render(); return; }   // nav savienojuma – „Nospiests!” nerāda; savienojas no jauna
    vibrate(40);
    if (S.phase==='reading'){ earlyUntil = Date.now()+TIMING.earlyPenaltyMs; earlyQid = S.qid; render(); setTimeout(render, TIMING.earlyPenaltyMs+50); }
    else if (S.phase==='open' && !inPenalty()){ pressedKey = S.qid; render(); }
  }

  function testPress(e){ e.preventDefault(); keepAwake(); if (!client.send({t:'buzz'})){ online = false; render(); return; } vibrate(40); }

  /** 📶 padoms: ilgi nevar savienoties, lai gan spēles dators ir atrasts (tad parasti traucē tīkls – mobilie dati / cits Wi-Fi) */
  function wifiHint(){
    if (offSince==null || status===tk('Gaida spēles datoru…')) return false;
    const left = offSince + TIMING.wifiHintMs - Date.now();
    clearTimeout(hintTimer);
    if (left > 0){ hintTimer = setTimeout(render, left + 50); return false; }
    return true;
  }
  function render(){
    if (!online || !S){
      const hint = !online && wifiHint();
      show('spin', h('div',{class:'ph', style:'justify-content:center'},
        brandEl('40px'), h('div',{class:'spin'}), h('div',{class:'msg',text:t(status)}),
        hint ? h('div',{class:'wifitip', text:t('📶 Nevar savienoties? Pārlādē lapu. Ja nelīdz – pieslēdz telefonu tam pašam Wi-Fi, kur dators.')}) : null,
        langSwitch()));
      return;
    }
    if (myTeam==null && !editing && Date.now() < rejoinUntil){
      show('spin', h('div',{class:'ph', style:'justify-content:center'}, brandEl('40px'), h('div',{class:'spin'}), h('div',{class:'msg',text:t('Savienojas…')})));
      return;
    }
    if (myTeam==null || editing){
      // formu nepārzīmē, kamēr tajā raksta – atjauno tikai pogu un kļūdu
      if (screen!=='form'){ show('form', buildForm()); setTimeout(()=>{ try{ form.inp.focus(); }catch(e){} }, 50); }
      form.btn.disabled = joining; form.btn.textContent = joining ? t('Pievienojas…') : t('Gatavi!');
      form.inp.disabled = joining;
      form.err.textContent = joinErr;
      form.cancel.classList.toggle('hidden', !(editing && myTeam!=null));
      const taken = takenEmoji();
      if (taken.has(pick)) pick = randomFreeEmoji();   // kāda cita komanda to tikko paņēma
      form.emo.forEach(b => { const e = b.textContent; b.disabled = joining || taken.has(e); b.classList.toggle('sel', e===pick); b.setAttribute('aria-pressed', e===pick ? 'true' : 'false'); });
      return;
    }
    const me=myTeam, tm=S.teams[me];
    const rename = h('button',{class:'link', onclick:()=>{ editing=true; joinErr=''; draft=tm.name; pick=tm.emoji || null; render(); }},t('Mainīt nosaukumu vai emocijzīmi'));
    if (!S.started && S.test){
      // pogu pārbaude pirms spēles: nospiediet – TV parādās 🔔
      const ok = S.test.includes(me);
      show('test', h('div',{class:'ph'},
        h('div',{class:'hdr'}, h('span',{style:'color:'+tm.color,text:teamLabel(tm)})),
        h('div',{class:'msg',text: ok ? t('Poga strādā! 👍 Gaidiet spēles sākumu…') : t('Pogu pārbaude – nospiediet pogu!')}),
        h('div',{class:'buzz '+(ok ? 'wait' : 'go'), style:'--c:'+tm.color, onpointerdown:testPress, oncontextmenu:e=>e.preventDefault()}, ok ? '✓' : t('SPIED!'))));
      return;
    }
    if (!S.started){
      show('wait', h('div',{class:'ph', style:'justify-content:center;gap:20px'},
        h('div',{style:'font-size:64px',text:'✅'}),
        h('h1',{style:'color:'+tm.color+';margin:0',text:teamLabel(tm)}),
        h('div',{class:'msg',text:t('Jūs esat pieteikušies!')}),
        h('div',{class:'muted',style:'font-size:18px',text:t('Gaidiet, kamēr vadītājs sāk spēli…')}),
        h('div',{class:'muted',style:'font-size:15px',text:t('Komandas: {list}', {list: S.teams.map(teamLabel).join(', ')})}),
        rename, langSwitch()));
      return;
    }
    if (S.final){
      const F = S.final, row = F.rows.find(x=>x.i===me);
      const shownRows = F.rows.slice(F.rows.length - F.shown);
      const mine = row && (F.champ || shownRows.includes(row));
      const champs = F.rows.filter(x=>x.place===1);
      show('final', h('div',{class:'ph', style:'justify-content:center;gap:22px'},
        h('div',{class:'msg',style:'color:var(--accent)',text: F.champ ? t('🎉 Šī vakara čempioni!') : t('Un šī vakara uzvarētāji ir…')}),
        F.champ ? h('div',{class:'drawwin'}, h('div',{class:'party',text:'🏆'}),
            champs.map(x=> h('div',{class:'wname', style:'--c:'+S.teams[x.i].color, text:teamLabel(S.teams[x.i])}))) : null,
        mine ? (row.place===1 && F.champ
                 ? h('div',{class:'msg',text:t('Jūs esat čempioni! 🥳 {n} punkti', {n: row.score})})
                 : h('div',{class:'msg',text: (row.place<=3 ? medal(row.place) + ' ' : '') + t('{p}. vieta – {n} punkti', {p: row.place, n: row.score})}))
             : (F.drum ? h('div',{class:'drum',text:'🥁'}) : null),
        myAwards(F)));
      return;
    }
    // starpekrāns pirms nākamā raunda
    if (S.rb){
      const s = S.teams[S.rb.starter];
      show('rb', h('div',{class:'ph', style:'justify-content:center;gap:22px'},
        h('div',{class:'msg',style:'color:var(--accent);font-size:34px',text:t('🎬 {n}. RAUNDS!', {n: S.rb.n})}),
        S.rb.x > 1 ? h('div',{class:'msg',text:t('Punkti tagad ×{x}', {x: S.rb.x})}) : null,
        h('div',{class:'msg',text: S.rb.starter===me ? t('🎯 Jūs sākat – izvēlieties pirmo jautājumu!') : s ? t('Sāk: {name} – vismazāk punktu 🎯', {name: teamLabel(s)}) : ''})));
      return;
    }
    if (S.draw){
      const w = S.draw.winner!=null ? S.teams[S.draw.winner] : null;
      show('draw', h('div',{class:'ph', style:'justify-content:center;gap:24px'},
        h('div',{class:'msg',style:'color:var(--accent)',text:t(DRAW_TITLE)}),
        w ? h('div',{class:'drawwin', style:'--c:'+w.color},
              h('div',{class:'party',text: S.draw.winner===me ? '🥳' : isXmas() ? '🎅' : '🎉'}), h('div',{class:'wname',text:teamLabel(w)}),
              S.draw.winner===me ? h('div',{class:'msg',text:t('Jūs izvēlaties pirmo jautājumu un atbildat uz to pirmie!')}) : null)
          : h('div',{class:'count',text:String(S.draw.n)})));
      return;
    }
    // izšķirošais jautājums: spēlē tikai neizšķirtās komandas
    if (S.tb){
      const inTb = S.tb.teams.includes(me), names = S.tb.teams.map(i=>teamLabel(S.teams[i])).join(', ');
      if (S.tb.hug){
        show('tb', h('div',{class:'ph', style:'justify-content:center;gap:22px'},
          h('div',{style:'font-size:80px',text:'🤗'}),
          h('div',{class:'msg',text:t('Jūs apnikāt neatbildēt uz jautājumiem, tāpēc apķeriet viens otru – paliek neizšķirts!')})));
        return;
      }
      if (S.tb.intro || !inTb){
        show('tb', h('div',{class:'ph', style:'justify-content:center;gap:22px'},
          h('div',{class:'msg',style:'color:var(--accent)',text:t('⚔️ Neizšķirts! Izšķirošais jautājums {n}/{of}', {n: S.tb.n, of: S.tb.of})}),
          h('div',{class:'buzz locked', style:'--c:'+tm.color}, inTb ? '⚔️' : '🔒'),
          h('div',{class:'msg',text: inTb ? t('Gatavojieties! Kura komanda pirmā atbildēs pareizi – čempione.') : t('Spēlē tikai: {list}', {list: names})})));
        return;
      }
    }
    const blocked = S.blocked.includes(me);
    let cls='', label='', msg='';
    if (S.phase==='board'){ cls=''; label= S.over ? '🏁' : '⏳'; msg = S.over ? t('Visi jautājumi izspēlēti') : S.chooser===me ? (S.firstAnswer===me ? t('🎯 Izvēlieties pirmo jautājumu – jūs atbildēsiet pirmie!') : t('🎯 Jūs izvēlaties jautājumu!')) : t('Gaidiet jautājumu'); }
    else if (S.phase==='reading'){
      if (Date.now()<earlyUntil){ cls='early'; label=t('PAR AGRU!'); msg=t('Pagaidiet, kamēr pogas atveras'); }
      else { cls='wait'; label=t('GATAVI…'); msg=t('Lasiet jautājumu'); }
    }
    else if (S.phase==='open'){
      if (blocked){ cls=''; label='✕'; msg=t('Jūs jau atbildējāt'); }
      else if (inPenalty()){ cls='early'; label=t('SODS 1 s'); msg=t('Spiedāt par agru – pagaidiet mirkli'); }
      else if (pressedKey===S.qid){ cls='wait'; label='✓'; msg=t('Nospiests!'); }
      else { cls='go'; label=t('SPIED!'); msg=t('Spiediet, ja zināt atbildi!'); }
    }
    else if (S.phase==='answering'){
      if (S.answering===me){
        cls='win locked';
        if (S.bonus){ label='🎤'; msg=t('🎉 Izlozes balva – nekas nav jāspiež, sakiet atbildi!'); }
        else { label=t('JŪS!'); msg=t('Jūs atbildat pirmie! Sakiet atbildi'); }
      }
      else {
        const pos = S.order.findIndex(o=>o.team===me);
        cls = S.bonus ? 'locked' : ''; label = S.bonus ? '🔒' : pos>0 ? (pos+1)+'.' : '…';
        msg = t(S.bonus ? 'Atbild: {name} (izlozes balva)' : 'Atbild: {name}', {name: teamLabel(S.teams[S.answering])});
        if (pos > 0) msg += ' · ' + t('jūs: {gap}', {gap: buzzTime(S.order, pos)});
      }
    }
    else if (S.phase==='reveal'){ cls=''; label='⏳'; msg=t('Atbilde ir uz ekrāna'); }

    const btn = h('div',{class:'buzz '+cls, style:'--c:'+tm.color, onpointerdown:press, oncontextmenu:e=>e.preventDefault()}, label);
    const clock = S.phase==='answering' && S.answering===me && S.clock ? countdownEl(S.clock.end - Date.now(), S.clock.total, t('⏰ Laiks!')) : null;
    show('buzz', h('div',{class:'ph'},
      h('div',{class:'hdr'}, h('span',{style:'color:'+tm.color,text:teamLabel(tm)}), h('span',{class:'sc',text:String(tm.score)})),
      h('div',{class:'msg',text:msg}),
      clock,
      btn,
      rename));
  }
  render();
  onLangChange(() => { screen = null; render(); });
}

