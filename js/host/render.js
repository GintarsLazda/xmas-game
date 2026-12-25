/* Kurš TV ekrāns redzams un pāreja starp tiem */
import { H, st, isOnline } from './state.js';
import { resumeAudio, stopSongPreview } from './audio.js';
import { broadcast, presenterAvailable } from './network.js';
import { maybeDraw, topUpDoubles } from './draw.js';
import { renderGame } from './views/board.js';
import { renderSetup, renderSetupStatus } from './views/setup.js';
import { presenterUrl } from './links.js';
import { t } from '../lib/i18n.js';
import { preflight } from './checks.js';
import { stopBtnTest } from './teams.js';
import { syncClip, stopClip } from './media.js';

/** Pārzīmē pašreizējo ekrānu. Iestatījumos – tikai statusu un komandu sarakstu (lai nepazūd teksts, ko vadītājs raksta). */
export function refresh(){ syncClip(); if (st.view === 'game') renderGame(); else renderSetupStatus(); }

/** „▶ Uz spēli”: pirms spēles sākuma – pārbaudes (ja kas atrasts, iestatījumos logs ar sarakstu); tad spēle */
export function startGame(){
  resumeAudio();
  if (!H.drawn){ const p = preflight(); if (p.length){ st.preflight = p; renderSetup(); return; } }
  goGame();
}
/** Uz spēli bez pārbaudēm: ja visas komandas savienotas – izloze, citādi vispirms QR logs */
export function goGame(){
  if (st.view === 'setup'){ stopClip(); stopSongPreview(); st.preview = null; }   // iestatījumu paraugi (melodija / uzvaras dziesma) spēlē neskan
  st.preflight = null; stopBtnTest();
  st.view = 'game';
  topUpDoubles();   // iestatījumos pēc izlozes pievienots raunds / tēma – arī tur dubultie
  if (!H.teams.length || !H.teams.every(isOnline)) st.showJoin = true;
  broadcast(); renderGame();
  if (!st.showJoin) maybeDraw();
}
export function showSetup(){ st.view = 'setup'; st.preview = null; stopClip(); broadcast(); renderSetup(); }
export function openJoin(){ st.showJoin = true; broadcast(); renderGame(); }
/** „Aiziet!” QR logā – spēle sākas (telefoni kļūst par pogām) */
export function closeJoin(){
  if (H.teams.length === 1 && !H.drawn && !confirm(t('Pieteikusies tikai 1 komanda – sacensībām vajag vismaz 2. Sākt tik un tā?'))) return;
  stopBtnTest(); st.showJoin = false; broadcast(); renderGame(); maybeDraw();
}
/** „← Atpakaļ” / Esc QR logā: pirms spēles sākuma – uz iestatījumiem (valoda, izskats…), spēles laikā – uz tabulu */
export function backFromJoin(){
  st.showJoin = false;
  if (!H.drawn) showSetup(); else { broadcast(); renderGame(); }
}

export function openPresenter(){
  if (!presenterAvailable()){ alert(t('Šis pārlūks neatbalsta vadītāja logu – izmanto vadītāja pulti telefonā.')); return; }
  const w = window.open(presenterUrl(), 'xmasPresenter', 'width=760,height=860');
  if (w) w.focus();
}
