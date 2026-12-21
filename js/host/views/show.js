/* TV šova momenti: izloze un rezultāti */
import { h, confetti } from '../../lib/dom.js';
import { H, st } from '../state.js';
import { presenterOn } from '../network.js';
import { endDraw } from '../draw.js';
import { startTiebreakQuestion, tiebreakQuestions } from '../tiebreak.js';
import { medal } from '../../lib/util.js';

export const DRAW_TITLE = 'Un komanda, kura uzsāks spēli šovakar, būūūūsss…';
export const TIE_DRAW_TITLE = 'Neizšķirts! Izloze – šī vakara čempioni būūūūsss…';

export function drawEl(){
  const draw = st.draw, w = draw.winner != null ? H.teams[draw.winner] : null;
  const el = h('div', {class:'overlay draw', onclick: () => { if (st.draw && st.draw.winner != null) endDraw(); }},
    h('div', {class:'drawbox'},
      h('div', {class:'drawtitle', text: draw.tie ? TIE_DRAW_TITLE : DRAW_TITLE}),
      w ? h('div', {class:'drawwin', style:'--c:' + w.color}, h('div', {class:'party', text:'🎉🥳🎉'}), h('div', {class:'wname', text:w.name}),
          h('div', {class:'champpts', text: draw.tie ? '🏆' : 'izvēlas pirmo jautājumu un atbild uz to pirmie'}))
        : h('div', {class:'count', text:String(draw.n)}),
      w && !presenterOn() ? h('div', {class:'keys', text:'Enter vai klikšķis – uz tabulu'}) : null));
  return w ? confetti(el) : el;
}

/** Ievads pirms izšķirošā jautājuma */
export function tiebreakEl(){
  const tb = st.tb, T = H.teams;
  return h('div', {class:'overlay draw', onclick: startTiebreakQuestion}, h('div', {class:'drawbox'},
    h('div', {class:'drawtitle', text: tb.n === 0 ? '⚔️ Neizšķirts!' : 'Neviens neatbildēja pareizi…'}),
    tb.teams.map(i => h('div', {class:'wname', style:'--c:' + T[i].color, text:T[i].name})),
    tb.n === 0 ? h('div', {class:'champpts', text: (H.scores[tb.teams[0]] || 0) + ' punkti'}) : null,
    h('div', {class:'drawtitle', text:`Izšķirošais jautājums ${tb.n + 1}/${tiebreakQuestions().length}`}),
    h('div', {class:'muted', style:'font-size:22px', text:'Spēlē tikai šīs komandas. Kura pirmā atbild pareizi – čempione!'}),
    presenterOn() ? null : h('div', {class:'keys', text:'Enter vai klikšķis – sākt jautājumu'})));
}

export function finaleEl(){
  const fin = st.fin, T = H.teams;
  const champs = fin.rows.filter(x => x.place === 1);
  const shown = fin.rows.slice(fin.rows.length - fin.shown);   // atklātās vietas (no pēdējās)
  const el = h('div', {class:'overlay fin'}, h('div', {class:'finbox'},
    h('div', {class:'drawtitle', text: fin.champ ? '🎉 Šī vakara čempioni! 🎉' : 'Un šī vakara uzvarētāji ir…'}),
    fin.champ
      ? h('div', {class:'drawwin'}, h('div', {class:'party', text:'🏆'}),
          champs.map(x => h('div', {class:'wname', style:'--c:' + T[x.i].color, text:T[x.i].name})),
          h('div', {class:'champpts', text: champs[0].score + ' punkti'}))
      : fin.drum ? h('div', {class:'drum', text:'🥁'}) : null,
    h('div', {class:'finlist'}, shown.map((x, n) =>
      h('div', {class:'finrow', style:'--c:' + T[x.i].color},
        h('span', {text:medal(x.place)}), h('span', {text:T[x.i].name}), h('span', {class:'pt', text:String(x.score)})))),
    fin.champ && !presenterOn() ? h('div', {class:'keys', text:'Esc – uz tabulu · M – mūzika pauze/turpināt'}) : null));
  return fin.champ ? confetti(el, {loop: true, emoji: ['🎉','🎊','✨','🏆','⭐','🎄']}) : el;
}
