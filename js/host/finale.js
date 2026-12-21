/* Rezultāti spēles beigās: vietas no pēdējās uz augšu, tad viena bungu rīboņa un čempions(-i) ar dziesmu */
import { H, st, ranking, resetQuestion } from './state.js';
import { drumroll, fanfare, revealSound, playSong, stopSong } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { endDraw } from './draw.js';

let timer = null;
const update = () => { broadcast(); refresh(); };

export function startFinale(){
  if (!H.teams.length || st.fin) return;   // jau notiek – nesākt no jauna
  clearTimeout(timer); stopSong();
  if (st.draw) endDraw();
  resetQuestion();
  const rows = ranking();
  st.fin = {rows, shown: 0, others: rows.filter(x => x.place > 1).length, drum: false, champ: false};
  st.view = 'game'; st.showJoin = false;
  update();

  const champion = () => {
    if (!st.fin) return;
    Object.assign(st.fin, {drum: false, champ: true});
    if (!playSong(H.songStart)) fanfare();
    update();
  };
  const next = () => {
    const fin = st.fin;
    if (!fin) return;
    fin.drum = false;
    if (fin.shown < fin.others){          // nākamā vieta (no pēdējās)
      fin.shown++; revealSound(); update();
      timer = setTimeout(next, fin.shown < fin.others ? 2200 : 1400);
    } else {                               // vienīgā bungu rīboņa – tieši pirms čempiona
      fin.drum = true; drumroll(2.6); update();
      timer = setTimeout(champion, 2600);
    }
  };
  timer = setTimeout(next, 1800);
}

export function endFinale(){
  clearTimeout(timer);
  st.fin = null; stopSong(); update();
}
