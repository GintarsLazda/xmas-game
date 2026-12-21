/* Ieejas punkts: izvēlas režīmu pēc adreses. Katrs režīms ielādē tikai savu kodu
   (telefons neielādē vadītāja kodu un datus). */
import { h, mount } from './lib/dom.js';
import { params } from './lib/util.js';
import { STORAGE } from './config.js';

async function main(){
  if (params.get('presenter')){
    (await import('./remote.js')).remoteMain(null, null, true);
  } else if (typeof window.Peer !== 'function'){
    mount(h('div', {class:'setup'}, h('h2', {text:'Neizdevās ielādēt savienojuma bibliotēku'}),
      h('p', {text:'Pārbaudi interneta savienojumu un pārlādē lapu.'})));
  } else if (params.get('join')){
    if (params.get('k')) (await import('./remote.js')).remoteMain(params.get('join'), params.get('k'));
    else (await import('./player.js')).playerMain(params.get('join'));
  } else if (params.has('host') || localStorage.getItem(STORAGE.host) != null){
    // vadītāja režīms: ar ?host vai pārlūkā, kur spēle jau ir iestatīta (Mac)
    (await import('./host/index.js')).hostMain();
  } else {
    (await import('./landing.js')).landingMain();
  }
}
main();
