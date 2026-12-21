import { partyEmoji } from './theme.js';

/* DOM palīgfunkcijas. Lietotāja dati vienmēr tiek likti kā teksts (textContent), nekad kā HTML. */

/** h('div', {class, style, text, onclick, …}, ...bērni) → elements */
export function h(tag, props, ...kids){
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)){
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()){
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Aizstāj visu #app saturu */
export function mount(...nodes){ document.getElementById('app').replaceChildren(...nodes.flat().filter(Boolean)); }

/** QR kods kā SVG (vienīgais HTML, ko liekam ar innerHTML – to ģenerē bibliotēka) */
export function qrSvg(text, cell){
  if (typeof window.qrcode !== 'function') return h('div', {style:'color:#000;padding:20px', text:'QR —'});
  const q = window.qrcode(0, 'M'); q.addData(text); q.make();
  const d = h('div', {class:'qr' + (cell && cell < 5 ? ' small' : '')});
  d.innerHTML = q.createSvgTag({cellSize: cell || 6, margin: 2});
  return d;
}

/** Krītošas konfeti emocijzīmes */
export function confetti(container, {count = 40, loop = false, emoji = partyEmoji()} = {}){
  for (let i = 0; i < count; i++){
    const dur = loop ? 3 + Math.random()*4 : 2.5 + Math.random()*3;
    const delay = loop ? -Math.random()*6 : Math.random()*1.5;
    container.append(h('span', {class:'confetti' + (loop ? ' loop' : ''), text: emoji[i % emoji.length],
      style:`left:${Math.random()*100}vw;animation-duration:${dur}s;animation-delay:${delay}s`}));
  }
  return container;
}

/** Vai fokuss ir teksta laukā (tad taustiņu saīsnes neizpilda) */
export const isTyping = e => !!(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName));

/** Taimera beigu brīdis šajā ierīcē – aprēķina vienreiz, saņemot stāvokli (pārzīmējot laiks neatsākas no jauna) */
export function stampClock(S){ if (S && S.clock) S.clock.end = Date.now() + S.clock.left; }

/** Atbildes taimeris: skaitlis + josla, kas sarūk. left – atlikušās ms (pēc stāvokļa saņemšanas), total – viss laiks ms.
    Atjaunojas pats, kamēr elements ir lapā; pēdējās 3 s – klase „low”, beigās – „up”. */
export function countdownEl(left, total, upText){
  const end = Date.now() + left, num = h('b'), bar = h('i');
  const el = h('div', {class:'atimer'}, num, h('div', {class:'abar'}, bar));
  let seen = false;
  const tick = () => {
    if (el.isConnected) seen = true; else if (seen) return;   // noņemts no lapas – apstājas
    const ms = Math.max(0, end - Date.now());
    num.textContent = ms > 0 ? String(Math.ceil(ms / 1000)) : upText;
    bar.style.width = (total ? 100 * ms / total : 0) + '%';
    el.classList.toggle('low', ms > 0 && ms <= 3000); el.classList.toggle('up', ms <= 0);
    if (ms > 0) setTimeout(tick, 100);
  };
  tick();
  return el;
}
