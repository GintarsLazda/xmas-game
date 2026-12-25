/* Priekšskatījums iestatījumos: „tā izskatīsies uz TV” – tabula un jautājumi (ar attēlu / melodiju), spēlei neko nemaina.
   st.preview = {round, c, r, answer}: c == null – tabula; citādi jautājums (tēma c, rinda r). */
import { h } from '../../lib/dom.js';
import { H, st, mediaOf, isBlank, qValue, roundCats, roundCount } from '../state.js';
import { previewClip, stopClip } from '../media.js';
import { stopSong } from '../audio.js';
import { boardGrid, mediaEl } from './board.js';
import { renderSetup } from './setup.js';
import { t } from '../../lib/i18n.js';
import { fitTitles } from '../../lib/fit.js';

export function openPreview(round, c = null, r = null){
  st.preview = {round, c, r, answer: false};
  playTune(); renderSetup();
}
export function closePreview(){ st.preview = null; stopClip(); renderSetup(); }
/** Melodijas jautājums: fragments skan kā uz TV (no iestatītās vietas, iestatīto ilgumu) */
function playTune(){
  stopClip();
  const p = st.preview, m = p && p.c != null ? mediaOf(H.cats[p.c].qs[p.r]) : null;
  if (m && m.type === 'audio'){ stopSong(true); previewClip(m); }
}
function go(c, r){ Object.assign(st.preview, {c, r, answer: false}); playTune(); renderSetup(); }
function toBoard(){ Object.assign(st.preview, {c: null, r: null}); stopClip(); renderSetup(); }
/** Raunda ierakstītie jautājumi pēc kārtas: tēma pa tēmai, 100 → 500 */
const list = round => roundCats(round).flatMap(ci => H.cats[ci].qs.map((q, r) => [ci, r]).filter(([ci, r]) => !isBlank(H.cats[ci].qs[r])));
function step(d){
  const p = st.preview, all = list(p.round), i = all.findIndex(([c, r]) => c === p.c && r === p.r), n = all[i + d];
  if (n) go(n[0], n[1]);
}

export function previewEl(){
  const p = st.preview;
  if (!p) return null;
  const tag = h('div', {class:'pvtag', text: t('👁 Priekšskatījums – tā izskatīsies uz TV') + (roundCount() > 1 ? ' · ' + t('{n}. raunds', {n: p.round + 1}) : '')});
  const close = h('button', {onclick: closePreview}, t('✕ Aizvērt'));
  if (p.c == null) return h('div', {class:'preview'},
    h('div', {class:'tv'}, h('div', {class:'topbar'}, tag, h('div', {class:'grow'}), close), boardGrid(p.round, go, true)));
  const q = H.cats[p.c].qs[p.r], m = mediaOf(q), music = !!m && m.type === 'audio';
  const all = list(p.round), i = all.findIndex(([c, r]) => c === p.c && r === p.r);
  return h('div', {class:'preview'},
    h('div', {class:'qwrap' + (m ? ' media' : '')},
      h('div', {class:'pvbar'}, tag, h('button', {class:'pvx', title:t('✕ Aizvērt'), onclick: closePreview}, '✕')),   // šaurā ekrānā – augšā, vienmēr redzams
      h('div', {class:'qmeta', text:`${H.cats[p.c].name} · ${qValue(p.c, p.r)}`}),
      String(q[1] ?? '').trim() ? h('div', {class:'qtext', text:q[1]}) : null,
      mediaEl(m),
      p.answer ? h('div', {class:'qanswer', text:t('Atbilde: {a}', {a: q[2]})}) : null,
      h('div', {class:'ctrls'},
        h('button', {disabled: i <= 0, onclick: () => step(-1)}, t('← Iepriekšējais')),
        h('button', {class: p.answer ? '' : 'gold', onclick: () => { p.answer = !p.answer; renderSetup(); }}, p.answer ? t('Slēpt atbildi') : t('Rādīt atbildi')),
        music ? h('button', {onclick: playTune}, t('🔁 Melodija vēlreiz')) : null,
        h('button', {onclick: toBoard}, t('Uz tabulu →')),
        h('button', {disabled: i < 0 || i >= all.length - 1, onclick: () => step(1)}, t('Nākamais →')),
        close),
      h('div', {class:'keys hostkeys', text:t('Taustiņi: ← → = cits jautājums · A = atbilde · R = melodija vēlreiz · Esc = uz tabulu / aizvērt')})));
}
/** Pēc pārzīmēšanas: tēmu virsraksti kā uz TV (lib/fit.js) */
export function fitPreview(){ if (st.preview && st.preview.c == null) fitTitles(document.querySelectorAll('.preview .board .cat span')); }

document.addEventListener('keydown', e => {
  const p = st.preview;
  if (!p || st.view !== 'setup' || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (k === 'escape'){ e.preventDefault(); p.c == null ? closePreview() : toBoard(); }
  else if (p.c == null) return;
  else if (k === 'arrowleft') step(-1);
  else if (k === 'arrowright') step(1);
  else if (k === 'a'){ p.answer = !p.answer; renderSetup(); }
  else if (k === 'r') playTune();
});
addEventListener('resize', fitPreview);
