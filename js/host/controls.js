/* Vadība: komandas no vadītāja pults / vadītāja loga un TV tastatūras saīsnes */
import { H, st, isDone, roundOf } from './state.js';
import { startRoundBreak, startRound, cancelRoundBreak, canNextRound } from './rounds.js';
import { openQ, openBuzzers, correct, wrong, reveal, toBoard, undo, adjustScore } from './game.js';
import { endDraw } from './draw.js';
import { startFinale, endFinale } from './finale.js';
import { toggleSong } from './audio.js';
import { broadcast } from './network.js';
import { isTyping } from '../lib/dom.js';
import { startTiebreakQuestion, endHug } from './tiebreak.js';
import { backFromJoin } from './render.js';
import { replayClip } from './media.js';

const music = () => { toggleSong(H.songStart, !!(st.fin && st.fin.champ)); setTimeout(broadcast, 50); };

/** {t:'ctl', a:'open'|'ok'|'bad'|'reveal'|'undo'|'board'|'unlock'|'final'|'music'|'replay'|'next'|'back'|'score', c?, r?, i?, n?, d?} */
export function handleCtl(d){
  const G = st.G;
  switch (d.a){
    case 'open': {
      const c = +d.c, r = +d.r;
      if (st.view === 'game' && !st.showJoin && G.phase === 'board' && !st.draw && !st.fin && !st.tb && !st.rb && H.cats[c] && roundOf(c) === H.round && H.cats[c].qs[r] && !isDone(c, r)) openQ(c, r);
      break;
    }
    case 'ok':     correct(); break;
    case 'bad':    wrong(); break;
    case 'reveal': reveal(); break;
    case 'undo':   undo(); break;
    case 'score':  adjustScore(+d.i, String(d.n ?? ''), d.d); break;   // pults „✏️ Labot punktus”
    case 'unlock': openBuzzers(); break;
    case 'final':  startFinale(); break;
    case 'music':  music(); break;
    case 'replay': replayClip(); break;
    case 'next':   if (canNextRound()) startRoundBreak(); break;   // „⏭ Nākamais raunds”
    case 'back':   cancelRoundBreak(); break;                       // starpekrānā – atpakaļ uz tabulu
    case 'board':
      if (st.tb && st.tb.intro) startTiebreakQuestion();
      else if (st.tb && st.tb.hug) endHug();
      else if (st.rb) startRound();
      else if (st.fin) endFinale();
      else if (st.draw){ if (st.draw.winner != null) endDraw(); }
      else toBoard();
      break;
  }
}

/* Enter/P = pareizi · N/Backspace = nepareizi · A = atbilde · U = atsaukt pēdējo ✓/✗ · Esc = uz tabulu · Atstarpe = atvērt pogas · R = melodija vēlreiz
   Izlozē: Enter/Atstarpe/Esc – aizvērt · Rezultātos: Esc – uz tabulu, M – mūzika */
export function installKeyboard(){
  document.addEventListener('keydown', e => {
    if (st.view !== 'game' || isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;   // Ctrl/Cmd+P u.c. nav spēles taustiņi
    if (st.showJoin){ if (e.key === 'Escape') backFromJoin(); return; }
    const k = e.key.toLowerCase();
    if (k === 'enter' || k === ' ') e.preventDefault();   // fokusā palikusi poga netiek nospiesta (piem., „🏆 Rezultāti” atkal)
    if (st.tb && (st.tb.intro || st.tb.hug)){ if (k === 'enter' || k === ' '){ e.preventDefault(); st.tb.hug ? endHug() : startTiebreakQuestion(); } return; }
    if (st.fin){ if (k === 'escape') endFinale(); else if (k === 'm') music(); return; }
    if (st.rb){ if (k === 'enter' || k === ' ') startRound(); else if (k === 'escape') cancelRoundBreak(); return; }
    if (st.draw){ if (st.draw.winner != null && ['enter', ' ', 'escape'].includes(k)){ e.preventDefault(); endDraw(); } return; }
    if (k === 'enter' || k === 'p') correct();
    else if (k === 'n' || k === 'backspace') wrong();
    else if (k === 'a') reveal();
    else if (k === 'u') undo();
    else if (k === 'r') replayClip();
    else if (k === 'escape') toBoard();
    else if (k === ' ' && st.G.phase === 'reading'){ e.preventDefault(); openBuzzers(); }
  });
}
