/* Valodas: katra ierīce izvēlas savu (TV, katrs telefons, vadītāja pults). Glabājas šīs ierīces localStorage.
   Teksti kodā ir latviski un kalpo kā atslēgas: t('Gatavi!') → angliski / krieviski no js/data/lang/*.js.
   Mainīgie tekstā: t('Atbild: {name}', {name}) . Ja tulkojuma nav – paliek latviskais teksts. */
import { h } from './dom.js';
import { STORAGE } from '../config.js';
import EN from '../data/lang/en.js';
import RU from '../data/lang/ru.js';

export const LANGS = [
  {id: 'lv', short: 'LV', name: 'Latviešu'},
  {id: 'en', short: 'EN', name: 'English'},
  {id: 'ru', short: 'RU', name: 'Русский'},
];
const DICT = {en: EN, ru: RU};
const valid = l => LANGS.some(x => x.id === l);

/** Pirmajā reizē: pārlūka valoda (lv / ru / en). Datorā, kur spēle jau tika vadīta latviski, paliek latviešu. */
function detect(){
  try{
    const saved = localStorage.getItem(STORAGE.lang);
    if (valid(saved)) return saved;
    if (localStorage.getItem(STORAGE.host) != null) return 'lv';
  }catch(e){}
  for (const l of navigator.languages || [navigator.language || '']){
    const c = String(l).slice(0, 2).toLowerCase();
    if (valid(c)) return c;
  }
  return 'en';
}

let lang = detect();
document.documentElement.lang = lang;
const listeners = new Set();

/* Cilnes virsraksts: spēles nosaukums šajā valodā (lapas ar savu virsrakstu – instrukcija, vadītāja logs – to pārraksta) */
const NAMES = ['Kurš zina?', EN['Kurš zina'] + '?', RU['Kurš zina'] + '?'];
const syncTitle = () => { if (NAMES.includes(document.title)) document.title = t('Kurš zina') + '?'; };
listeners.add(syncTitle);

export const getLang = () => lang;
syncTitle();

/** Atzīmē tekstu, ko tulko vēlāk (ar t(mainīgais)), lai tests to atrastu vārdnīcās */
export const tk = s => s;

/** Teksts visās valodās (piem., lai atpazītu noklusēto „Jauna tēma” neatkarīgi no tā, kādā valodā tā izveidota) */
export const inAllLangs = key => [key, ...Object.values(DICT).map(d => d[key])].filter(Boolean);

/** Teksts pašreizējā valodā; {x} aizstāj ar vars.x */
export function t(key, vars){
  let s = (lang !== 'lv' && DICT[lang][key]) || key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** Pārzīmēt ekrānu, kad valoda mainās (arī citā šī pārlūka cilnē, piem., vadītāja logā) */
export const onLangChange = fn => listeners.add(fn);

export function setLang(l){
  if (!valid(l) || l === lang) return;
  lang = l;
  document.documentElement.lang = l;
  try{ localStorage.setItem(STORAGE.lang, l); }catch(e){}
  listeners.forEach(fn => fn());
}
window.addEventListener('storage', e => { if (e.key === STORAGE.lang && valid(e.newValue) && e.newValue !== lang){ lang = e.newValue; document.documentElement.lang = lang; listeners.forEach(fn => fn()); } });

/** Pārslēgs LV · EN · RU */
export function langSwitch(){
  return h('div', {class:'langsw', role:'group', 'aria-label':'Valoda / Language / Язык'},
    LANGS.map(l => h('button', {class: l.id === lang ? 'sel' : '', title: l.name, 'aria-pressed': l.id === lang ? 'true' : 'false',
      onclick: () => setLang(l.id)}, l.short)));
}
