/* TV / vadītājs (?host): palaišana */
import { H, st, save, gameInProgress } from './state.js';
import { applyTheme } from '../lib/theme.js';
import { onAudio, loadSong, unlockAudioOnInteraction } from './audio.js';
import { startPeer, broadcast, initPresenterChannel } from './network.js';
import { installKeyboard } from './controls.js';
import { refresh } from './render.js';
import { renderSetup } from './views/setup.js';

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
  if (gameInProgress()) st.askNew = 'resume';
  renderSetup();
  startPeer();
  initPresenterChannel();
}
