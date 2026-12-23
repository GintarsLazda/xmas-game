/* Ieejas punkts: izvēlas režīmu pēc adreses. Katrs režīms ielādē tikai savu kodu
   (telefons neielādē vadītāja kodu un datus). */
import { h, mount } from './lib/dom.js';
import { params } from './lib/util.js';
import { STORAGE } from './config.js';
import { brandEl, applyTheme } from './lib/theme.js';
import { lsGet } from './lib/storage.js';
import { t, onLangChange, langSwitch } from './lib/i18n.js';

async function main(){
  if (params.has('help')){
    (await import('./help.js')).helpMain();
  } else if (params.has('inactive')){
    // šī cilne apturēta, jo spēle atvērta citā cilnē / logā; izskats – tas pats, kas spēlē
    const host = lsGet(STORAGE.host, null);
    applyTheme(host && host.theme);
    const draw = () => mount(h('div', {class:'ph', style:'justify-content:center;gap:18px'},
      brandEl('56px'),
      h('div', {class:'msg', text:t('Spēle ir atvērta citā cilnē vai logā – šī cilne ir apturēta.')}),
      h('button', {class:'gold', onclick: () => location.replace(location.pathname + '?host')}, t('Spēlēt šajā cilnē')),
      langSwitch()));
    draw(); onLangChange(draw);
  } else if (params.get('presenter')){
    (await import('./remote.js')).remoteMain(null, null, true);
  } else if (typeof window.Peer !== 'function'){
    mount(h('div', {class:'setup'}, h('h2', {text:t('Neizdevās ielādēt savienojuma bibliotēku')}),
      h('p', {text:t('Pārbaudi interneta savienojumu un pārlādē lapu.')})));
  } else if (params.get('join')){
    if (params.get('k')) (await import('./remote.js')).remoteMain(params.get('join'), params.get('k'));
    else (await import('./player.js')).playerMain(params.get('join'));
  } else if (params.has('host') || (localStorage.getItem(STORAGE.host) != null && !matchMedia('(pointer: coarse)').matches)){
    // vadītāja režīms: ar ?host vai datorā, kur spēle jau ir iestatīta (vadītāja dators).
    // Telefonā / planšetē tukšā adrese vienmēr rāda sākumlapu – nejauša „Vadīšu spēli” neieslēdz to uz visiem laikiem
    (await import('./host/index.js')).hostMain();
  } else {
    (await import('./landing.js')).landingMain();
  }
}
main();
