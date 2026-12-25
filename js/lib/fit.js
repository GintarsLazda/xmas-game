/* Tēmu virsraksti šaurās kolonnās (TV tabula, vadītājs telefonā, pults): vārdus nepārrauj vidū.
   Visiem virsrakstiem viens burtu izmērs – lielākais, ar kuru ietilpst visi (ne mazāks par min).
   Ja vārds neietilpst – pārnes pa zilbēm ar defisi („Zie-mass-vēt-ku”); tikai pēc tam pārrauj (.squeeze). */
const VOWEL = /[aeiouyāēīōūаеёиоуыэюяіїєAEIOUYĀĒĪŌŪАЕЁИОУЫЭЮЯІЇЄ]/;
const LETTER = /\p{L}/u;

/** Mīkstās defises (U+00AD) vārdā pirms līdzskaņa, kam seko patskanis (Zie·mass·vēt·ku); abās pusēs vismaz 2 burti un patskanis. */
export function syllables(word){
  const ch = [...word];
  let out = '';
  ch.forEach((c, i) => {
    const left = ch.slice(0, i), right = ch.slice(i);
    if (i >= 2 && right.length >= 2 && !VOWEL.test(c) && LETTER.test(c) && VOWEL.test(ch[i+1] || '')
        && left.some(x => VOWEL.test(x)) && LETTER.test(ch[i-1])) out += '\u00AD';
    out += c;
  });
  return out;
}

/** Teksts vienā rindā (komandas nosaukums kartītē): burti mazāki, līdz ietilpst, bet ne mazāki par min (px);
    ja arī tad neietilpst – klase .wrap (CSS ļauj pārnest). */
export function fitLine(els, {min = 14} = {}){
  const over = e => e.scrollWidth > e.clientWidth + 1;
  for (const e of els){
    e.style.fontSize = ''; e.classList.remove('wrap');
    for (let px = Math.round(parseFloat(getComputedStyle(e).fontSize)); px > min && over(e); px--) e.style.fontSize = (px - 1) + 'px';
    if (over(e)) e.classList.add('wrap');
  }
}

/** spans – virsrakstu elementi (jau lapā). min – mazākais burtu izmērs (px); hyph – zem šī izmēra drīkst pārnest pa zilbēm, ja tad burti lielāki. */
export function fitTitles(spans, {min = 9, hyph = 12} = {}){
  spans = [...spans];
  if (!spans.length) return;
  const name = s => (s.dataset.name ??= s.textContent);
  const setText = (s, hy) => { s.textContent = hy ? name(s).split(' ').map(syllables).join(' ') : name(s); };
  const over = s => s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1;
  spans.forEach(s => { setText(s, false); s.style.fontSize = ''; s.classList.remove('squeeze'); });
  const base = Math.round(parseFloat(getComputedStyle(spans[0]).fontSize));
  const largest = s => { for (let px = base; px >= min; px--){ s.style.fontSize = px + 'px'; if (!over(s)) return px; } return min; };
  // katram virsrakstam – lielākais izmērs (ar defisēm tikai tad, ja bez tām būtu sīki)
  const best = s => {
    setText(s, false); const p = largest(s);
    if (p >= hyph) return p;
    setText(s, true); const q = largest(s);
    return Math.max(p, q);
  };
  const size = Math.min(...spans.map(best));
  spans.forEach(s => {
    setText(s, false);
    s.style.fontSize = size >= base ? '' : size + 'px';
    if (over(s)){ setText(s, true); if (over(s)) s.classList.add('squeeze'); }
  });
}
