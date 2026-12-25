/* Jautājuma gaita: board → reading (pogas bloķētas) → open → answering → reveal → board */
import { H, st, save, curQ, qKey, freshQuestion, resetQuestion, bonusTeam, refundOpen, cleanScore, isBlank, isDouble, isDone, mediaOf, roundOf, roundDone, nextRound } from './state.js';
import { startRoundBreak } from './rounds.js';
import { buzzerBeep, countTick, timeUpBuzz, doubleFanfare } from './audio.js';
import { randomInt } from '../lib/util.js';
import { emptyStats } from '../lib/awards.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { startFinale } from './finale.js';
import { TIMING, SCORE_STEPS } from '../config.js';
import { tiebreakDone } from './tiebreak.js';

const update = () => { broadcast(); refresh(); };
let clipSeq = 0;   // katram atvērtajam jautājumam savs melodijas atskaņojums (media.js syncClip)

export function openQ(c, r){
  if (st.tb || !H.cats[c] || isBlank(H.cats[c].qs[r])) return;
  resetQuestion();
  st.tbWinner = null;   // spēle turpinās – iepriekšējais izšķirošā jautājuma rezultāts vairs neder
  st.qid++;
  st.G.stats0 = JSON.stringify(H.stats);   // ja jautājumu atceļ – statistika kā pirms tā
  st.G.clip = ++clipSeq;
  const m = mediaOf(H.cats[c].qs[r]), music = !!m && m.type === 'audio';   // melodija: pogas atveras uzreiz, kamēr skan
  const b = bonusTeam();
  if (b >= 0 && isDouble(c, r)) moveDouble(c, r);   // pirmais jautājums (izlozes balva) nav dubultais – ×2 pārceļ citur
  if (b >= 0){
    // izlozes balva: pirmajā jautājumā uzreiz atbild izlozes uzvarētājs, pārējām pogas atveras tikai pēc kļūdas
    Object.assign(st.G, {c, r, phase: 'answering', answering: b, bonus: true, openAt: performance.now()});
    buzzerBeep(H.teams[b].sound); startAnswerTimer();
  } else if (isDouble(c, r)){
    // slepenais dubultais: vispirms uz TV „💣 Dubultais jautājums!” ar skaņu, tad jautājums kā parasti
    Object.assign(st.G, {c, r, phase: 'reading', double: true, splash: true});
    doubleFanfare();
    st.G.timer = setTimeout(() => {
      st.G.splash = false; update();
      st.G.timer = setTimeout(openBuzzers, music ? 0 : Math.max(0, H.delay) * 1000);
    }, TIMING.doubleSplashMs);
  } else {
    Object.assign(st.G, {c, r, phase: 'reading'});
    if (music){ openBuzzers(); return; }
    st.G.timer = setTimeout(openBuzzers, Math.max(0, H.delay) * 1000);
  }
  update();
}
/** Pārceļ dubulto (×2) uz citu neizspēlētu, vēl ne dubulto jautājumu (ja tāda nav – vienkārši noņem) */
function moveDouble(c, r){
  const k = qKey(c, r), free = [];
  H.cats.forEach((cat, ci) => { if (roundOf(ci) === roundOf(c)) cat.qs.forEach((_, ri) => { const kk = qKey(ci, ri); if (kk !== k && !isDone(ci, ri) && !H.doubles.includes(kk)) free.push(kk); }); });   // tajā pašā raundā
  H.doubles = H.doubles.filter(x => x !== k);
  if (free.length) H.doubles.push(free[randomInt(free.length)]);
  save();
}
/** Punkti par šo jautājumu: vērtība (ar raunda reizinātāju), dubultajam ×2 */
export const qPoints = () => { const q = curQ(); return q ? q[0] * (st.G.double ? 2 : 1) : 0; };
/** Izlozes balva izmantota (atbildēts vai atbilde parādīta) – turpmāk visiem jautājumiem parastā kārtība */
function useBonus(){ if (st.G.bonus && H.firstAnswer){ st.G.bonusOwner = H.firstAnswer; H.firstAnswer = null; } }

export function openBuzzers(){
  const G = st.G;
  if (G.phase !== 'reading') return;
  clearTimeout(G.timer); G.splash = false;
  Object.assign(G, {phase: 'open', openAt: performance.now(), order: [], answering: null});
  update();
}

/** Komandas pogas spiediens. Kurš pirmais – nosaka pēc tā, kad TV saņēma ziņu. */
export function buzz(i){
  const G = st.G, now = performance.now();
  if (!(i >= 0 && i < H.teams.length)) return;
  if (G.phase === 'reading'){ G.early.add(i); return; }                       // par agru → sods
  if (G.phase !== 'open' && G.phase !== 'answering') return;
  if (G.bonus || i === G.answering) return;                                   // izlozes balva / jau atbild – poga bloķēta
  if (G.tb != null && !(st.tb && st.tb.teams.includes(i))) return;            // izšķirošajā spēlē tikai neizšķirtās (arī ja kāda pievienojas tagad)
  if (G.blocked.has(i) || G.order.some(o => o.team === i)) return;
  if (G.early.has(i) && now - G.openAt < TIMING.earlyPenaltyMs) return;
  G.order.push({team: i, ms: Math.round(now - G.openAt)});
  if (G.phase === 'open'){ G.phase = 'answering'; G.answering = i; G.replay = false;   // melodija apstājas
    buzzerBeep(H.teams[i].sound); startAnswerTimer(); if (G.tb == null) stat(i).first.push(G.order[G.order.length - 1].ms); }
  update();
}

/** Komandas statistika apbalvojumiem (izveido, ja vēl nav) */
function stat(i){ const id = H.teams[i].id; return H.stats[id] || (H.stats[id] = emptyStats()); }

/* ---------- atbildes taimeris (H.answerTime s; 0 = izslēgts) ---------- */
/** Sāk skaitīt, kad komanda sāk atbildēt. Pēdējās 3 s tikšķ; beigās signāls un „⏰ Laiks!” – ✗ liek vadītājs, ne automātiski. */
function startAnswerTimer(){
  const G = st.G;
  stopAnswerTimer();
  G.timeUp = false;
  if (!(H.answerTime > 0)) return;
  G.ansAt = performance.now();
  let left = Math.round(H.answerTime);
  G.ansTimer = setInterval(() => {
    left--;
    if (left > 0){ if (left <= 3) countTick(false); return; }
    stopAnswerTimer(); G.timeUp = true; timeUpBuzz();
    if (G.tb == null && G.answering != null){ stat(G.answering).timeUp++; save(); }
    update();
  }, H.answerTime / Math.round(H.answerTime) * 1000);
}
function stopAnswerTimer(){ clearInterval(st.G.ansTimer); st.G.ansTimer = null; }
/** Atlikušais laiks ierīcēm: {left, total} ms vai null */
export function answerClock(){
  const G = st.G;
  if (G.phase !== 'answering' || !(H.answerTime > 0)) return null;
  const total = H.answerTime * 1000;
  return {left: G.timeUp ? 0 : Math.max(0, total - (performance.now() - G.ansAt)), total, up: G.timeUp};
}

export function correct(){
  const G = st.G;
  if (G.phase !== 'answering') return;
  stopAnswerTimer();
  snapshot();
  G.replay = false;
  const q = curQ(), i = G.answering;
  if (G.tb != null){ G.phase = 'reveal'; G.result = {team: i, ok: true}; update(); return; }   // izšķirošais: punkti nemainās
  H.scores[i] = (H.scores[i] || 0) + qPoints();
  const s = stat(i); s.ok++; s.run++; s.best = Math.max(s.best, s.run); if (G.double) s.dbl++;
  H.chooser = i; H.used[qKey(G.c, G.r)] = true;      // pareizi atbildējusī komanda izvēlas nākamo
  useBonus();
  G.phase = 'reveal'; G.result = {team: i, ok: true};
  save(); update();
}

export function wrong(){
  const G = st.G;
  if (G.phase !== 'answering') return;
  stopAnswerTimer();
  snapshot();
  G.replay = false;
  const q = curQ(), i = G.answering;
  if (G.tb == null){ const s = stat(i); s.bad++; s.run = 0; }
  if (H.minus && G.tb == null){ const p = qPoints(); H.scores[i] = (H.scores[i] || 0) - p; G.penalties.push({id: H.teams[i].id, pts: p}); }
  G.blocked.add(i); useBonus(); save();
  const canAnswer = j => !G.blocked.has(j) && (G.tb == null || (st.tb && st.tb.teams.includes(j)));
  if (!H.teams.some((_, j) => canAnswer(j))){ reveal(); return; }   // visas kļūdījās → atbilde automātiski
  // pogas atveras no jauna pārējām komandām
  Object.assign(G, {phase: 'open', order: [], answering: null, early: new Set(), openAt: performance.now(), bonus: false});
  st.qid++;
  update();
}

export function reveal(){
  const G = st.G;
  if (G.phase === 'board') return;
  clearTimeout(G.timer); stopAnswerTimer(); G.replay = false;
  if (G.tb == null){ H.used[qKey(G.c, G.r)] = true; useBonus(); }
  if (G.phase !== 'reveal') G.result = null;
  G.phase = 'reveal'; save(); update();
}

/* ---------- „↶ Atsaukt”: nejauši nospiests ✓ / ✗ ---------- */
/** Stāvoklis pirms ✓ / ✗ (jautājums, punkti, izspēlētie, kurš izvēlas, izlozes balva) */
function snapshot(){
  const G = st.G;
  st.undo.push({
    G: {...G, timer: null, ansTimer: null, replay: false,   // pēc „Atsaukt” melodija neskan, kamēr komanda atbild
        order: G.order.map(o => ({...o})), blocked: new Set(G.blocked), early: new Set(G.early),
        penalties: G.penalties.map(p => ({...p})), result: G.result && {...G.result}},
    scores: [...H.scores], used: {...H.used}, chooser: H.chooser, firstAnswer: H.firstAnswer, stats: JSON.stringify(H.stats)});
}
/** Var atsaukt: šajā jautājumā bija ✓ / ✗ un nerāda izlozi / rezultātus / izšķirošā ievadu */
export const canUndo = () => st.undo.length > 0 && st.view === 'game' && !st.fin && !st.draw && !(st.tb && (st.tb.intro || st.tb.hug));
/** Atgriež stāvokli pirms pēdējā ✓ / ✗: komanda atkal atbild, punkti kā iepriekš (arī ja jautājums jau aizvērts) */
export function undo(){
  if (!canUndo()) return;
  const u = st.undo.pop();
  clearTimeout(st.G.timer);
  stopAnswerTimer();
  st.G = u.G;
  if (st.G.tb == null) st.tbWinner = null;           // punkti mainās – iepriekšējais izšķirošā rezultāts vairs neder
  if (st.G.phase === 'answering') startAnswerTimer();   // komanda atbild vēlreiz – laiks no jauna
  H.scores = H.scores.map((s, i) => i < u.scores.length ? u.scores[i] : s);   // tikmēr pievienojušās komandas paliek
  H.used = u.used; H.chooser = u.chooser; H.firstAnswer = u.firstAnswer; H.stats = JSON.parse(u.stats);
  st.qid++;
  save(); update();
}

/** Pults „✏️ Labot punktus” – tikai starp jautājumiem: tabulā vai pēc atbildes parādīšanas
 *  (jautājuma laikā – ✓ / ✗ / „Atsaukt”; izlozē, starpekrānā, izšķirošajā un rezultātos vietas jau aprēķinātas) */
export const canAdjust = () => st.view === 'game' && !st.fin && !st.draw && !st.tb && !st.rb && H.teams.length > 0
  && (st.G.phase === 'board' || st.G.phase === 'reveal');
/** Komandai i (nosaukums name – pārbaude, ka tā pati komanda) ± d punktu. „Atsaukt” labojumu neatceļ: tas pieskaitīts arī saglabātajiem stāvokļiem */
export function adjustScore(i, name, d){
  d = Math.round(+d);
  if (!canAdjust() || !H.teams[i] || H.teams[i].name !== name || !SCORE_STEPS.includes(Math.abs(d))) return;
  H.scores[i] = cleanScore((H.scores[i] || 0) + d);
  const lists = [...new Set([st.undo, st.rbUndo, st.finUndo])];
  for (const list of lists) for (const u of list) if (i < u.scores.length) u.scores[i] = cleanScore((u.scores[i] || 0) + d);
  // pieskaitītais sedz vēl neatdoto sodu (ja pēc „Atsaukt” jautājumu atceļ, sodu neatdod otrreiz)
  if (d > 0) for (const G of [st.G, ...lists.flatMap(l => l.map(u => u.G))]){
    let left = d;
    for (const p of G.penalties || []) if (p.id === H.teams[i].id && left > 0){ const x = Math.min(p.pts, left); p.pts -= x; left -= x; }
    G.penalties = (G.penalties || []).filter(p => p.pts > 0);
  }
  st.tbWinner = null;   // punkti mainījušies – vecais izšķirošā jautājuma rezultāts vairs neder
  save(); update();
}

/** „Atcelt” (jautājums aizvērts bez atbildes parādīšanas): kā nebūtu bijis – atdod atņemtos punktus un izlozes balvu */
function cancelled(G){ refundOpen(H, G); }

export function toBoard(){
  const G = st.G, closedQ = G.phase !== 'board';
  clearTimeout(G.timer); stopAnswerTimer();
  if (G.tb != null){ st.undo = []; tiebreakDone(G.result && G.result.ok ? G.result.team : null); return; }   // izšķirošais jautājums aizvērts
  if (G.phase === 'reveal') H.used[qKey(G.c, G.r)] = true;
  else if (closedQ) cancelled(G);
  st.G = freshQuestion(); save();
  // raunda pēdējais jautājums aizvērts → nākamā raunda starpekrāns vai (pēdējā raundā) uzreiz rezultāti, bez tukšas tabulas
  if (closedQ && roundDone(H.round)){ if (nextRound() != null) startRoundBreak(); else startFinale(); }
  if (!st.fin && !st.tb && !st.rb) update();   // nekas nesākās (piem., nav komandu) – parāda tabulu
}
