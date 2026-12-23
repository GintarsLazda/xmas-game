/* Izloze spēles sākumā (atskaite 5…1 visos ekrānos): kura komanda izvēlas pirmo jautājumu un uz to atbild pirmā */
import { H, st, save, qKey, isDone, roundCats, roundCount } from './state.js';
import { countTick, drawFanfare } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { randomInt } from '../lib/util.js';
import { TIMING, MAX_DOUBLES } from '../config.js';

let timer = null;
const update = () => { broadcast(); refresh(); };

export function startDraw(){
  if (!H.teams.length) return;
  clearInterval(timer); clearTimeout(timer);
  const winner = randomInt(H.teams.length);
  st.draw = {n: TIMING.drawCountdown, winner: null};
  countTick(false);
  update();
  timer = setInterval(() => {
    st.draw.n--;
    if (st.draw.n > 0) countTick(st.draw.n === 1);
    else {
      clearInterval(timer);
      st.draw.winner = winner;
      // uzvarētājs izvēlas pirmo jautājumu un uz to atbild pirmais (bez pogu spiešanas)
      H.chooser = winner; H.firstAnswer = H.teams[winner].id; H.drawn = true; pickDoubles(); save();
      drawFanfare();
      timer = setTimeout(endDraw, TIMING.drawAutoCloseMs);
    }
    update();
  }, 1000);
}

export function endDraw(){
  clearInterval(timer); clearTimeout(timer);
  st.draw = null; update();
}

/** Slepenie dubultie jautājumi: katrā raundā H.doubleN nejauši starp vēl neizspēlētajiem (izlozē vai mainot iestatījumu spēles laikā) */
export function pickDoubles(){
  H.doubles = [];
  if (!H.doubleOn) return;
  for (let rd = 0; rd < roundCount(); rd++){
    const free = [];
    roundCats(rd).forEach(ci => H.cats[ci].qs.forEach((_, ri) => { if (!isDone(ci, ri)) free.push(qKey(ci, ri)); }));
    const n = Math.min(Math.max(0, Math.round(H.doubleN) || 0), MAX_DOUBLES, free.length);
    for (let i = free.length - 1; i > 0; i--){ const j = randomInt(i + 1); [free[i], free[j]] = [free[j], free[i]]; }
    H.doubles.push(...free.slice(0, n));
  }
}

/** Pēc izlozes pievienots raunds / tēma / jautājums: raundiem, kuros dubulto ir mazāk par H.doubleN, piemet klāt
    (esošos nemaina – vadītāja pults tos jau varēja redzēt) */
export function topUpDoubles(){
  if (!H.doubleOn || !H.drawn) return;
  const want = Math.min(Math.max(0, Math.round(H.doubleN) || 0), MAX_DOUBLES);
  let added = false;
  for (let rd = 0; rd < roundCount(); rd++){
    const keys = [], free = [];
    roundCats(rd).forEach(ci => H.cats[ci].qs.forEach((_, ri) => { const k = qKey(ci, ri); keys.push(k); if (!isDone(ci, ri) && !H.doubles.includes(k)) free.push(k); }));
    let n = want - H.doubles.filter(k => keys.includes(k)).length;
    while (n-- > 0 && free.length){ H.doubles.push(free.splice(randomInt(free.length), 1)[0]); added = true; }
  }
  if (added) save();
}

/** Izloze notiek vienreiz spēlē (H.drawn); „Jauna spēle” to atiestata */
export function maybeDraw(){ if (!H.drawn && H.teams.length) startDraw(); }
