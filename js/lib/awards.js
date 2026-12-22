/* Apbalvojumi spēles beigās: kas tie ir (teksti – latviskās atslēgas, tulko ar t()) un kā tos aprēķina no statistikas.
   Kopīgs TV, vadītāja logam / pultij un telefoniem. stats[team.id] = {first:[ms…], ok, bad, run, best, dbl, timeUp} */
import { t, tk } from './i18n.js';
import { fmtSec } from './util.js';

export const AWARDS = [
  {id:'fast',   icon:'⚡', title: tk('Ātrākie pirksti'),   desc: tk('Visātrāk nospieda pogu, kad zināja atbildi.')},
  {id:'sniper', icon:'🎯', title: tk('Snaiperi'),          desc: tk('Visvairāk pareizo atbilžu visā spēlē.')},
  {id:'brave',  icon:'💥', title: tk('Drosmīgākie'),       desc: tk('Visvairāk nepareizo atbilžu – bet nekad nepadevās!')},
  {id:'streak', icon:'🔥', title: tk('Karstā sērija'),     desc: tk('Garākā pareizo atbilžu sērija pēc kārtas bez kļūdām.')},
  {id:'bomb',   icon:'💣', title: tk('Sapieri'),           desc: tk('Pareizi atbildēja uz slepeno dubulto jautājumu.')},
  {id:'calm',   icon:'🧊', title: tk('Mierīgie prāti'),    desc: tk('Visprecīzākie – vislielākā pareizo atbilžu daļa.')},
  {id:'clock',  icon:'⏰', title: tk('Laika ķērāji'),      desc: tk('Visbiežāk domāja tik ilgi, ka laiks beidzās.')},
];
const byId = Object.fromEntries(AWARDS.map(a => [a.id, a]));

/** Tukša statistika vienai komandai */
export const emptyStats = () => ({first: [], ok: 0, bad: 0, run: 0, best: 0, dbl: 0, timeUp: 0});

/** Apbalvojumi: [{id, teams:[indeksi], v}] – tikai tie, kam ir pamats; vienādi rezultāti → vairākas komandas */
export function computeAwards(teams, stats){
  const S = teams.map(tm => ({...emptyStats(), ...(stats[tm.id] || {})}));
  const out = [];
  // labākā vērtība (ar minimālo slieksni) → visas komandas ar to
  const pick = (id, val, better, min) => {
    const vals = S.map(val);
    let best = null;
    vals.forEach(v => { if (v != null && v >= min[0] && (best == null || better(v, best))) best = v; });
    if (best == null) return;
    out.push({id, teams: vals.map((v, i) => v === best ? i : -1).filter(i => i >= 0), v: best});
  };
  const avg = s => s.first.length ? Math.round(s.first.reduce((a, b) => a + b, 0) / s.first.length) : null;
  pick('fast',   s => avg(s) == null ? null : -avg(s),           (a, b) => a > b, [-Infinity]);   // mazākais vidējais laiks
  pick('sniper', s => s.ok,                                       (a, b) => a > b, [1]);
  pick('brave',  s => s.bad,                                      (a, b) => a > b, [1]);
  pick('streak', s => s.best,                                     (a, b) => a > b, [2]);
  pick('bomb',   s => s.dbl,                                      (a, b) => a > b, [1]);
  pick('calm',   s => s.ok + s.bad >= 2 ? Math.round(100 * s.ok / (s.ok + s.bad)) : null, (a, b) => a > b, [1]);
  pick('clock',  s => s.timeUp,                                   (a, b) => a > b, [1]);
  const fast = out.find(a => a.id === 'fast'); if (fast) fast.v = -fast.v;
  return out;
}

/** Teksti vienam apbalvojumam šīs ierīces valodā */
export function awardText(a){
  const d = byId[a.id];
  const detail = a.id === 'fast' ? t('vidēji {s} s', {s: fmtSec(a.v)})
    : a.id === 'sniper' ? t('pareizas atbildes: {n}', {n: a.v})
    : a.id === 'brave' ? t('kļūdas: {n}', {n: a.v})
    : a.id === 'streak' ? t('{n} pareizi pēc kārtas', {n: a.v})
    : a.id === 'bomb' ? t('dubultie atminēti: {n}', {n: a.v})
    : a.id === 'calm' ? t('{n}% pareizi', {n: a.v})
    : t('„Laiks!” – {n}×', {n: a.v});
  return {icon: d.icon, title: t(d.title), desc: t(d.desc), detail};
}
