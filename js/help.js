/* Instrukcija (?help): kam spēle domāta, kas vajadzīgs, kā sagatavot, spēlēt un vadīt. Bez atbildēm – droši arī telefoniem.
   Saturs – js/data/help/<valoda>.js (lv, en, ru). */
import { h, mount } from './lib/dom.js';
import { lsGet } from './lib/storage.js';
import { baseUrl, params } from './lib/util.js';
import { STORAGE, MAX_TEAMS, MAX_NAME, XMAS_UNTIL } from './config.js';
import { applyTheme, brandEl, appName } from './lib/theme.js';
import { t, getLang, onLangChange, langSwitch } from './lib/i18n.js';
import LV from './data/help/lv.js';
import EN from './data/help/en.js';
import RU from './data/help/ru.js';

const CONTENT = {lv: LV, en: EN, ru: RU};
const pad = n => String(n).padStart(2, '0');
const lastXmasDay = new Date(XMAS_UNTIL.getTime() - 864e5);
const ctx = {maxTeams: MAX_TEAMS, maxName: MAX_NAME,
  xmasDate: pad(lastXmasDay.getDate()) + '.' + pad(lastXmasDay.getMonth() + 1) + '.' + lastXmasDay.getFullYear()};

function block(b){
  if (b.p) return h('p', {text:b.p});
  if (b.ul) return h('ul', {}, b.ul.map(x => h('li', {text:x})));
  if (b.ol) return h('ol', {}, b.ol.map(x => h('li', {text:x})));
  if (b.tip) return h('div', {class:'tip', text:'💡 ' + b.tip});
  if (b.keys) return h('table', {class:'keys-t'}, h('tbody', {}, b.keys.map(([key, d]) => h('tr', {}, h('td', {}, h('kbd', {text:key})), h('td', {text:d})))));
  return null;
}

/* Ja instrukcija atvērta jaunā cilnē no spēles (iestatījumi, telefons), „Uz spēli” aizver šo cilni un atgriežas spēlē.
   Atverot spēli vēl vienā cilnē, vecā spēles cilne apstātos, bet telefons zaudētu ?join saiti. */
function backToGame(e){
  const op = window.opener;
  if (!op || op.closed) return;            // atvērta tieši (piem., no sākumlapas) – ejam uz saiti
  e.preventDefault();
  try{ op.focus(); }catch(err){}
  window.close();
  // daži pārlūki (piem., iPhone Safari) neļauj aizvērt cilni: telefons tad atver savu spēles lapu šeit.
  // Vadītāja datorā to nedara – otra spēles cilne apturētu īsto.
  setTimeout(() => {
    if (window.closed || lsGet(STORAGE.host, null)) return;
    try{ location.href = op.location.href; }catch(err){ location.href = e.target.href; }
  }, 400);
}
/** Satura saites ritina, nepievienojot vēsturi */
function jump(e, id){ e.preventDefault(); document.getElementById(id)?.scrollIntoView({behavior:'smooth'}); }

function render(){
  const sections = CONTENT[getLang()](ctx);
  document.title = t('Instrukcija') + ' – ' + appName();
  const back = baseUrl() + (params.get('ps') ? '?ps=' + params.get('ps') : '');
  mount(h('div', {class:'help'},
    h('div', {class:'help-top'}, brandEl('44px'), h('div', {class:'grow'}), langSwitch(), h('a', {class:'btnlink', href: back, onclick: backToGame}, t('← Uz spēli'))),
    h('h1', {text:t('Instrukcija')}),
    h('nav', {class:'toc', 'aria-label':t('Saturs')}, h('b', {text:t('Saturs')}),
      h('ol', {}, sections.map(s => h('li', {}, h('a', {href:'#' + s.id, text:s.title, onclick: e => jump(e, s.id)}))))),
    sections.map(s => h('section', {class:'panel', id:s.id}, h('h2', {text:s.title}), s.blocks.map(block))),
    h('p', {class:'muted', style:'text-align:center', text:t('Lai jauka spēle! 🎉')})));
}

export function helpMain(){
  const host = lsGet(STORAGE.host, null);
  applyTheme(params.get('theme') || (host && host.theme));   // telefoniem izskats nāk saitē (tiem nav vadītāja datu)
  render();
  onLangChange(render);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
