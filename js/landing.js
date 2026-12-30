/* Sākumlapa (adrese bez parametriem): apraksts un „▶ Sākt spēli”.
   Datorā poga uzreiz atver spēli (?host). Telefonā / planšetē – izvēle: dalībnieks (skenē komandu QR ar kameru lapā)
   vai vadītājs (spēle ir datorā, telefons kļūst par pulti – skenē pults QR no datora Iestatījumiem).
   Jautājumi glabājas vadītāja pārlūkā, tāpēc ierīce, kas atver ?host, redz tikai savu tukšo spēli. */
import { h, mount } from './lib/dom.js';
import { brandEl } from './lib/theme.js';
import { helpUrl, baseUrl, withTestServer } from './lib/util.js';
import { t, onLangChange, langSwitch } from './lib/i18n.js';
import { startScan, joinLink } from './scan.js';

const touch = () => matchMedia('(pointer: coarse)').matches;
const goHost = () => location.assign(withTestServer(baseUrl() + '?host'));

export function landingMain(){
  let view = 'home', stopScan = null, scanErr = '', badCode = '', gen = 0;   // gen: katrs zīmējums – sava kamera; badCode – kļūdas teksts
  const stop = () => { if (stopScan) stopScan(); stopScan = null; };
  const show = v => { stop(); view = v; scanErr = ''; badCode = ''; draw(); };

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
        h('button', {onclick: () => show('remote')},
          h('b', {text:'🎛 ' + t('Esmu vadītājs, spēle ir datorā')}), h('small', {text:t('Šis telefons būs pults: redzēšu atbildes')}))),
      h('button', {class:'back', onclick: () => show('home')}, t('← Atpakaļ')),
    ];
  }

  /** Kamera lapā. remote: gaida vadītāja pults kodu (saite ar &k=) – komandu kodu neatver, bet pasaka, kur ir pults kods */
  function scan(remote){
    const video = h('video', {class:'scanvideo', autoplay:true, muted:true, playsinline:true});
    const status = h('div', {class:'scanstatus' + (scanErr || badCode ? ' err' : ''), text: scanErr || badCode});
    const my = gen, mine = () => my === gen && view === (remote ? 'remote' : 'scan');
    if (!scanErr){
      startScan(video, text => {
        const link = joinLink(text);
        const err = !link ? t('Šis QR kods nav no spēles „Kurš zina?”. Noskenē kodu uz lielā ekrāna.')
          : remote && !new URL(link).searchParams.get('k') ? t('Šis ir komandu QR kods. Vajag pults kodu – kā to atrast, rakstīts augstāk.')
          : '';
        if (!err){ stop(); location.assign(link); }
        else if (badCode !== err){ badCode = err; status.className = 'scanstatus err'; status.textContent = err; }
      }).then(s => { if (mine()) stopScan = s; else s(); }, e => {
        if (!mine()) return;
        scanErr = e.name === 'NotAllowedError' || e.name === 'SecurityError'
          ? t('Nav atļaujas izmantot kameru. Atļauj to pārlūka iestatījumos vai noskenē kodu ar telefona kameras lietotni.')
          : t('Neizdevās atvērt kameru. Noskenē kodu ar telefona kameras lietotni.');
        draw();
      });
    }
    return [
      h('h2', {text: remote ? t('Pavērs kameru pret pults QR kodu datorā') : t('Pavērs kameru pret QR kodu uz lielā ekrāna')}),
      remote ? h('p', {class:'scanhint', text:t('Datorā spēles Iestatījumos atrodi sadaļu „Vadītāja pults” un spied „Rādīt QR kodu”. Rādi to tikai sev – ar to redz atbildes.')}) : null,
      scanErr ? h('div', {class:'scanbox off', text:'📷'}) : h('div', {class:'scanbox'}, video, h('i', {class:'scanframe'})),
      status,
      h('button', {class:'back', onclick: () => show('choose')}, t('← Atpakaļ')),
    ];
  }

  function draw(){
    stop(); gen++;
    const body = view === 'scan' || view === 'remote' ? scan(view === 'remote') : view === 'choose' ? choose() : home();
    mount(h('div', {class:'ph landing'},
      ...body,
      view === 'home' ? h('a', {class:'helplink', href: helpUrl()}, t('📖 Instrukcija – kā spēlēt')) : null,
      langSwitch()));
  }
  draw(); onLangChange(draw);
}
