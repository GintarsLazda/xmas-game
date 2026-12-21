/* Izskats (tēma) un logo „Kurš zina?”. Tēmu krāsas – css/themes.css. */
import { h } from './dom.js';
import { availableThemes, DEFAULT_THEME } from '../config.js';
import { t } from './i18n.js';

/** Spēles nosaukums šīs ierīces valodā: Kurš zina? / Who Knows? / Кто знает? */
export const appName = () => t('Kurš zina') + '?';
export const isXmas = () => document.documentElement.dataset.theme === 'xmas';

/** Tēma, kas tiešām tiek rādīta: nezināma vai vairs nepiedāvāta (Ziemassvētku edition pēc termiņa) → noklusējuma */
export const effectiveTheme = theme => availableThemes().some(x => x.id === theme) ? theme : DEFAULT_THEME;

/** Uzliek tēmu visai lapai; Ziemassvētku edition pievieno krītošu sniegu */
export function applyTheme(theme){
  const t = effectiveTheme(theme);
  if (document.documentElement.dataset.theme === t) return;
  document.documentElement.dataset.theme = t;
  let snow = document.getElementById('snow');
  if (t === 'xmas' && !snow){
    snow = h('div', {id:'snow', 'aria-hidden':'true'});
    for (let i = 0; i < 34; i++) snow.append(h('span', {text: ['❄️','❅','❆','✨'][i % 4],
      style:`left:${Math.random()*100}vw;font-size:${12 + Math.random()*16}px;animation-duration:${9 + Math.random()*10}s;animation-delay:${-Math.random()*18}s`}));
    document.body.append(snow);
  } else if (t !== 'xmas' && snow) snow.remove();
}

/* SVG elementi (logo zīme): runas burbulis ar jautājuma zīmi */
const NS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs, ...kids){
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
}
/** Logo: zīme + „Kurš zina?” (+ „🎄 Ziemassvētku edition”, ja tāda tēma). size – zīmes izmērs (CSS garums). */
export function brandEl(size){
  return h('div', {class:'brand', style: size ? '--bs:' + size : null},
    svg('svg', {viewBox:'0 0 48 48', 'aria-hidden':'true'},
      svg('path', {class:'b', d:'M8 6h32a4 4 0 0 1 4 4v20a4 4 0 0 1-4 4H22l-9 8v-8H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z', fill:'none', 'stroke-width':'3.5', 'stroke-linejoin':'round'}),
      svg('path', {class:'m', d:'M19 15.5a5 5 0 1 1 7 4.6c-1.3.6-2 1.6-2 3v1', fill:'none', 'stroke-width':'3.5', 'stroke-linecap':'round'}),
      svg('circle', {class:'d', cx:'24', cy:'29', r:'2.2'})),
    h('span', {}, t('Kurš zina'), h('span', {class:'q', text:'?'})),
    h('span', {class:'ed', text:t('🎄 Ziemassvētku edition')}));
}

/** Svētku emocijzīmes konfeti un uzvarētāja ekrāniem atbilstoši tēmai */
export const partyEmoji = () => isXmas() ? ['🎄','🎁','⭐','🎅','❄️','🔔','🦌','🍪'] : ['🎉','🎊','✨','⭐','💥','🥳'];
export const winEmoji = () => isXmas() ? '🎅🥳🎄' : '🎉🥳🎉';
