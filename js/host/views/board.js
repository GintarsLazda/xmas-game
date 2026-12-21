/* TV spēles ekrāns: augšējā josla, jautājumu tabula, punkti un virs tā – jautājums / QR / izloze / rezultāti */
import { h, mount } from '../../lib/dom.js';
import { brandEl } from '../../lib/theme.js';
import { H, st, qKey, curQ, isOnline, allUsed } from '../state.js';
import { audioReady } from '../audio.js';
import { netStatus, presenterOn } from '../network.js';
import { openQ, openBuzzers, correct, wrong, reveal, toBoard } from '../game.js';
import { startFinale } from '../finale.js';
import { openPresenter, openJoin, showSetup } from '../render.js';
import { joinEl } from './join.js';
import { drawEl, finaleEl, tiebreakEl } from './show.js';
import { tiebreakQuestions } from '../tiebreak.js';

export function renderGame(){
  const G = st.G;
  const overlay = st.showJoin ? joinEl() : st.draw ? drawEl() : st.fin ? finaleEl() : st.tb && (st.tb.intro || st.tb.hug) ? tiebreakEl() : null;
  mount(
    h('div', {class:'tv'}, topBar(), boardEl(), scoresEl()),
    G.phase !== 'board' ? questionEl() : null,
    overlay);
}

/** Savienojuma statuss (arī iestatījumos) */
export function statusEl(){
  const net = netStatus();
  const text = !net.ok ? net.msg
    : H.teams.length ? `Komandas tiešsaistē: ${H.teams.filter(isOnline).length}/${H.teams.length}` : 'Gaida komandas…';
  return h('span', {class:'muted'}, h('span', {class:'dot ' + (net.ok ? 'on' : 'off')}), text);
}

function topBar(){
  return h('div', {class:'topbar'},
    brandEl(), h('div', {class:'grow'}), statusEl(),
    audioReady() ? null : h('span', {class:'warn', style:'padding:6px 12px;cursor:pointer', text:'🔇 Noklikšķini, lai ieslēgtu skaņu'}),
    h('button', {onclick: openPresenter, title:'Atver logu ar atbildēm šī datora ekrānam'}, '🖥 Vadītāja logs'),
    h('button', {onclick: () => { if (confirm('Beigt spēli un rādīt rezultātus?')) startFinale(); }}, '🏆 Rezultāti'),
    h('button', {onclick: openJoin}, '📱 Pievienoties'),
    h('button', {onclick: showSetup}, '⚙ Iestatījumi'));
}

function boardEl(){
  const cols = H.cats.length, rows = Math.max(...H.cats.map(c => c.qs.length));
  const board = h('div', {class:'board', style:`grid-template-columns:repeat(${cols},1fr);grid-template-rows:auto repeat(${rows},1fr)`});
  H.cats.forEach(c => board.append(h('div', {class:'cat', text:c.name})));
  for (let r = 0; r < rows; r++) H.cats.forEach((c, ci) => {
    const q = c.qs[r];
    if (!q){ board.append(h('div')); return; }
    const used = !!H.used[qKey(ci, r)];
    board.append(h('div', {class:'cell' + (used ? ' used' : ''), text:String(q[0]), onclick: used ? null : () => openQ(ci, r)}));
  });
  return board;
}

function scoresEl(){
  const picking = i => i === H.chooser && st.G.phase === 'board' && !allUsed();
  return h('div', {class:'scores'}, H.teams.map((t, i) =>
    h('div', {class:'team' + (picking(i) ? ' chooser' : ''), style:'--c:' + t.color},
      picking(i) ? h('div', {class:'badge', text:'Izvēlas'}) : null,
      h('div', {class:'n'}, h('span', {class:'dot ' + (isOnline(t) ? 'on' : 'off'), title: isOnline(t) ? 'Telefons pievienots' : 'Nav pievienots'}), t.name),
      h('div', {class:'s', text:String(H.scores[i] || 0)}))));
}

function questionEl(){
  const G = st.G, q = curQ(), T = H.teams;
  let status;
  if (G.phase === 'reading'){
    status = [h('div', {class:'qstatus muted', text:'Gatavojieties…'}),
      h('div', {class:'bar'}, h('i', {style:`animation-duration:${Math.max(.05, H.delay)}s`}))];
  } else if (G.phase === 'open'){
    status = [h('div', {class:'qstatus go', text: G.blocked.size ? 'Pārējās komandas – SPIEDIET!' : 'SPIEDIET!'})];
  } else if (G.phase === 'answering'){
    const a = T[G.answering];
    status = [h('div', {class:'qstatus', style:'color:' + a.color, text:'Atbild: ' + a.name}),
      G.bonus ? h('div', {class:'qstatus muted', style:'font-size:.55em', text:'🎉 Izlozes balva: pirmais jautājums – pirmie atbild jūs'}) : null];
  } else {
    status = [
      G.result && G.result.ok ? h('div', {class:'qstatus', style:'color:var(--ok)',
        text: G.tb != null ? `🏆 ${T[G.result.team].name} uzvar!` : `✓ ${T[G.result.team].name} +${q[0]}`}) : null,
      h('div', {class:'qanswer', text:'Atbilde: ' + q[2]})];
  }
  const order = h('div', {class:'order'},
    [...G.blocked].filter(i => !G.order.some(o => o.team === i)).map(i => h('span', {class:'x', style:'--c:' + T[i].color, text:T[i].name})),
    G.order.map((o, n) => h('span', {class: n === 0 && G.phase === 'answering' ? 'first' : '', style:'--c:' + T[o.team].color,
      text:`${n + 1}. ${T[o.team].name} (${(o.ms / 1000).toFixed(2)} s)`})));
  // ja vadītāja logs atvērts, vadības pogas skatītājiem nerāda
  const hideCtrls = presenterOn();
  const ctrls = hideCtrls ? null : h('div', {class:'ctrls'},
    G.phase === 'reading' ? h('button', {onclick: openBuzzers}, 'Atvērt pogas tagad') : null,
    h('button', {class:'ok', disabled: G.phase !== 'answering', onclick: correct}, '✓ Pareizi'),
    h('button', {class:'bad', disabled: G.phase !== 'answering', onclick: wrong}, '✗ Nepareizi'),
    G.phase !== 'reveal' ? h('button', {onclick: reveal}, 'Rādīt atbildi') : null,
    h('button', {class: G.phase === 'reveal' ? 'gold' : '', onclick: toBoard},
      G.tb != null ? (G.phase === 'reveal' ? 'Tālāk →' : 'Izlaist') : G.phase === 'reveal' ? 'Uz tabulu →' : 'Atcelt'));
  return h('div', {class:'qwrap'},
    h('div', {class:'qmeta', text: G.tb != null
      ? `⚔️ Izšķirošais jautājums ${G.tb + 1}/${tiebreakQuestions().length} · spēlē: ${st.tb.teams.map(i => T[i].name).join(', ')}`
      : `${H.cats[G.c].name} · ${q[0]}`}),
    h('div', {class:'qtext', text:q[1]}),
    ...status, order, ctrls,
    hideCtrls ? null : h('div', {class:'keys', text:'Taustiņi: Enter = pareizi · N = nepareizi · A = atbilde · Esc = uz tabulu · Atstarpe = atvērt pogas'}));
}
