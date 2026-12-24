/* Skaņa TV logā: Web Audio konteksts, sintezēti efekti un uzvaras dziesma.
   Pārlūks atļauj skaņu tikai pēc klikšķa šajā logā – konteksts tiek ieslēgts pie pirmā klikšķa/taustiņa,
   un pēc tam skaņa var sākties arī bez klikšķa (no vadītāja loga vai automātiski). */
import { idbGet, idbPut } from '../lib/storage.js';

let audio = null;
let noiseBuf = null;
let listeners = { state(){}, song(){}, playing(){} };

/** state – konteksts ieslēgts/izslēgts; song – dziesmas fails mainījies; playing – dziesma sākās/beidzās */
export function onAudio(handlers){ listeners = {...listeners, ...handlers}; }

export function audioCtx(){
  if (!audio){
    audio = new (window.AudioContext || window.webkitAudioContext)();
    audio.onstatechange = () => listeners.state();
  }
  return audio;
}
export const audioReady = () => !!audio && audio.state === 'running';
export function resumeAudio(){ try{ const c = audioCtx(); if (c.state !== 'running') c.resume(); }catch(e){} }
export function unlockAudioOnInteraction(){ ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, resumeAudio, true)); }

/* ---------- efekti ---------- */
export function tone(freq, t0, dur, type = 'triangle', gain = .25){
  try{
    const c = audioCtx(), o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t0;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(.001, at + dur);
    o.connect(g).connect(c.destination); o.start(at); o.stop(at + dur);
  }catch(e){}
}
/** Troksnis caur joslas filtru – bungas/šķīvis */
export function hit(t0, dur, gain, freq){
  try{
    const c = audioCtx();
    if (!noiseBuf){
      noiseBuf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), at = c.currentTime + t0;
    src.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(.001, at + dur);
    src.connect(f).connect(g).connect(c.destination); src.start(at); src.stop(at + dur);
  }catch(e){}
}
/** Tonis, kura augstums slīd no f0 uz f1 (lāzers, sirēna, „bojing”) */
function sweep(f0, f1, t0, dur, type = 'sine', gain = .25){
  try{
    const c = audioCtx(), o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(.001, at + dur);
    o.connect(g).connect(c.destination); o.start(at); o.stop(at + dur);
  }catch(e){}
}
/** Komandu pogas skaņas (config.js TEAM_SOUNDS) – pašu sintezētas, bez failiem */
const TEAM_SOUND = {
  bell:  () => { tone(784, 0, 1, 'sine', .2); tone(1568, 0, .8, 'sine', .15); tone(2349, 0, .5, 'sine', .08); },
  horn:  () => { tone(392, 0, .18, 'sawtooth', .2); tone(523, .16, .45, 'sawtooth', .2); },
  laser: () => sweep(1500, 180, 0, .35, 'square', .15),
  duck:  () => { sweep(560, 330, 0, .13, 'sawtooth', .22); sweep(560, 330, .17, .18, 'sawtooth', .22); },
  drum:  () => { [0, .13, .26].forEach((t, i) => { tone(i === 2 ? 70 : 95, t, i === 2 ? .35 : .14, 'sine', .5); hit(t, .1, .5, 900); }); },
  xylo:  () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * .07, i === 3 ? .45 : .14, 'triangle', .25)),
  siren: () => { sweep(620, 1150, 0, .25, 'sine', .22); sweep(1150, 620, .25, .3, 'sine', .22); },
  boing: () => sweep(110, 680, 0, .45, 'sine', .3),
};
/** Pēdējā komandas skaņa (testiem) */
export let lastSound = null;
/** Komandas pogas skaņa; nezināmai – parasts pīkstiens */
export function buzzerBeep(sound){
  lastSound = sound;
  (TEAM_SOUND[sound] || (() => tone(440, 0, .45, 'square')))();
}
export const countTick    = last => tone(last ? 880 : 660, 0, .15);
export const doubleFanfare = () => [392, 0, 392, 523, 659, 784, 1047].forEach((f, i) => f && tone(f, i * .12, i === 6 ? 1.1 : .14, 'sawtooth'));
export const awardDing    = () => [784, 988, 1319].forEach((f, i) => tone(f, i * .09, i === 2 ? .7 : .18, 'triangle'));
export const timeUpBuzz   = () => { tone(220, 0, .7, 'sawtooth'); tone(165, 0, .7, 'square'); };
export const drawFanfare  = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .13, i === 3 ? .9 : .25, 'square'));
export const fanfare      = () => [523, 659, 784, 1047, 0, 784, 1047].forEach((f, i) => f && tone(f, i * .16, i >= 5 ? 1 : .3, 'square'));
export function drumroll(sec){
  for (let t = 0; t < sec; t += .055) hit(t, .05, .08 + .35 * (t / sec), 1800);
  hit(sec, 1.4, .6, 4000);   // šķīvis beigās
}

/* ---------- uzvaras dziesma ----------
   Fails ({name, blob}) glabājas tikai šī pārlūka IndexedDB, netiek augšupielādēts. */
const song = { rec: null, ready: null, err: false };
const player = { src: null, gain: null, startedAt: 0, pausedAt: null, token: 0, preview: false };   // preview – iestatījumos „▶ Klausīties”

export function loadSong(){
  idbGet('song').then(v => { if (v && v.blob){ song.rec = v; decodeSong(); listeners.song(); } }).catch(()=>{});
}
export const songInfo = () => ({ name: song.rec ? song.rec.name : null, error: song.err });
export const songPlaying = () => !!player.src;

export function setSongFile(file){
  stopSong(true);
  const rec = {name: file.name, blob: file};
  return idbPut('song', rec).then(() => { song.rec = rec; decodeSong(); listeners.song(); });
}
export function removeSong(){
  stopSong(true);
  return idbPut('song', null).finally(() => { song.rec = null; decodeSong(); listeners.song(); });
}
function decodeSong(){
  song.err = false; song.ready = null;
  if (!song.rec) return;
  song.ready = song.rec.blob.arrayBuffer()
    .then(b => new Promise((res, rej) => audioCtx().decodeAudioData(b, res, rej)))
    .catch(() => { song.err = true; listeners.song(); return null; });
}

/** Atskaņo no startSec. Atgriež false, ja dziesmas nav (tad zvanītājs spēlē fanfaras). preview – paraugs iestatījumos. */
export function playSong(startSec, preview = false){
  if (!song.rec || !song.ready) return false;
  resumeAudio();
  stopSong(true);
  player.preview = preview;
  const token = ++player.token;
  song.ready.then(buf => { if (token !== player.token) return; if (buf) startBuffer(buf, startSec || 0); else fanfare(); });
  return true;
}
function startBuffer(buf, offset){
  try{
    const c = audioCtx(); if (c.state !== 'running') c.resume().catch(()=>{});
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf;
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(1, c.currentTime + 1);   // ieslīdēšana
    src.connect(g).connect(c.destination);
    const off = Math.min(Math.max(0, offset), Math.max(0, buf.duration - 1));
    src.start(0, off);
    Object.assign(player, {src, gain: g, startedAt: c.currentTime - off, pausedAt: null});
    src.onended = () => { if (player.src === src){ player.src = null; listeners.playing(); } };
    listeners.playing();
  }catch(e){ fanfare(); }
}
/** now=true – uzreiz; citādi īsa izslīdēšana */
export function stopSong(now){
  player.token++; player.pausedAt = null; player.preview = false;
  const {src, gain} = player; player.src = null;
  if (!src) return;
  src.onended = null;
  try{
    const c = audioCtx();
    if (now) src.stop();
    else {
      gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setValueAtTime(gain.gain.value, c.currentTime);
      gain.gain.linearRampToValueAtTime(0, c.currentTime + .6); src.stop(c.currentTime + .65);
    }
  }catch(e){}
}
/** Aiztaisot iestatījumus: aptur dziesmas paraugu (rezultātu dziesma turpinās) */
export function stopSongPreview(){ if (player.preview) stopSong(true); }
/** Pauze / turpināt; ja nekas neskan un canStart – sāk no startSec */
export function toggleSong(startSec, canStart){
  resumeAudio();
  if (player.src){ const pos = audioCtx().currentTime - player.startedAt; stopSong(true); player.pausedAt = pos; }
  else if (player.pausedAt != null && song.ready){ const p = player.pausedAt; player.pausedAt = null; song.ready.then(buf => buf && startBuffer(buf, p)); }
  else if (canStart) playSong(startSec);
}
