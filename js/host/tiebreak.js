/* Izšķirošais jautājums: ja beigās 1. vietā ir vairākas komandas ar vienādiem punktiem.
   Spēlē tikai šīs komandas (pārējām pogas bloķētas). Kura pirmā atbild pareizi – čempione.
   Ja neviena neatbild pareizi – nākamais jautājums (kopā max 3); ja arī tie beidzas – „apķeriet viens otru” un kopīga 1. vieta. */
import { H, st, ranking, resetQuestion } from './state.js';
import { tone } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { openBuzzers } from './game.js';
import { startFinale } from './finale.js';
import { tk } from '../lib/i18n.js';

export const TIEBREAK_MAX = 3;
const INTRO_MS = 6000, HUG_MS = 8000;
export const HUG_TEXT = tk('Jūs apnikāt neatbildēt uz jautājumiem, tāpēc apķeriet viens otru – paliek neizšķirts!');
let timer = null;
const update = () => { broadcast(); refresh(); };

/** Aizpildītie izšķirošie jautājumi [jautājums, atbilde] */
export const tiebreakQuestions = () => (H.tiebreak || []).filter(q => q && String(q[0] || '').trim()).slice(0, TIEBREAK_MAX);

/** startFinale to sauc pirms rezultātiem. true – ir neizšķirts, sākas izšķirošais jautājums (rezultāti vēlāk). */
export function maybeTiebreak(){
  if (st.tbWinner != null) return false;          // jau izšķirts
  const tied = ranking().filter(x => x.place === 1).map(x => x.i);
  if (tied.length < 2) return false;
  resetQuestion();
  st.view = 'game'; st.showJoin = false;
  st.tb = {teams: tied, n: 0, intro: true};
  if (!tiebreakQuestions().length){ st.tb = null; st.tbWinner = -1; return false; }   // nav jautājumu → kopīga 1. vieta
  [523, 523, 392].forEach((f, i) => tone(f, i * .22, .3, 'square'));
  update();
  timer = setTimeout(startTiebreakQuestion, INTRO_MS);
  return true;
}

/** No ievada ekrāna uz jautājumu (pēc INTRO_MS vai vadītājs spiež Enter / „Sākt”) */
export function startTiebreakQuestion(){
  clearTimeout(timer);
  const tb = st.tb;
  if (!tb || !tb.intro) return;
  tb.intro = false;
  resetQuestion(); st.qid++;
  const G = st.G;
  Object.assign(G, {tb: tb.n, phase: 'reading'});
  H.teams.forEach((_, i) => { if (!tb.teams.includes(i)) G.blocked.add(i); });   // spēlē tikai neizšķirtās
  G.timer = setTimeout(openBuzzers, Math.max(0, H.delay) * 1000);
  update();
}

/** Izšķirošais jautājums aizvērts (toBoard). winner – komanda, kas atbildēja pareizi, vai null. */
export function tiebreakDone(winner){
  const tb = st.tb;
  resetQuestion();
  if (!tb) return;
  if (winner != null) return finish(winner);
  tb.n++;
  if (tb.n < tiebreakQuestions().length){ tb.intro = true; update(); timer = setTimeout(startTiebreakQuestion, INTRO_MS); }
  else finish(null);
}

function finish(winner){
  clearTimeout(timer);
  if (winner != null){ st.tb = null; st.tbWinner = winner; startFinale(); return; }
  // neviens neatbildēja uz nevienu → „apķeriet viens otru” ekrāns, tad rezultāti ar kopīgu 1. vietu
  Object.assign(st.tb, {intro: false, hug: true});
  [392, 494, 587, 784].forEach((f, i) => tone(f, i * .18, .5));
  update();
  timer = setTimeout(endHug, HUG_MS);
}
/** No „apķeriet viens otru” ekrāna uz rezultātiem (pēc HUG_MS vai Enter / klikšķis / pults) */
export function endHug(){
  clearTimeout(timer);
  if (!st.tb || !st.tb.hug) return;
  st.tb = null; st.tbWinner = -1;   // -1: izšķirts, ka paliek neizšķirts
  startFinale();
}

export function cancelTiebreak(){ clearTimeout(timer); st.tb = null; st.tbWinner = null; }
