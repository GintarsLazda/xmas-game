/* Sākumlapa (adrese bez parametriem): apraksts un „▶ Sākt spēli”.
   Datorā poga uzreiz atver spēli (?host). Telefonā / planšetē – izvēle: dalībnieks (skenē QR ar kameru lapā) vai vadītājs.
   Jautājumi glabājas vadītāja pārlūkā, tāpēc ierīce, kas atver ?host, redz tikai savus piemēra jautājumus. */
import { h, mount } from './lib/dom.js';
import { brandEl } from './lib/theme.js';
import { helpUrl, baseUrl, withTestServer } from './lib/util.js';
import { t, onLangChange, langSwitch } from './lib/i18n.js';
import { startScan, joinLink } from './scan.js';

const touch = () => matchMedia('(pointer: coarse)').matches;
const goHost = () => location.assign(withTestServer(baseUrl() + '?host'));

export function landingMain(){
  let view = 'home', stopScan = null, scanErr = '', badCode = false, gen = 0;   // gen: katrs zīmējums – sava kamera
  const stop = () => { if (stopScan) stopScan(); stopScan = null; };
  const show = v => { stop(); view = v; scanErr = ''; badCode = false; draw(); };

  function home(){
    return [
      brandEl('72px'),
      h('p', {class:'tagline', text:t('Viktorīna draugiem un ģimenei – telefoni kļūst par pogām.').replace(' – ', '\u00a0– ')}),
      h('button', {class:'gold hostbtn', onclick: () => touch() ? show('choose') : goHost()}, '▶ ' + t('Sākt spēli')),
      touch() ? null : h('div', {class:'msg', text:t('Komanda? Noskenē QR kodu uz lielā ekrāna.')}),   // telefonā – „Sākt spēli” → „Esmu dalībnieks”
    ];
  }

  function choose(){
    return [
      brandEl('48px'),
      h('h2', {text:t('Kā tu spēlēsi?')}),
      h('div', {class:'choice'},
        h('button', {class:'gold', onclick: () => show('scan')},
          h('b', {text:'📷 ' + t('Esmu dalībnieks')}), h('small', {text:t('Noskenēšu QR kodu uz lielā ekrāna')})),
        h('button', {onclick: goHost},
          h('b', {text:'🎮 ' + t('Vadīšu spēli šajā telefonā')}), h('small', {text:t('Parasti spēli vada datorā, kas pieslēgts TV')}))),
      h('button', {class:'back', onclick: () => show('home')}, t('← Atpakaļ')),
    ];
  }

  function scan(){
    const video = h('video', {class:'scanvideo', autoplay:true, muted:true, playsinline:true});
    const status = h('div', {class:'scanstatus' + (scanErr || badCode ? ' err' : ''),
      text: scanErr || (badCode ? t('Šis QR kods nav no spēles „Kurš zina?”. Noskenē kodu uz lielā ekrāna.') : '')});
    const my = gen;
    if (!scanErr){
      startScan(video, text => {
        const link = joinLink(text);
        if (link){ stop(); location.assign(link); }
        else if (!badCode){ badCode = true; status.className = 'scanstatus err';
          status.textContent = t('Šis QR kods nav no spēles „Kurš zina?”. Noskenē kodu uz lielā ekrāna.'); }
      }).then(s => { if (my === gen && view === 'scan') stopScan = s; else s(); }, e => {
        if (my !== gen || view !== 'scan') return;
        scanErr = e.name === 'NotAllowedError' || e.name === 'SecurityError'
          ? t('Nav atļaujas izmantot kameru. Atļauj to pārlūka iestatījumos vai noskenē kodu ar telefona kameras lietotni.')
          : t('Neizdevās atvērt kameru. Noskenē kodu ar telefona kameras lietotni.');
        draw();
      });
    }
    return [
      h('h2', {text:t('Pavērs kameru pret QR kodu uz lielā ekrāna')}),
      scanErr ? h('div', {class:'scanbox off', text:'📷'}) : h('div', {class:'scanbox'}, video, h('i', {class:'scanframe'})),
      status,
      h('button', {class:'back', onclick: () => show('choose')}, t('← Atpakaļ')),
    ];
  }

  function draw(){
    stop(); gen++;
    const body = view === 'scan' ? scan() : view === 'choose' ? choose() : home();
    mount(h('div', {class:'ph landing', style:'justify-content:center;gap:22px'},
      ...body,
      view === 'home' ? h('a', {class:'helplink', href: helpUrl()}, t('📖 Instrukcija – kā spēlēt')) : null,
      langSwitch()));
  }
  draw(); onLangChange(draw);
}
