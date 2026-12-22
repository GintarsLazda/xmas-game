/* Rezultāti spēles beigās: uzreiz bungu rīboņa, tad čempions(-i) ar dziesmu un zem tiem pārējās vietas */
import { H, st, ranking, resetQuestion } from './state.js';
import { drumroll, fanfare, playSong, stopSong, awardDing } from './audio.js';
import { computeAwards } from '../lib/awards.js';
import { TIMING } from '../config.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { endDraw } from './draw.js';
import { maybeTiebreak } from './tiebreak.js';

const DRUM_SEC = 2.6;
let timer = null;
const update = () => { broadcast(); refresh(); };

export function startFinale(){
  if (!H.teams.length || st.fin || st.tb) return;   // jau notiek – nesākt no jauna
  clearTimeout(timer); stopSong();
  if (st.draw) endDraw();
  if (st.rb){ st.undo = st.rbUndo; st.rb = null; st.rbUndo = []; }   // „🏆 Rezultāti” starpekrānā starp raundiem
  if (st.undo.length) st.finUndo = st.undo;   // pēdējais ✓ / ✗ – atsaucams pēc rezultātiem
  resetQuestion();
  if (maybeTiebreak()) return;              // 1. vietā neizšķirts → vispirms izšķirošais jautājums
  const rows = ranking(st.tbWinner);
  const others = rows.filter(x => x.place > 1).length;
  st.fin = {rows, shown: 0, others, drum: true, champ: false};
  st.view = 'game'; st.showJoin = false;
  drumroll(DRUM_SEC);
  update();
  timer = setTimeout(() => {
    if (!st.fin) return;
    Object.assign(st.fin, {drum: false, champ: true, shown: others});   // čempions + visas pārējās vietas reizē
    if (!playSong(H.songStart)) fanfare();
    update();
    timer = setTimeout(startAwards, TIMING.awardsDelayMs);
  }, DRUM_SEC * 1000);
}

/** Apbalvojumi pēc čempiona: pa vienam ar skaņu; beigās visi redzami kopā (ja nevienam nav pamata – nerāda) */
function startAwards(){
  if (!st.fin) return;
  const list = computeAwards(H.teams, H.stats);
  if (!list.length) return;
  st.fin.awards = {list, shown: 0};
  const step = () => {
    if (!st.fin || !st.fin.awards) return;
    st.fin.awards.shown++; awardDing(); update();
    if (st.fin.awards.shown < list.length) timer = setTimeout(step, TIMING.awardStepMs);
  };
  step();
}

export function endFinale(){
  clearTimeout(timer);
  st.undo = st.finUndo; st.finUndo = [];
  st.fin = null; stopSong(); update();
}
