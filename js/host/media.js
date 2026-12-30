/* Attēlu un melodiju jautājumi.
   Fails glabājas tikai šī pārlūka IndexedDB ('media:<id>' → {name, blob}), netiek augšupielādēts un failā (⬇ Saglabāt failā) netiek likts.
   Jautājumā – tikai apraksts q[3] = {type:'img'|'audio', id, name, start?, dur?} (state.js mediaOf).
   Melodija skan uz TV, kamēr pogas atvērtas; kad kāds nospiež – apstājas, pēc ✗ turpinās pārējām. „🔁 Vēlreiz” – no sākuma jebkurā brīdī. */
import { idbGet, idbPut } from '../lib/storage.js';
import { MAX_IMAGE_BYTES, MAX_SONG_BYTES, CLIP_SEC, CLIP_MAX_SEC } from '../config.js';
import { H, st, curQ, mediaOf } from './state.js';
import { openBuzzers } from './game.js';
import { tk } from '../lib/i18n.js';

const files = new Map();             // id → {url, missing}
let listener = () => {};
/** Izsauc, kad fails ielādēts / nav atrasts vai melodija sāk / beidz skanēt */
export function onMedia(fn){ listener = fn; }
const changed = () => listener();

const dbKey = id => 'media:' + id;
const allMedia = () => H.cats.flatMap(c => c.qs.map(mediaOf).filter(Boolean));

/* ---------- faili ---------- */
function entry(id){
  let e = files.get(id);
  if (e) return e;
  e = {url: null, missing: false};
  files.set(id, e);
  idbGet(dbKey(id))
    .then(v => { if (v && v.blob) e.url = URL.createObjectURL(v.blob); else e.missing = true; changed(); })
    .catch(() => { e.missing = true; changed(); });
  return e;
}
/** Palaižot: pārbauda, vai visu jautājumu faili ir šajā pārlūkā */
export function loadMedia(){ allMedia().forEach(m => entry(m.id)); }
/** Faila adrese (blob:) attēlam / melodijai; null, kamēr ielādē vai ja faila nav */
export const mediaUrl = m => m ? entry(m.id).url : null;
/** Faila šajā pārlūkā nav (piem., jautājumi ielādēti no faila citā datorā) */
export const mediaMissing = m => !!m && entry(m.id).missing;

/** 'img' | 'audio' | null pēc faila tipa / nosaukuma */
export function fileKind(f){
  if (/^image\//.test(f.type) || /\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(f.name)) return 'img';
  if (/^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|oga|flac)$/i.test(f.name)) return 'audio';
  return null;
}
/** Pārbaude pirms saglabāšanas: latviskā kļūdas atslēga (tulko zvanītājs) vai null */
export function fileProblem(f, kind){
  if (!kind) return tk('Der attēls (JPG, PNG…) vai audio fails (MP3, M4A…).');
  if (kind === 'img' && f.size > MAX_IMAGE_BYTES) return tk('Attēls ir pārāk liels (max 15 MB).');
  if (kind === 'audio' && f.size > MAX_SONG_BYTES) return tk('Fails ir pārāk liels (max 60 MB).');
  return null;
}
/** Pievieno / nomaina jautājuma attēlu vai melodiju */
export async function setMedia(q, file, kind){
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  await idbPut(dbKey(id), {name: file.name, blob: file});
  const old = mediaOf(q);
  q[3] = kind === 'audio' ? {type: 'audio', id, name: file.name, start: 0, dur: CLIP_SEC} : {type: 'img', id, name: file.name};
  if (old) dropFile(old.id);
  entry(id);
}
/** Noņem jautājuma attēlu / melodiju (fails tiek izdzēsts no pārlūka) */
export function removeMedia(q){
  const m = mediaOf(q);
  q.length = 3;
  if (m) dropFile(m.id);
}
/** Dzēšot jautājumu / tēmu – izdzēš arī tā failus */
export function dropMediaOf(qs){ qs.map(mediaOf).filter(Boolean).forEach(m => dropFile(m.id)); }
function dropFile(id){
  if (allMedia().some(m => m.id === id)) return;     // vēl izmanto cits jautājums
  const e = files.get(id);
  if (e && e.url) URL.revokeObjectURL(e.url);
  files.delete(id);
  idbPut(dbKey(id), null).catch(() => {});
}
/** Melodijas fragments: sākums un ilgums sekundēs (ierobežoti) */
export function clipRange(m){
  const start = Math.max(0, +m.start || 0), dur = Math.min(CLIP_MAX_SEC, Math.max(1, +m.dur || CLIP_SEC));
  return {start, end: start + dur, dur};
}

/* ---------- melodijas atskaņošana (HTMLAudioElement – lieli faili netiek atkodēti atmiņā) ---------- */
const clip = {el: null, token: null, id: null, start: 0, end: 0, preview: false};   // id – kura faila fragments ielādēts
function el(){
  if (clip.el) return clip.el;
  const a = clip.el = new Audio();
  a.preload = 'auto';
  a.addEventListener('timeupdate', () => { if (a.currentTime >= endOf(a) - 0.05 && !a.paused){ a.pause(); st.G.replay = false; clipDone(); } });
  a.addEventListener('ended', () => { st.G.replay = false; clipDone(); changed(); });   // fails īsāks par fragmentu – nospēlēts, pa apli neskan
  a.addEventListener('play', changed);
  a.addEventListener('pause', changed);
  return a;
}
/** Jautājuma melodija nospēlēta, bet pogas vēl bloķētas (fragments īsāks par H.delay) – atver tās uzreiz, lai nav klusuma (K-14) */
function clipDone(){
  if (!clip.preview && clip.token === st.G.clip && st.G.phase === 'reading' && !st.G.splash && st.view === 'game') openBuzzers();
}
/** Fragmenta beigas, bet ne tālāk par faila beigām */
const endOf = a => Math.min(clip.end, Number.isFinite(a.duration) ? a.duration : Infinity);
/** Fragmenta sākums; ja tas ir aiz faila beigām – no faila sākuma */
const startOf = a => Number.isFinite(a.duration) && clip.start >= a.duration ? 0 : clip.start;
function seek(a, sec){
  if (a.readyState >= 1) a.currentTime = sec;
  else a.addEventListener('loadedmetadata', () => { a.currentTime = sec; }, {once: true});
}
const play = a => { const p = a.play(); if (p) p.catch(() => {}); };
export const clipPlaying = () => !!clip.el && !clip.el.paused;
/** Vai skan tieši šī melodija (iestatījumu pogai „⏹ Apturēt” – tikai pie tās, kas skan) */
export const clipPlayingOf = m => !!m && clip.id === m.id && clipPlaying();

/** Melodijas jautājums uz TV: atbilstoši fāzei skan vai apstājas. Izsauc pēc katras stāvokļa maiņas (render.js refresh). */
export function syncClip(){
  if (clip.preview && st.view === 'setup') return;          // iestatījumos klausās fragmentu
  const G = st.G, m = G.c != null && G.tb == null ? mediaOf(curQ()) : null;
  const url = m && m.type === 'audio' ? mediaUrl(m) : null;
  if (!url || st.view !== 'game' || G.phase === 'board' || st.fin){ stopClip(); return; }
  const a = el();
  if (clip.token !== G.clip){                                // jauns jautājums – fragments no sākuma
    const r = clipRange(m);
    clip.token = G.clip; clip.id = m.id; clip.preview = false; clip.start = r.start; clip.end = r.end;
    a.src = url; seek(a, r.start);
    a.addEventListener('loadedmetadata', () => { if (clip.start >= a.duration) a.currentTime = 0; }, {once: true});
  }
  const want = !G.splash && (G.phase === 'reading' || G.phase === 'open' || (G.phase === 'answering' && G.bonus) || G.replay);   // skan jau, kamēr pogas bloķētas
  if (want && !a.ended && a.currentTime < endOf(a) - 0.05) play(a); else if (!a.paused) a.pause();
}
/** „🔁 Vēlreiz” (R): fragments no sākuma, arī kamēr komanda atbild vai atbilde parādīta */
export function replayClip(){
  const G = st.G, m = mediaOf(curQ());
  if (!m || m.type !== 'audio' || G.phase === 'board' || G.tb != null || !clip.el || clip.token !== G.clip) return false;
  G.replay = true;
  seek(clip.el, startOf(clip.el));
  play(clip.el);
  return true;
}
export function stopClip(){
  clip.token = null; clip.id = null; clip.preview = false;
  if (clip.el && !clip.el.paused) clip.el.pause();
}
/** Aptur melodiju tikai tad, ja skan tieši šis fails (noņemot citu failu, skanošā turpinās) */
export function stopClipOf(m){ if (m && clip.id === m.id) stopClip(); }
/** Iestatījumos: noklausīties fragmentu */
export function previewClip(m){
  const url = mediaUrl(m);
  if (!url) return;
  const a = el(), r = clipRange(m);
  clip.token = null; clip.id = m.id; clip.preview = true; clip.start = r.start; clip.end = r.end;
  a.src = url; seek(a, r.start); play(a);
}
