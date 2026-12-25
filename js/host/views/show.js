/* TV šova momenti: izloze un rezultāti */
import { h, confetti } from '../../lib/dom.js';
import { H, st, ranking } from '../state.js';
import { startRound } from '../rounds.js';
import { presenterOn } from '../network.js';
import { endDraw } from '../draw.js';
import { startTiebreakQuestion, tiebreakQuestions, endHug, HUG_TEXT } from '../tiebreak.js';
import { medal, teamLabel } from '../../lib/util.js';
import { partyEmoji, winEmoji } from '../../lib/theme.js';
import { t, tk } from '../../lib/i18n.js';
import { awardText } from '../../lib/awards.js';

export const DRAW_TITLE = tk('Un komanda, kura uzsāks spēli šovakar, būūūūsss…');

export function drawEl(){
  const draw = st.draw, w = draw.winner != null ? H.teams[draw.winner] : null;
  const el = h('div', {class:'overlay draw', onclick: () => { if (st.draw && st.draw.winner != null) endDraw(); }},
    h('div', {class:'drawbox'},
      h('div', {class:'drawtitle', text: t(DRAW_TITLE)}),
      w ? h('div', {class:'drawwin', style:'--c:' + w.color}, h('div', {class:'party', text: winEmoji()}), h('div', {class:'wname', text:teamLabel(w)}),
          h('div', {class:'champpts', text:t('izvēlas pirmo jautājumu un atbild uz to pirmie')}))
        : h('div', {class:'count', text:String(draw.n)}),
      w && !presenterOn() ? h('div', {class:'keys', text:t('Enter vai klikšķis – uz tabulu')}) : null));
  return w ? confetti(el) : el;
}

/** Starpekrāns pirms nākamā raunda: punkti, reizinātājs, kura komanda sāk */
export function roundEl(){
  const rb = st.rb, T = H.teams, s = T[rb.starter], x = H.roundMult ? rb.round + 1 : 1;
  return confetti(h('div', {class:'overlay draw rbreak', onclick: startRound}, h('div', {class:'drawbox'},
    h('div', {class:'rtitle', text: t('🎬 {n}. RAUNDS!', {n: rb.round + 1})}),
    x > 1 ? h('div', {class:'rmult', text: t('Punkti tagad ×{x}', {x})}) : null,
    h('div', {class:'rstand'}, ranking().map(r => h('span', {style:'--c:' + T[r.i].color}, h('b', {text: r.place + '. '}), teamLabel(T[r.i]) + ' ', h('b', {text: String(r.score)})))),
    s ? h('div', {class:'champpts', text: t('Sāk: {name} – vismazāk punktu 🎯', {name: teamLabel(s)})}) : null,
    presenterOn() ? null : h('div', {class:'keys', text: t('Enter vai klikšķis – sākt raundu · Esc – atpakaļ uz tabulu')}))), {emoji: ['🎬', '⭐', '✨']});
}

/** Ievads pirms izšķirošā jautājuma */
export function tiebreakEl(){
  const tb = st.tb, T = H.teams;
  if (tb.hug) return confetti(h('div', {class:'overlay draw', onclick: endHug}, h('div', {class:'drawbox'},
    h('div', {class:'drawtitle', text: t(HUG_TEXT)}),
    h('div', {class:'drawwin'}, h('div', {class:'party', text:'🤗'}),
      tb.teams.map(i => h('div', {class:'wname', style:'--c:' + T[i].color, text:teamLabel(T[i])}))),
    presenterOn() ? null : h('div', {class:'keys', text:t('Enter vai klikšķis – uz rezultātiem')}))), {emoji:['🤗','❤️','🎄','✨']});
  return h('div', {class:'overlay draw', onclick: startTiebreakQuestion}, h('div', {class:'drawbox'},
    h('div', {class:'drawtitle', text: tb.n === 0 ? t('⚔️ Neizšķirts!') : t('Neviens neatbildēja pareizi…')}),
    h('div', {class:'drawwin'},
      tb.teams.map(i => h('div', {class:'wname', style:'--c:' + T[i].color, text:teamLabel(T[i])})),
      tb.n === 0 ? h('div', {class:'champpts', text: t('{n} punkti', {n: H.scores[tb.teams[0]] || 0})}) : null),
    h('div', {class:'drawtitle', text:t('Izšķirošais jautājums {n}/{of}', {n: tb.n + 1, of: tiebreakQuestions().length})}),
    h('div', {class:'muted', style:'font-size:22px', text:t('Spēlē tikai šīs komandas. Kura pirmā atbild pareizi – čempione!')}),
    presenterOn() ? null : h('div', {class:'keys', text:t('Enter vai klikšķis – sākt jautājumu')})));
}

export function finaleEl(){
  const fin = st.fin, T = H.teams;
  if (fin.awards && fin.awards.shown) return awardsEl();
  const champs = fin.rows.filter(x => x.place === 1);
  const shown = fin.rows.slice(fin.rows.length - fin.shown);   // atklātās vietas (no pēdējās)
  const el = h('div', {class:'overlay fin'}, h('div', {class:'finbox'},
    h('div', {class:'drawtitle', text: fin.champ ? '🎉 ' + t('Šī vakara čempioni!') + ' 🎉' : t('Un šī vakara uzvarētāji ir…')}),
    fin.champ
      ? h('div', {class:'drawwin'}, h('div', {class:'party', text:'🏆'}),
          champs.map(x => h('div', {class:'wname', style:'--c:' + T[x.i].color, text:teamLabel(T[x.i])})),
          h('div', {class:'champpts', text: t('{n} punkti', {n: champs[0].score})}))
      : fin.drum ? h('div', {class:'drum', text:'🥁'}) : null,
    h('div', {class:'finlist'}, shown.map((x, n) =>
      h('div', {class:'finrow', style:'--c:' + T[x.i].color},
        h('span', {text:medal(x.place)}), h('span', {text:teamLabel(T[x.i])}), h('span', {class:'pt', text:String(x.score)})))),
    fin.champ && !presenterOn() ? h('div', {class:'keys', text:t('Esc – uz tabulu · M – mūzika pauze/turpināt')}) : null));
  return fin.champ ? confetti(el, {loop: true, emoji: [...partyEmoji(), '🏆']}) : el;
}

/** Apbalvojumi: pa vienam (jaunākais ar animāciju), virs tiem – čempioni */
function awardsEl(){
  const fin = st.fin, T = H.teams, list = fin.awards.list.slice(0, fin.awards.shown);
  const champs = fin.rows.filter(x => x.place === 1).map(x => teamLabel(T[x.i])).join(', ');
  const el = h('div', {class:'overlay fin'}, h('div', {class:'finbox awards'},
    h('div', {class:'champline', text:'🏆 ' + t('Čempioni: {list}', {list: champs})}),
    h('div', {class:'drawtitle', text:'🎖 ' + t('Šī vakara apbalvojumi') + ' 🎖'}),
    h('div', {class:'awgrid'}, list.map((a, n) => {
      const x = awardText(a);
      return h('div', {class:'award' + (n === list.length - 1 ? ' new' : '')},
        h('div', {class:'aicon', text:x.icon}),
        h('div', {class:'atitle', text:x.title}),
        h('div', {class:'ateams'}, a.teams.map(i => h('span', {style:'--c:' + T[i].color, text:teamLabel(T[i]).replace(' ', '\u00a0')}))),
        h('div', {class:'adesc', text:x.desc}),
        h('div', {class:'adetail', text:x.detail}));
    })),
    !presenterOn() ? h('div', {class:'keys', text:t('Esc – uz tabulu · M – mūzika pauze/turpināt')}) : null));
  return confetti(el, {loop: true, count: 24, emoji: [...partyEmoji(), '🎖']});
}
