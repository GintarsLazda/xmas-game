/* Tukša adrese citā ierīcē (piem., telefonā): nerāda jautājumus, tikai aicina noskenēt QR */
import { h, mount } from './lib/dom.js';

export function landingMain(){
  mount(h('div', {class:'ph', style:'justify-content:center;gap:18px'},
    h('div', {style:'font-size:72px', text:'🎄'}),
    h('h1', {style:'color:var(--gold);margin:0', text:'Ziemassvētku spēle'}),
    h('div', {class:'msg', text:'Lai pievienotos, noskenē QR kodu uz lielā ekrāna.'})));
}
