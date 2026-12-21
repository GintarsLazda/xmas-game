/* Tukša adrese citā ierīcē (piem., telefonā): nerāda jautājumus, tikai aicina noskenēt QR */
import { h, mount } from './lib/dom.js';
import { brandEl } from './lib/theme.js';
import { helpUrl } from './lib/util.js';

export function landingMain(){
  mount(h('div', {class:'ph', style:'justify-content:center;gap:18px'},
    brandEl('64px'),
    h('div', {class:'msg', text:'Lai pievienotos, noskenē QR kodu uz lielā ekrāna.'}),
    h('a', {class:'helplink', href: helpUrl()}, '📖 Instrukcija – kā spēlēt')));
}
