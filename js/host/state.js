/* Vadītāja (TV) stāvoklis un tīri aprēķini no tā.
   H        – saglabājamie dati (localStorage): komandas, punkti, jautājumi, iestatījumi
   st       – īslaicīgais stāvoklis: ekrāns, pašreizējais jautājums (st.G), izloze, rezultāti
   teamConn – team.id → PeerJS savienojums */
import { STORAGE, TEAM_COLORS, TEAM_EMOJI, TEAM_SOUNDS, MAX_DELAY, MAX_CATS, MAX_ROUNDS, MAX_VALUE } from '../config.js';
import { DEFAULT_CATEGORIES, DEFAULT_TIEBREAK } from '../data/questions.js';
import { lsGet, lsSet } from '../lib/storage.js';
import { rand } from '../lib/util.js';

export const H = loadHost();
export const teamConn = new Map();

export const st = {
  view: 'setup',          // 'setup' | 'game'
  showJoin: false,        // QR / pievienošanās logs virs tabulas
  showRemoteQr: false,    // vadītāja pults QR iestatījumos
  preflight: null,       // pārbaužu saraksts pirms spēles (checks.js), kamēr logs atvērts
  askNew: null,
  undo: [],               // šī jautājuma ✓/✗ iepriekšējie stāvokļi („↶ Atsaukt”); notīra, atverot nākamo jautājumu
  finUndo: [],            // pēdējā jautājuma „Atsaukt”, kamēr rāda rezultātus – atgriežoties uz tabulu, to atkal var atsaukt
  btnTest: null,          // pogu pārbaude pirms spēles: {pressed: Set(team.id)} vai null           // null | 'resume' (lapa atvērta ar nepabeigtu spēli) | 'new'
  G: freshQuestion(),     // pašreizējais jautājums
  qid: 0,                 // palielinās katru reizi, kad pogas atveras no jauna
  draw: null,             // izloze: {n: 5…1, winner: null | komandas indekss}
  tb: null,               // izšķirošais jautājums: {teams:[indeksi], n: kurš jautājums, intro: rāda ievada ekrānu}
  tbWinner: null,         // komanda, kas uzvarēja izšķirošajā jautājumā / izlozē (rezultātos 1. vieta)
  fin: null,              // rezultāti: {rows:[{i,place,score}] labākais pirmais, shown, others, drum, champ}
  rb: null,               // starpekrāns starp raundiem: {round: nākamais raunds, starter: komanda ar vismazāk punktiem}
  rbUndo: [],             // pēdējā jautājuma „Atsaukt”, kamēr rāda starpekrānu (Esc → atpakaļ uz tabulu)
  setupRound: 0,          // iestatījumos atvērtā raunda cilne
  libOpen: false,         // iestatījumos atvērta jautājumu bibliotēka
  libLang: null,          // bibliotēkas jautājumu valoda (null – kā šīs ierīces valoda)
  preview: null,          // iestatījumos „👁 Priekšskatījums” (views/preview.js)
};

function loadHost(){
  const H = lsGet(STORAGE.host, null) || {
    teams: [],            // {id, name, color, emoji, sound} – komandas piesakās pašas no telefona
    scores: [],
    cats: clone(DEFAULT_CATEGORIES),
    used: {}, chooser: 0, delay: 2, minus: true, answerTime: 10,
    peerId: null, key: null,
  };
  if (!Array.isArray(H.teams) || H.teams.some(t => !t || !t.id)){ H.teams = []; H.scores = []; H.chooser = 0; }  // vecais formāts
  H.teams.forEach(tm => {                                       // komandas no vecās versijas
    if (!TEAM_EMOJI.includes(tm.emoji)) tm.emoji = freeEmoji(H.teams);
    if (!TEAM_SOUNDS.includes(tm.sound)) tm.sound = freeSound(H.teams);
  });
  if (!Array.isArray(H.tiebreak)) H.tiebreak = clone(DEFAULT_TIEBREAK);
  if (typeof H.answerTime !== 'number') H.answerTime = 10;
  H.delay = Math.min(MAX_DELAY, Math.max(0, +H.delay || 0));   // vecos datos varēja palikt, piem., 999   // atbildes taimeris (s), 0 = izslēgts
  if (typeof H.doubleOn !== 'boolean'){ H.doubleOn = false; H.doubleN = 1; }   // slepenie dubultie jautājumi (×2)
  if (!Array.isArray(H.doubles)) H.doubles = [];
  if (!H.stats || typeof H.stats !== 'object') H.stats = {};   // statistika apbalvojumiem: team.id → {first, ok, bad, run, best, dbl, timeUp}             // izlozētie: qKey saraksts (zina tikai TV un pults)
  if (!H.peerId) H.peerId = 'lvxmas-' + rand(8);
  if (!H.key) H.key = rand(10);
  if (typeof H.roundMult !== 'boolean') H.roundMult = true;   // nākamajos raundos punkti ×2 / ×3
  H.scores = (Array.isArray(H.scores) ? H.scores : []).map(cleanScore);   // vecos datos varēja būt null (Infinity saglabājas kā null)
  if (Array.isArray(H.cats)) H.cats.forEach(c => Array.isArray(c.qs) && c.qs.forEach(q => { if (Array.isArray(q)) q[0] = cleanValue(q[0]); }));
  if (H.openQ){ refundOpen(H, H.openQ); delete H.openQ; lsSet(STORAGE.host, H); }   // TV pārlādēta jautājuma vidū – kā „Atcelt”
  fixRounds(H);
  return H;
}
/** Jautājuma vērtība: vesels skaitlis 0…MAX_VALUE (1e999 no faila → MAX_VALUE, teksts → 0) */
export function cleanValue(v){ return Math.min(MAX_VALUE, Math.max(0, Math.round(+v) || 0)); }   // function – loadHost to izsauc pirms moduļa beigām
/** Punkti: galīgs vesels skaitlis (arī negatīvs) */
export function cleanScore(v){ return v !== null && Number.isFinite(+v) ? Math.max(-1e9, Math.min(1e9, Math.round(+v))) : 0; }
/** Atvērta jautājuma atcelšana: atdod atņemtos punktus, izlozes balvu un statistiku (game.js „Atcelt” un pārlāde) */
export function refundOpen(H, o){
  for (const p of o.penalties || []){ const j = H.teams.findIndex(tm => tm.id === p.id); if (j >= 0) H.scores[j] = (H.scores[j] || 0) + p.pts; }
  if (o.bonusOwner && H.teams.some(tm => tm.id === o.bonusOwner)) H.firstAnswer = o.bonusOwner;
  if (o.stats0) H.stats = JSON.parse(o.stats0);
}

export function clone(x){ return JSON.parse(JSON.stringify(x)); }
export function save(){
  // atvērts jautājums ar sodu / iztērētu izlozes balvu / mainītu statistiku: ja TV pārlādē, to atdod (loadHost) – citādi sods paliktu, bet jautājums atkal neizspēlēts
  const G = st.G, open = G.c != null && G.tb == null && G.phase !== 'board' && G.phase !== 'reveal' && (G.penalties.length || G.bonusOwner || (G.stats0 && JSON.stringify(H.stats) !== G.stats0));
  H.openQ = open ? {penalties: G.penalties, bonusOwner: G.bonusOwner, stats0: G.stats0} : undefined;
  lsSet(STORAGE.host, H);
}

/* ---------- jautājums ---------- */
export function freshQuestion(){
  return {phase:'board', c:null, r:null, tb:null, order:[], blocked:new Set(), early:new Set(), openAt:0, answering:null, timer:null, result:null, bonus:false,
          ansAt:0, ansTimer:null, timeUp:false,   // atbildes taimeris: kad sāka, intervāls, laiks beidzies
          penalties:[], bonusOwner:null,    // atņemtie punkti {id, pts} un iztērētā izlozes balva – atdod, ja jautājumu atceļ
          clip:0, replay:false};            // melodija: šī jautājuma atskaņojuma nr. (media.js) un „🔁 Vēlreiz” (skan jebkurā fāzē)
}
/** Atceļ iesākto jautājumu (taimeri ieskaitot) */
export function resetQuestion(){ clearTimeout(st.G.timer); clearInterval(st.G.ansTimer); st.G = freshQuestion(); st.undo = []; }
export function qKey(c, r){ return c + '-' + r; }
/** Pašreizējais jautājums [vērtība, jautājums, atbilde]; izšķirošajam jautājumam vērtība 0 */
export function curQ(){
  const G = st.G;
  if (G.tb != null){ const t = H.tiebreak.filter(q => q && String(q[0] || '').trim())[G.tb]; return t ? [0, t[0], t[1]] : null; }
  const q = G.c == null ? null : (H.cats[G.c] && H.cats[G.c].qs[G.r]) || null;
  return q && [q[0] * mult(G.c), ...q.slice(1)];   // vērtība ar raunda reizinātāju
}

/* ---------- raundi: katrai tēmai cat.round (0…MAX_ROUNDS-1); tabula rāda tikai pašreizējo H.round ---------- */
/** Sakārto raundus: trūkstošs raunds – pa MAX_CATS tēmām (veci dati / faili), tukši raundi izlaisti (1., 3. → 1., 2.) */
export function fixRounds(h = H){
  h.cats.forEach((c, i) => { if (!Number.isInteger(c.round) || c.round < 0 || c.round >= MAX_ROUNDS) c.round = Math.min(MAX_ROUNDS - 1, Math.floor(i / MAX_CATS)); });
  const order = [...new Set(h.cats.map(c => c.round))].sort((a, b) => a - b);
  h.cats.forEach(c => { c.round = order.indexOf(c.round); });
  // spēle paliek pie tā paša raunda, mainās tikai tā numurs; ja tas iztukšots – nākamais esošais (vai pēdējais)
  const cur = Number.isInteger(h.round) ? h.round : 0;
  let idx = order.indexOf(cur);
  if (idx < 0){ idx = order.findIndex(rd => rd > cur); if (idx < 0) idx = order.length - 1; }
  h.round = Math.max(0, idx);
}
export const roundOf = ci => (H.cats[ci] && H.cats[ci].round) || 0;
export const roundCount = () => 1 + Math.max(0, ...H.cats.map(c => c.round || 0));
/** Raunda tēmu indeksi (H.cats) to secībā */
export const roundCats = rd => H.cats.map((c, ci) => ci).filter(ci => roundOf(ci) === rd);
/** Punktu reizinātājs: 2. raundā ×2, 3. – ×3 (ja ieslēgts) */
export const roundMult = rd => H.roundMult ? rd + 1 : 1;
export const mult = ci => roundMult(roundOf(ci));
/** Vērtība tabulā / punkti (bez dubultā ×2) */
export const qValue = (ci, ri) => (H.cats[ci].qs[ri][0] || 0) * mult(ci);
export const roundDone = rd => roundCats(rd).every(ci => H.cats[ci].qs.every((_, ri) => isDone(ci, ri)));
/** Nākamais raunds, kurā vēl ir ko spēlēt (tukšos izlaiž), vai null */
export function nextRound(){ for (let rd = H.round + 1; rd < roundCount(); rd++) if (!roundDone(rd)) return rd; return null; }
/** Izspēlēto jautājumu atslēgas pēc tēmas / jautājuma dzēšanas: f(c, r) → [c, r] jaunajā vietā vai null (dzēsts) */
export function remapUsed(f){
  H.used = remapKeys(H.used, f);
  H.doubles = H.doubles.map(k => { const [c, r] = k.split('-').map(Number); const n = f(c, r); return n ? qKey(n[0], n[1]) : null; }).filter(Boolean);
}
function remapKeys(used, f){
  const u = {};
  for (const k of Object.keys(used)){ const [c, r] = k.split('-').map(Number); const n = f(c, r); if (n) u[qKey(n[0], n[1])] = true; }
  return u;
}
/** Jautājumi pārkārtoti / dzēsti (f kā remapUsed): pārbīda arī atvērto jautājumu un „Atsaukt” sarakstus.
 *  Atvērtais jautājums izdzēsts → kā „Atcelt”; „Atsaukt” par izdzēstu jautājumu vairs nav. */
export function remapAll(f){
  remapUsed(f);
  const move = G => { if (G.c == null || G.tb != null) return true; const n = f(G.c, G.r); if (!n) return false; G.c = n[0]; G.r = n[1]; return true; };
  for (const list of new Set([st.undo, st.rbUndo, st.finUndo])){   // starpekrāns var glabāt to pašu sarakstu
    const keep = list.filter(u => { u.used = remapKeys(u.used, f); return move(u.G); });
    list.splice(0, list.length, ...keep);
  }
  if (!move(st.G)){ if (st.G.phase !== 'reveal') refundOpen(H, st.G); resetQuestion(); }   // pēc atbildes parādīšanas punkti paliek
}
/** Attēls / melodija pie jautājuma: q[3] = {type:'img'|'audio', id, name, start?, dur?} (fails – media.js) vai null */
export const mediaOf = q => q && q[3] && (q[3].type === 'img' || q[3].type === 'audio') && typeof q[3].id === 'string' ? q[3] : null;
/** Jautājums ir ierakstīts: ar tekstu vai ar attēlu / melodiju */
export const hasQuestion = q => !!q && (!!String(q[1] ?? '').trim() || !!mediaOf(q));
/** Jautājums bez teksta un faila (vēl nav ierakstīts) – tabulā nav atverams un spēles beigām netiek gaidīts */
export const isBlank = q => !hasQuestion(q);
/** Izspēlēts vai tukšs – vairs nav ko spēlēt */
export const isDone = (ci, ri) => !!H.used[qKey(ci, ri)] || isBlank(H.cats[ci] && H.cats[ci].qs[ri]);
/** Dubultais jautājums (×2)? */
export const isDouble = (c, r) => c != null && H.doubles.includes(qKey(c, r));
/** Cik jautājumu var būt dubultie: ne vairāk kā MAX_DOUBLES un kā ierakstīto jautājumu */
export const playableCount = () => H.cats.reduce((n, c) => n + c.qs.filter(q => !isBlank(q)).length, 0);
/** Spēlē vairs nav ko spēlēt: pašreizējais raunds izspēlēts un nākamo nav (iepriekšējo raundu izlaistie neskaitās) */
export function allUsed(){ return roundDone(H.round) && nextRound() == null; }
export function gameInProgress(){ return H.scores.some(x => x) || Object.keys(H.used).length > 0; }

/* ---------- komandas ---------- */
/** Izlozes uzvarētāja indekss, ja tā vēl nav izmantojusi tiesības pirmā atbildēt uz pirmo jautājumu; citādi -1 */
export function bonusTeam(){ return H.firstAnswer ? teamIdx(H.firstAnswer) : -1; }
export function teamIdx(id){ return H.teams.findIndex(t => t.id === id); }
export function isOnline(t){ return teamConn.has(t.id); }
/** Nejauša emocijzīme, kuras vēl nav nevienai komandai */
export function freeEmoji(teams = H.teams){
  const free = TEAM_EMOJI.filter(e => !teams.some(t => t.emoji === e));
  return free.length ? free[Math.floor(Math.random() * free.length)] : TEAM_EMOJI[teams.length % TEAM_EMOJI.length];
}
/** Pogas skaņa, kuras vēl nav nevienai komandai (pēc kārtas – lai pirmās komandas skan visatšķirīgāk) */
export function freeSound(teams = H.teams){
  return TEAM_SOUNDS.find(s => !teams.some(t => t.sound === s)) || TEAM_SOUNDS[teams.length % TEAM_SOUNDS.length];
}
export function freeColor(){ return TEAM_COLORS.find(c => !H.teams.some(t => t.color === c)) || TEAM_COLORS[H.teams.length % TEAM_COLORS.length]; }

/** Punktu masīvs atbilst komandām; telefoni, kuru komanda vairs neeksistē, tiek atvienoti no tās */
export function syncScores(){
  while (H.scores.length < H.teams.length) H.scores.push(0);
  H.scores.length = H.teams.length;
  if (H.chooser >= H.teams.length) H.chooser = 0;
  for (const [id, conn] of teamConn) if (!H.teams.some(t => t.id === id)){ teamConn.delete(id); conn.teamId = null; }
}

/** Vietas: labākais pirmais; vienādi punkti = vienāda vieta. winner – izšķirošā jautājuma uzvarētājs (stāv augstāk par neizšķirtajiem) */
export function ranking(winner = null){
  const pts = i => H.scores[i] || 0, sc = i => pts(i) + (i === winner ? .5 : 0);
  const idx = H.teams.map((_, i) => i).sort((a, b) => sc(b) - sc(a));
  return idx.map(i => ({i, score: pts(i), place: 1 + idx.filter(j => sc(j) > sc(i)).length}));
}
