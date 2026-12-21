/* Izloze ar atskaiti 5…1 visos ekrānos:
   - spēles sākumā: kura komanda izvēlas pirmo jautājumu un uz to atbild pirmā;
   - beigās, ja izšķirošie jautājumi neizšķīra: kura no neizšķirtajām komandām ir čempione (tie). */
import { H, st, save } from './state.js';
import { countTick, drawFanfare } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { randomInt } from '../lib/util.js';
import { TIMING } from '../config.js';

let timer = null, onDone = null;
const update = () => { broadcast(); refresh(); };

export function startDraw(){
  if (!H.teams.length) return;
  run(H.teams.map((_, i) => i), false, null);
}
/** Izloze starp neizšķirtajām komandām; onDoneCb(uzvarētājs) – kad izloze aizvērta */
export function startTieDraw(pool, onDoneCb){ run(pool, true, onDoneCb); }

function run(pool, tie, cb){
  clearInterval(timer); clearTimeout(timer);
  const winner = pool[randomInt(pool.length)];
  onDone = cb;
  st.draw = {n: TIMING.drawCountdown, winner: null, tie};
  countTick(false);
  update();
  timer = setInterval(() => {
    st.draw.n--;
    if (st.draw.n > 0) countTick(st.draw.n === 1);
    else {
      clearInterval(timer);
      st.draw.winner = winner;
      if (!tie){
        // uzvarētājs izvēlas pirmo jautājumu un uz to atbild pirmais (bez pogu spiešanas)
        H.chooser = winner; H.firstAnswer = H.teams[winner].id; H.drawn = true; save();
      }
      drawFanfare();
      timer = setTimeout(endDraw, tie ? 3000 : TIMING.drawAutoCloseMs);
    }
    update();
  }, 1000);
}

export function endDraw(){
  clearInterval(timer); clearTimeout(timer);
  const cb = onDone, w = st.draw ? st.draw.winner : null;
  onDone = null; st.draw = null; update();
  if (cb && w != null) cb(w);
}

/** Izloze notiek vienreiz spēlē (H.drawn); „Jauna spēle” to atiestata */
export function maybeDraw(){ if (!H.drawn && H.teams.length) startDraw(); }
