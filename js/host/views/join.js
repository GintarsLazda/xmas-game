/* TV QR logs: komandas noskenē un piesakās; redzams, kuras ir gatavas */
import { h, qrSvg } from '../../lib/dom.js';
import { H, isOnline } from '../state.js';
import { joinUrl } from '../links.js';
import { closeJoin } from '../render.js';

export function joinEl(){
  const url = joinUrl();
  const list = h('div', {class:'joinlist'},
    h('h2', {text:`Komandas (${H.teams.length})`}),
    H.teams.length
      ? H.teams.map(t => h('div', {style:'--c:' + t.color},
          (isOnline(t) ? '✅ ' : '⚪ ') + t.name + ' ',
          h('span', {class:'st', text: isOnline(t) ? '– gatavi, gaida' : '– nav savienojuma'})))
      : h('div', {class:'muted', style:'border:0;background:none', text:'Vēl neviena komanda nav pieteikusies…'}));
  return h('div', {class:'overlay'}, h('div', {style:'display:flex;flex-direction:column;align-items:center;gap:18px'},
    h('h1', {style:'color:var(--accent)', text:'Noskenē ar telefonu un ievadi komandas nosaukumu'}),
    h('div', {class:'joinbox'}, qrSvg(url, 7), list),
    h('div', {class:'url', text:url}),
    h('button', {class:'gold', disabled: !H.teams.length, onclick: closeJoin}, 'Aiziet! →')));
}
