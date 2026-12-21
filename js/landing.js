/* Tukša adrese citā ierīcē (piem., telefonā): nerāda jautājumus, tikai aicina noskenēt QR */
import { h, mount } from './lib/dom.js';
import { brandEl } from './lib/theme.js';
import { helpUrl } from './lib/util.js';
import { t, onLangChange, langSwitch } from './lib/i18n.js';

export function landingMain(){
  const draw = () => mount(h('div', {class:'ph', style:'justify-content:center;gap:18px'},
    brandEl('64px'),
    h('div', {class:'msg', text:t('Lai pievienotos, noskenē QR kodu uz lielā ekrāna.')}),
    h('a', {class:'helplink', href: helpUrl()}, t('📖 Instrukcija – kā spēlēt')),
    langSwitch()));
  draw(); onLangChange(draw);
}
