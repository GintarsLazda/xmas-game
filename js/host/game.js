/* Jautājuma gaita: board → reading (pogas bloķētas) → open → answering → reveal → board */
import { H, st, save, curQ, qKey, allUsed, freshQuestion, resetQuestion, bonusTeam, teamIdx, isBlank } from './state.js';
import { buzzerBeep } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { startFinale } from './finale.js';
import { TIMING } from '../config.js';
import { tiebreakDone } from './tiebreak.js';

const update = () => { broadcast(); refresh(); };

export function openQ(c, r){
  if (st.tb || !H.cats[c] || isBlank(H.cats[c].qs[r])) return;
  resetQuestion();
  st.tbWinner = null;   // spēle turpinās – iepriekšējais izšķirošā jautājuma rezultāts vairs neder
  st.qid++;
  const b = bonusTeam();
  if (b >= 0){
    // izlozes balva: pirmajā jautājumā uzreiz atbild izlozes uzvarētājs, pārējām pogas atveras tikai pēc kļūdas
    Object.assign(st.G, {c, r, phase: 'answering', answering: b, bonus: true, openAt: performance.now()});
    buzzerBeep(b);
  } else {
    Object.assign(st.G, {c, r, phase: 'reading'});
    st.G.timer = setTimeout(openBuzzers, Math.max(0, H.delay) * 1000);
  }
  update();
}
/** Izlozes balva izmantota (atbildēts vai atbilde parādīta) – turpmāk visiem jautājumiem parastā kārtība */
function useBonus(){ if (st.G.bonus && H.firstAnswer){ st.G.bonusOwner = H.firstAnswer; H.firstAnswer = null; } }

export function openBuzzers(){
  const G = st.G;
  if (G.phase !== 'reading') return;
  clearTimeout(G.timer);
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
  if (G.phase === 'open'){ G.phase = 'answering'; G.answering = i; buzzerBeep(i); }
  update();
}

export function correct(){
  const G = st.G;
  if (G.phase !== 'answering') return;
  const q = curQ(), i = G.answering;
  if (G.tb != null){ G.phase = 'reveal'; G.result = {team: i, ok: true}; update(); return; }   // izšķirošais: punkti nemainās
  H.scores[i] = (H.scores[i] || 0) + q[0];
  H.chooser = i; H.used[qKey(G.c, G.r)] = true;      // pareizi atbildējusī komanda izvēlas nākamo
  useBonus();
  G.phase = 'reveal'; G.result = {team: i, ok: true};
  save(); update();
}

export function wrong(){
  const G = st.G;
  if (G.phase !== 'answering') return;
  const q = curQ(), i = G.answering;
  if (H.minus && G.tb == null){ H.scores[i] = (H.scores[i] || 0) - q[0]; G.penalties.push({id: H.teams[i].id, pts: q[0]}); }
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
  clearTimeout(G.timer);
  if (G.tb == null){ H.used[qKey(G.c, G.r)] = true; useBonus(); }
  if (G.phase !== 'reveal') G.result = null;
  G.phase = 'reveal'; save(); update();
}

/** „Atcelt” (jautājums aizvērts bez atbildes parādīšanas): kā nebūtu bijis – atdod atņemtos punktus un izlozes balvu */
function cancelled(G){
  for (const p of G.penalties){ const j = teamIdx(p.id); if (j >= 0) H.scores[j] = (H.scores[j] || 0) + p.pts; }
  if (G.bonusOwner && teamIdx(G.bonusOwner) >= 0) H.firstAnswer = G.bonusOwner;
}

export function toBoard(){
  const G = st.G, closedQ = G.phase !== 'board';
  clearTimeout(G.timer);
  if (G.tb != null){ tiebreakDone(G.result && G.result.ok ? G.result.team : null); return; }   // izšķirošais jautājums aizvērts
  if (G.phase === 'reveal') H.used[qKey(G.c, G.r)] = true;
  else if (closedQ) cancelled(G);
  st.G = freshQuestion(); save();
  if (closedQ && allUsed()) startFinale();   // pēdējais jautājums aizvērts → uzreiz rezultāti (bez tukšas tabulas)
  if (!st.fin && !st.tb) update();           // rezultāti nesākās (piem., nav komandu) – parāda tabulu
}
