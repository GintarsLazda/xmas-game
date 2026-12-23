/* TV QR logs: komandas noskenē un piesakās; redzams, kuras ir gatavas */
import { h, qrSvg } from '../../lib/dom.js';
import { H, st, isOnline } from '../state.js';
import { testRow } from './setup.js';
import { joinUrl } from '../links.js';
import { closeJoin, backFromJoin } from '../render.js';
import { t } from '../../lib/i18n.js';
import { teamLabel } from '../../lib/util.js';

export function joinEl(){
  const url = joinUrl();
  const list = h('div', {class:'joinlist'},
    h('h2', {text:t('Komandas ({n})', {n: H.teams.length})}),
    H.teams.length
      ? H.teams.map(tm => h('div', {style:'--c:' + tm.color},
          (st.btnTest ? (st.btnTest.pressed.has(tm.id) ? '🔔 ' : '… ') : isOnline(tm) ? '✅ ' : '⚪ ') + teamLabel(tm) + ' ',
          h('span', {class:'st', text: isOnline(tm) ? t('– gatavi, gaida') : t('– nav savienojuma')})))
      : h('div', {class:'muted', style:'border:0;background:none', text:t('Vēl neviena komanda nav pieteikusies…')}));
  return h('div', {class:'overlay'}, h('div', {style:'display:flex;flex-direction:column;align-items:center;gap:18px'},
    h('h1', {style:'color:var(--accent)', text:t('Noskenē ar telefonu un ievadi komandas nosaukumu')}),
    h('div', {class:'joinbox'}, qrSvg(url, 7), list),
    h('div', {class:'url', text:url}),
    H.teams.length ? testRow() : null,
    h('div', {class:'row', style:'justify-content:center'},
      h('button', {onclick: backFromJoin, title:'Esc'}, t('← Atpakaļ')),
      h('button', {class:'gold', disabled: !H.teams.length, onclick: closeJoin}, t('Aiziet! →')))));
}
