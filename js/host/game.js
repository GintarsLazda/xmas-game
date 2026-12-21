/* Jautājuma gaita: board → reading (pogas bloķētas) → open → answering → reveal → board */
import { H, st, save, curQ, qKey, allUsed, freshQuestion, resetQuestion } from './state.js';
import { buzzerBeep } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { startFinale } from './finale.js';
import { TIMING } from '../config.js';

const update = () => { broadcast(); refresh(); };

export function openQ(c, r){
  resetQuestion();
  Object.assign(st.G, {c, r, phase: 'reading'});
  st.qid++;
  st.G.timer = setTimeout(openBuzzers, Math.max(0, H.delay) * 1000);
  update();
}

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
  H.scores[i] = (H.scores[i] || 0) + q[0];
  H.chooser = i; H.used[qKey(G.c, G.r)] = true;      // pareizi atbildējusī komanda izvēlas nākamo
  G.phase = 'reveal'; G.result = {team: i, ok: true};
  save(); update();
}

export function wrong(){
  const G = st.G;
  if (G.phase !== 'answering') return;
  const q = curQ(), i = G.answering;
  if (H.minus) H.scores[i] = (H.scores[i] || 0) - q[0];
  G.blocked.add(i); save();
  if (G.blocked.size >= H.teams.length){ reveal(); return; }   // visas kļūdījās → atbilde automātiski
  // pogas atveras no jauna pārējām komandām
  Object.assign(G, {phase: 'open', order: [], answering: null, early: new Set(), openAt: performance.now()});
  st.qid++;
  update();
}

export function reveal(){
  const G = st.G;
  if (G.phase === 'board') return;
  clearTimeout(G.timer);
  H.used[qKey(G.c, G.r)] = true;
  if (G.phase !== 'reveal') G.result = null;
  G.phase = 'reveal'; save(); update();
}

export function toBoard(){
  const G = st.G, closedQ = G.phase !== 'board';
  clearTimeout(G.timer);
  if (G.phase === 'reveal') H.used[qKey(G.c, G.r)] = true;
  st.G = freshQuestion(); save(); update();
  if (closedQ && allUsed()) setTimeout(startFinale, 600);   // pēdējais jautājums aizvērts → rezultāti
}
