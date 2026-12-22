/* TV / vadītājs (?host): palaišana */
import { H, st, save, gameInProgress } from './state.js';
import { applyTheme } from '../lib/theme.js';
import { onAudio, loadSong, unlockAudioOnInteraction } from './audio.js';
import { startPeer, broadcast, initPresenterChannel } from './network.js';
import { installKeyboard } from './controls.js';
import { refresh } from './render.js';
import { renderSetup } from './views/setup.js';
import { renderGame } from './views/board.js';
import { onLangChange } from '../lib/i18n.js';
import { loadMedia, onMedia } from './media.js';

/** Datora (TV) ekrāns neaizmieg spēles laikā – citādi telefoni atvienojas. Pēc cilnes paslēpšanas pārlūks to atlaiž, tāpēc pieprasa atkal. */
function keepScreenOn(){
  let lock = null;
  const ask = async () => {
    try{ if ('wakeLock' in navigator && document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); }catch(e){}
  };
  document.addEventListener('visibilitychange', ask);
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, ask, true));
  ask();
}

/** Vadītājs raksta teksta laukā (failu izvēle / ķeksīši neskaitās) */
const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(file|checkbox|radio|color|button)$/.test(a.type))); };

export function hostMain(){
  applyTheme(H.theme);
  save();                       // jauns peerId / pults atslēga paliek pēc pārlādes
  unlockAudioOnInteraction();
  onAudio({
    state:   () => { broadcast(); refresh(); },                         // skaņa ieslēgta / bloķēta
    song:    () => { if (st.view === 'setup') renderSetup(); broadcast(); },   // dziesma ielādēta / noņemta
    playing: broadcast,                                                 // dziesma sāk / beidz skanēt
  });
  loadSong();
  // attēlu / melodiju faili ielādēti vai melodija sāk / beidz skanēt; iestatījumus nepārzīmē, kamēr vadītājs raksta
  onMedia(() => { broadcast(); if (st.view === 'game') refresh(); else if (!typing()) renderSetup(); });
  loadMedia();
  installKeyboard();
  keepScreenOn();
  // valoda – tikai šim datoram (telefoniem katram sava); pārzīmē pašreizējo ekrānu
  onLangChange(() => st.view === 'game' ? renderGame() : renderSetup());
  if (gameInProgress()) st.askNew = 'resume';
  renderSetup();
  startPeer();
  initPresenterChannel();
}
