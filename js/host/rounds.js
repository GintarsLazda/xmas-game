/* Raundi: kad pašreizējā raunda jautājumi izspēlēti (vai vadītājs spiež „⏭ Nākamais raunds”) – starpekrāns ar punktiem,
   tad nākamā raunda tabula. Sāk komanda ar vismazāk punktiem (vienādi – nejauši starp tām). */
import { H, st, save, resetQuestion, nextRound } from './state.js';
import { drawFanfare } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { endDraw, topUpDoubles } from './draw.js';
import { randomInt } from '../lib/util.js';

const update = () => { broadcast(); refresh(); };

/** Var pāriet uz nākamo raundu: tabula, nekas cits nenotiek, un nākamais raunds ir */
export const canNextRound = () => st.view === 'game' && !st.showJoin && st.G.phase === 'board' && !st.rb && !st.fin && !st.tb && !st.draw && nextRound() != null;

export function startRoundBreak(){
  const next = nextRound();
  if (next == null || st.rb || st.fin || st.tb || !H.teams.length) return false;
  if (st.draw) endDraw();
  st.rbUndo = st.undo;                       // pēdējais ✓ / ✗ – atsaucams, ja vadītājs atgriežas uz tabulu (Esc)
  resetQuestion();
  const pts = i => H.scores[i] || 0, min = Math.min(...H.teams.map((_, i) => pts(i)));
  const low = H.teams.map((_, i) => i).filter(i => pts(i) === min);
  st.rb = {round: next, starter: low[randomInt(low.length)]};
  st.view = 'game'; st.showJoin = false;
  drawFanfare();
  update();
  return true;
}
/** Enter / klikšķis / pults „Sākt raundu →” */
export function startRound(){
  if (!st.rb) return;
  H.round = st.rb.round;
  if (st.rb.starter < H.teams.length) H.chooser = st.rb.starter;
  H.firstAnswer = null;                      // izlozes balva – tikai 1. raundā: jaunu raundu sāk un pirmā atbild viena komanda
  st.rb = null; st.rbUndo = []; st.undo = [];
  topUpDoubles();
  save(); update();
}
/** Esc / pults „← Atpakaļ”: atpakaļ uz iepriekšējā raunda tabulu (tur var atsaukt pēdējo ✓ / ✗) */
export function cancelRoundBreak(){
  if (!st.rb) return;
  st.rb = null; st.undo = st.rbUndo; st.rbUndo = [];
  update();
}
