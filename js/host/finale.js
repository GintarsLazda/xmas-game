/* Rezultāti spēles beigās: uzreiz bungu rīboņa, tad čempions(-i) ar dziesmu un zem tiem pārējās vietas */
import { H, st, ranking, resetQuestion } from './state.js';
import { drumroll, fanfare, playSong, stopSong } from './audio.js';
import { broadcast } from './network.js';
import { refresh } from './render.js';
import { endDraw } from './draw.js';
import { maybeTiebreak } from './tiebreak.js';

const DRUM_SEC = 2.6;
let timer = null;
const update = () => { broadcast(); refresh(); };

export function startFinale(){
  if (!H.teams.length || st.fin || st.tb || (st.draw && st.draw.tie)) return;   // jau notiek – nesākt no jauna
  clearTimeout(timer); stopSong();
  if (st.draw) endDraw();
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
  }, DRUM_SEC * 1000);
}

export function endFinale(){
  clearTimeout(timer);
  st.fin = null; stopSong(); update();
}
