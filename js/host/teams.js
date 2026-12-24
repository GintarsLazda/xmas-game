/* Komandu pieteikšanās no telefoniem, noņemšana un jauna spēle */
import { H, st, save, teamIdx, freeColor, freeEmoji, freeSound, syncScores, resetQuestion } from './state.js';
import { buzzerBeep } from './audio.js';
import { broadcast, changeRemoteKey } from './network.js';
import { refresh } from './render.js';
import { endDraw } from './draw.js';
import { endFinale } from './finale.js';
import { cancelTiebreak } from './tiebreak.js';
import { cleanName } from '../lib/util.js';
import { MAX_TEAMS, MAX_NAME, TEAM_EMOJI } from '../config.js';
import { tk } from '../lib/i18n.js';

/**
 * Telefona ziņa {id, name, re}. re=true – telefons atjauno savienojumu (jaunu komandu neveido).
 * Atgriež {status: 'ok', id} | {status: 'error', msg} | {status: 'unknown'} | {status: 'invalid'}
 */
export function joinTeam(d){
  const id = (typeof d.id === 'string' && /^[a-z0-9]{8,24}$/.test(d.id)) ? d.id : null;
  if (!id) return {status: 'invalid'};
  const name = cleanName(d.name, MAX_NAME);
  const taken = skip => H.teams.some((t, j) => j !== skip && t.name.toLowerCase() === name.toLowerCase());
  const emoji = TEAM_EMOJI.includes(d.emoji) ? d.emoji : null;   // cita – ignorē (jaunai komandai – nejauša brīvā)
  const emojiTaken = skip => !!emoji && H.teams.some((t, j) => j !== skip && t.emoji === emoji);
  const EMOJI_TAKEN = tk('Šī emocijzīme jau ir citai komandai – izvēlieties citu');
  const i = teamIdx(id);
  if (i < 0){
    if (d.re) return {status: 'unknown'};
    if (!name) return {status: 'error', msg: tk('Ievadiet komandas nosaukumu')};
    if (H.teams.length >= MAX_TEAMS) return {status: 'error', msg: tk('Komandu skaits ir pilns ({n})'), vars: {n: MAX_TEAMS}};
    if (taken(-1)) return {status: 'error', msg: tk('Šāds nosaukums jau ir – izvēlieties citu')};
    if (emojiTaken(-1)) return {status: 'error', msg: EMOJI_TAKEN};
    H.teams.push({id, name, color: freeColor(), emoji: emoji || freeEmoji(), sound: freeSound()}); syncScores(); save();
    buzzerBeep(H.teams[H.teams.length - 1].sound);   // vadītājs dzird, ka pievienojās jauna komanda (un kā tā skan)
  } else if (!d.re){                // „Mainīt” telefonā: nosaukums un / vai emocijzīme
    const tm = H.teams[i], newName = name && name !== tm.name, newEmoji = emoji && emoji !== tm.emoji;
    if (newName && taken(i)) return {status: 'error', msg: tk('Šāds nosaukums jau ir – izvēlieties citu')};
    if (newEmoji && emojiTaken(i)) return {status: 'error', msg: EMOJI_TAKEN};
    if (newName) tm.name = name;
    if (newEmoji) tm.emoji = emoji;
    if (newName || newEmoji) save();
  }
  return {status: 'ok', id};
}

/** Noņem komandas pēc indeksiem. Indeksi mainās, tāpēc iesāktais jautājums tiek atcelts. */
export function removeTeams(idxs){
  cancelTiebreak();   // komandu indeksi mainās
  if (st.G.phase !== 'board') resetQuestion();
  st.undo = []; st.finUndo = []; st.rbUndo = [];   // „Atsaukt” glabā vecos komandu indeksus – pēc noņemšanas tas sabojātu punktus
  for (const i of [...idxs].sort((a, b) => b - a)){
    H.teams.splice(i, 1); H.scores.splice(i, 1);
    if (H.chooser > i) H.chooser--;
  }
  if (!H.teams.length){ H.drawn = false; H.firstAnswer = null; }
  syncScores(); save(); broadcast(); refresh();
}

/** Jauna spēle: punkti, izspēlētie jautājumi un izloze uz nulli; keepTeams=false – arī komandas */
export function resetGame(keepTeams){
  if (st.fin) endFinale();
  if (st.draw) endDraw();
  cancelTiebreak();
  resetQuestion();
  st.finUndo = []; st.rb = null; st.rbUndo = [];
  if (!keepTeams) H.teams = [];
  changeRemoteKey();   // jaunai spēlei jauns pults kods – vecā QR saite vairs nevada spēli
  Object.assign(H, {scores: H.teams.map(() => 0), used: {}, chooser: 0, round: 0, drawn: false, firstAnswer: null, doubles: [], stats: {}});
  syncScores(); save(); broadcast();
}

/* ---------- pogu pārbaude pirms spēles ---------- */
/** Ieslēdz / izslēdz: telefoni rāda pogu, un katras komandas spiediens tiek atzīmēts ar 🔔 */
export function toggleBtnTest(){ st.btnTest = st.btnTest ? null : {pressed: new Set()}; broadcast(); refresh(); }
export function stopBtnTest(){ st.btnTest = null; }
/** Komandas spiediens pārbaudes laikā: skaņa un atzīme (TV un telefonā) */
export function testPress(i){
  const tm = H.teams[i]; if (!tm || !st.btnTest) return;
  buzzerBeep(tm.sound);
  st.btnTest.pressed.add(tm.id); broadcast(); refresh();
}
