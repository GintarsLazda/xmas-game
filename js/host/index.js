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
  installKeyboard();
  keepScreenOn();
  // valoda – tikai šim datoram (telefoniem katram sava); pārzīmē pašreizējo ekrānu
  onLangChange(() => st.view === 'game' ? renderGame() : renderSetup());
  if (gameInProgress()) st.askNew = 'resume';
  renderSetup();
  startPeer();
  initPresenterChannel();
}
