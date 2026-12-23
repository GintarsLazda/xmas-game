/* TV spēles ekrāns: augšējā josla, jautājumu tabula, punkti un virs tā – jautājums / QR / izloze / rezultāti */
import { h, mount, countdownEl } from '../../lib/dom.js';
import { brandEl } from '../../lib/theme.js';
import { H, st, qKey, curQ, isOnline, allUsed, isBlank, isDouble, mediaOf, roundCats, roundCount, roundMult, qValue, roundDone } from '../state.js';
import { startRoundBreak, canNextRound } from '../rounds.js';
import { mediaUrl, mediaMissing, clipPlaying, replayClip } from '../media.js';
import { audioReady } from '../audio.js';
import { netStatus, presenterOn } from '../network.js';
import { openQ, openBuzzers, correct, wrong, reveal, toBoard, undo, canUndo, answerClock, qPoints } from '../game.js';
import { startFinale } from '../finale.js';
import { openPresenter, openJoin, showSetup } from '../render.js';
import { joinEl } from './join.js';
import { drawEl, finaleEl, tiebreakEl, roundEl } from './show.js';
import { tiebreakQuestions } from '../tiebreak.js';
import { t } from '../../lib/i18n.js';
import { buzzTime, teamLabel } from '../../lib/util.js';

export function renderGame(){
  const G = st.G;
  const overlay = st.showJoin ? joinEl() : st.draw ? drawEl() : st.rb ? roundEl() : st.fin ? finaleEl() : st.tb && (st.tb.intro || st.tb.hug) ? tiebreakEl() : null;
  mount(
    h('div', {class:'tv'}, topBar(), boardEl(), scoresEl()),
    G.phase !== 'board' ? questionEl() : null,
    overlay);
  fitCats();
}

/** Tēmu nosaukumi: vārdus nepārrauj – ja garākais vārds (vai 3 rindas) neietilpst, burti kļūst mazāki (līdz 9 px).
    Ja arī tad neietilpst – vārdus pārnes pa zilbēm ar defisi („Zie-mass-vēt-ku”), un tikai pēc tam pārrauj (.squeeze).
    Šaurā ekrānā (telefons ar 6 tēmām) tas notiek, uz TV – reti. */
const FIT_MIN_PX = 9;
const VOWEL = /[aeiouyāēīōūаеёиоуыэюяіїєAEIOUYĀĒĪŌŪАЕЁИОУЫЭЮЯІЇЄ]/;
const LETTER = /\p{L}/u;
/** Mīkstās defises (U+00AD) vārdā pirms līdzskaņa, kam seko patskanis (Zie·mass·vēt·ku); abās pusēs vismaz 2 burti un patskanis. */
export function syllables(word){
  const ch = [...word];
  let out = '';
  ch.forEach((c, i) => {
    const left = ch.slice(0, i), right = ch.slice(i);
    if (i >= 2 && right.length >= 2 && !VOWEL.test(c) && LETTER.test(c) && VOWEL.test(ch[i+1] || '')
        && left.some(x => VOWEL.test(x)) && LETTER.test(ch[i-1])) out += '\u00AD';
    out += c;
  });
  return out;
}
function fitCats(){
  document.querySelectorAll('.board .cat span').forEach(s => {
    s.dataset.name ??= s.textContent;
    s.textContent = s.dataset.name;
    s.style.fontSize = ''; s.classList.remove('squeeze');
    const over = () => s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1;
    for (let px = parseFloat(getComputedStyle(s).fontSize); over() && px > FIT_MIN_PX; ) s.style.fontSize = --px + 'px';
    if (!over()) return;
    s.textContent = s.dataset.name.split(' ').map(syllables).join(' ');
    if (over()) s.classList.add('squeeze');
  });
}
addEventListener('resize', () => { if (st.view === 'game') fitCats(); });
if (document.fonts) document.fonts.ready.then(() => { if (st.view === 'game') fitCats(); });

/** Savienojuma statuss (arī iestatījumos) */
export function statusEl(){
  const net = netStatus();
  const text = !net.ok ? t(net.msg)
    : H.teams.length ? t('Komandas tiešsaistē: {n}/{of}', {n: H.teams.filter(isOnline).length, of: H.teams.length}) : t('Gaida komandas…');
  return h('span', {class:'muted'}, h('span', {class:'dot ' + (net.ok ? 'on' : 'off')}), text);
}

function topBar(){
  return h('div', {class:'topbar'},
    brandEl(), roundCount() > 1 ? roundBadge() : null, h('div', {class:'grow'}), statusEl(),
    // pogas savā blokā: šaurā ekrānā (telefons, RU) lūzt pa veselām pogām, nevis iziet aiz malas
    h('div', {class:'tbtns'},
      audioReady() ? null : h('span', {class:'warn', style:'padding:6px 12px;cursor:pointer', text:t('🔇 Noklikšķini, lai ieslēgtu skaņu')}),
      st.G.phase === 'board' && canUndo() && !presenterOn() ? undoBtn() : null,
      canNextRound() && !presenterOn() ? h('button', {onclick: nextRoundAsk}, t('⏭ Nākamais raunds')) : null,
      h('button', {class:'presbtn', onclick: openPresenter, title:t('Atver logu ar atbildēm šī datora ekrānam')}, t('🖥 Vadītāja logs')),
      h('button', {onclick: () => { if (confirm(t('Beigt spēli un rādīt rezultātus?'))) startFinale(); }}, t('🏆 Rezultāti')),
      h('button', {onclick: openJoin}, t('📱 Pievienoties')),
      h('button', {onclick: showSetup}, t('⚙ Iestatījumi'))));
}

/** „2. RAUNDS · ×2” augšējā joslā */
function roundBadge(){
  const x = roundMult(H.round);
  return h('span', {class:'roundtag', text: t('{n}. raunds', {n: H.round + 1}) + (x > 1 ? ' · ×' + x : '')});
}
/** Pabeigt raundu agrāk (laiks beidzas) – neizspēlētie paliek neizspēlēti */
function nextRoundAsk(){
  if (roundDone(H.round) || confirm(t('Pabeigt šo raundu un sākt nākamo? Neizspēlētie jautājumi paliks neizspēlēti.'))) startRoundBreak();
}

/** Atsauc pēdējo ✓ / ✗ (nejauši nospiests) */
const undoBtn = () => h('button', {onclick: undo, title:t('Atsaukt pēdējo ✓ / ✗ (U)')}, t('↶ Atsaukt'));

/** „💣 Dubultais jautājums!” – tikai uz TV, pirms jautājuma teksta */
function doubleSplashEl(q){
  return h('div', {class:'qwrap dsplash'},
    h('div', {class:'bombs', text:'💣💣💣'}),
    h('div', {class:'dtitle', text:t('DUBULTAIS JAUTĀJUMS!')}),
    h('div', {class:'dsub', text:t('×2 punkti')}),
    h('div', {class:'qmeta', text:`${H.cats[st.G.c].name} · ${q[0]} → ${q[0] * 2}`}));
}

function boardEl(){
  const cis = roundCats(H.round), cats = cis.map(ci => H.cats[ci]);   // tikai pašreizējā raunda tēmas
  const cols = cats.length, rows = Math.max(...cats.map(c => c.qs.length));
  const board = h('div', {class:'board', style:`grid-template-columns:repeat(${cols},minmax(0,1fr));grid-template-rows:auto repeat(${rows},minmax(0,1fr))`});
  cats.forEach(c => board.append(h('div', {class:'cat', title:c.name}, h('span', {text:c.name}))));
  for (let r = 0; r < rows; r++) cis.forEach(ci => {
    const c = H.cats[ci], q = c.qs[r];
    if (!q){ board.append(h('div')); return; }
    const used = !!H.used[qKey(ci, r)], blank = isBlank(q);
    const dbl = used && isDouble(ci, r);
    board.append(h('div', {class:'cell' + (used ? ' used' + (dbl ? ' dbl' : '') : blank ? ' blank' : ''), text: String(qValue(ci, r)),
      title: blank ? t('Jautājums vēl nav ierakstīts') : null, 'aria-disabled': used || blank ? 'true' : null, onclick: used || blank ? null : () => openQ(ci, r)}, dbl ? h('span', {text:'💣'}) : null));
  });
  return board;
}

function scoresEl(){
  const picking = i => i === H.chooser && st.G.phase === 'board' && !allUsed();
  return h('div', {class:'scores'}, H.teams.map((tm, i) =>
    h('div', {class:'team' + (picking(i) ? ' chooser' : ''), style:'--c:' + tm.color},
      picking(i) ? h('div', {class:'badge', text:t('Izvēlas')}) : null,
      h('div', {class:'n'}, h('span', {class:'dot ' + (isOnline(tm) ? 'on' : 'off'), title: isOnline(tm) ? t('Telefons pievienots') : t('Nav pievienots')}), teamLabel(tm)),
      h('div', {class:'s', text:String(H.scores[i] || 0)}))));
}

/** Attēls / melodija jautājumā (TV): attēls liels; melodijai – 🎵, kas kustas, kamēr skan */
function mediaEl(m){
  if (!m) return null;
  if (mediaMissing(m)) return h('div', {class:'warn', text: m.type === 'img' ? t('⚠ Attēla fails nav atrasts šajā pārlūkā.') : t('⚠ Melodijas fails nav atrasts šajā pārlūkā.')});
  if (m.type === 'img'){ const url = mediaUrl(m); return url ? h('img', {class:'qimg', src:url, alt:''}) : null; }
  const on = clipPlaying();
  return h('div', {class:'qmusic' + (on ? ' on' : '')}, h('span', {class:'notes', text:'🎵'}),
    h('span', {text: on ? t('Klausieties…') : t('Melodija')}));
}

function questionEl(){
  const G = st.G, q = curQ(), T = H.teams;
  if (G.splash) return doubleSplashEl(q);
  const m = G.tb == null ? mediaOf(q) : null, music = !!m && m.type === 'audio';
  let status;
  if (G.phase === 'reading'){
    status = [h('div', {class:'qstatus muted', text:t('Gatavojieties…')}),
      h('div', {class:'bar'}, h('i', {style:`animation-duration:${Math.max(.05, H.delay)}s`}))];
  } else if (G.phase === 'open'){
    status = [h('div', {class:'qstatus go', text: G.blocked.size ? t('Pārējās komandas – SPIEDIET!') : t('SPIEDIET!')})];
  } else if (G.phase === 'answering'){
    const a = T[G.answering];
    const clock = answerClock();
    status = [h('div', {class:'qstatus', style:'color:' + a.color, text:t('Atbild: {name}', {name: teamLabel(a)})}),
      G.bonus ? h('div', {class:'qstatus muted', style:'font-size:.55em', text:t('🎉 Izlozes balva: pirmais jautājums – pirmie atbild jūs')}) : null,
      clock ? countdownEl(clock.left, clock.total, t('⏰ Laiks!')) : null];
  } else {
    status = [
      G.result && G.result.ok ? h('div', {class:'qstatus', style:'color:var(--ok)',
        text: G.tb != null ? '🏆 ' + t('{name} uzvar!', {name: teamLabel(T[G.result.team])}) : `✓ ${teamLabel(T[G.result.team])} +${qPoints()}`}) : null,
      h('div', {class:'qanswer', text:t('Atbilde: {a}', {a: q[2]})})];
  }
  const order = h('div', {class:'order'},
    [...G.blocked].filter(i => !G.order.some(o => o.team === i)).map(i => h('span', {class:'x', style:'--c:' + T[i].color, text:teamLabel(T[i])})),
    G.order.map((o, n) => h('span', {class: n === 0 && G.phase === 'answering' ? 'first' : '', style:'--c:' + T[o.team].color,
      text:`${n + 1}. ${teamLabel(T[o.team])} ${buzzTime(G.order, n)}`})));
  // ja vadītāja logs atvērts, vadības pogas skatītājiem nerāda
  const hideCtrls = presenterOn();
  const ctrls = hideCtrls ? null : h('div', {class:'ctrls'},
    G.phase === 'reading' ? h('button', {onclick: openBuzzers}, t('Atvērt pogas tagad')) : null,
    h('button', {class:'ok', disabled: G.phase !== 'answering', onclick: correct}, t('✓ Pareizi')),
    h('button', {class:'bad', disabled: G.phase !== 'answering', onclick: wrong}, t('✗ Nepareizi')),
    G.phase !== 'reveal' ? h('button', {onclick: reveal}, t('Rādīt atbildi')) : null,
    music ? h('button', {onclick: replayClip, title:t('Atskaņot melodiju no sākuma (R)')}, t('🔁 Melodija vēlreiz')) : null,
    canUndo() ? undoBtn() : null,
    h('button', {class: G.phase === 'reveal' ? 'gold' : '', onclick: toBoard},
      t(G.tb != null ? (G.phase === 'reveal' ? 'Tālāk →' : 'Izlaist') : G.phase === 'reveal' ? 'Uz tabulu →' : 'Atcelt')));
  return h('div', {class:'qwrap' + (m ? ' media' : '')},
    h('div', {class:'qmeta', text: G.tb != null
      ? '⚔️ ' + t('Izšķirošais jautājums {n}/{of} · spēlē: {list}', {n: G.tb + 1, of: tiebreakQuestions().length, list: st.tb.teams.map(i => teamLabel(T[i])).join(', ')})
      : `${H.cats[G.c].name} · ${q[0]}` + (G.double ? ' ×2 💣' : '')}),
    String(q[1] ?? '').trim() ? h('div', {class:'qtext', text:q[1]}) : null,
    mediaEl(m),
    ...status, order, ctrls,
    hideCtrls ? null : h('div', {class:'keys hostkeys', text:t('Taustiņi: Enter = pareizi · N = nepareizi · A = atbilde · U = atsaukt · Esc = uz tabulu · Atstarpe = atvērt pogas') + (music ? ' · ' + t('R = melodija vēlreiz') : '')}));
}
