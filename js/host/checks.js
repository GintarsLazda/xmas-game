/* Pārbaudes pirms spēles sākuma („▶ Uz spēli”): ko vadītājs varētu būt aizmirsis.
   Atgriež sarakstu [{key, vars, block?}] – key ir latviskais teksts (tk), ko tulko, rādot. block = spēli sākt nevar. */
import { H, playableCount, hasQuestion, mediaOf, roundCount, roundCats, isBlank } from './state.js';
import { mediaMissing } from './media.js';
import { MAX_CATS } from '../config.js';
import { tiebreakQuestions } from './tiebreak.js';
import { t, tk } from '../lib/i18n.js';

const filled = s => !!String(s ?? '').trim();

export function preflight(){
  const out = [], add = (key, vars, block) => out.push({key, vars, block: !!block});
  const playable = playableCount();
  if (!playable) add(tk('Nav neviena jautājuma – ieraksti vismaz vienu.'), {}, true);
  if (H.teams.length === 1) add(tk('Pieteikusies tikai 1 komanda – sacensībām vajag vismaz 2.'));
  const rc = roundCount();
  for (let rd = 0; rd < rc; rd++){
    const cis = roundCats(rd), n = cis.reduce((s, ci) => s + H.cats[ci].qs.filter(q => !isBlank(q)).length, 0);
    if (cis.length > MAX_CATS) add(rc > 1 ? tk('{r}. raundā ir {n} tēmas – ne vairāk kā {max}, citādi tabula uz TV būs pārāk šaura.') : tk('Tēmu ir {n} – ne vairāk kā {max}, citādi tabula uz TV būs pārāk šaura.'), {r: rd + 1, n: cis.length, max: MAX_CATS});
    if (rc > 1 && playable && !n) add(tk('{r}. raundā nav neviena jautājuma – tas tiks izlaists.'), {r: rd + 1});
    else if (rc > 1 && H.doubleOn && n && H.doubleN > n) add(tk('{r}. raundā ir tikai {n} jautājumi – dubulto tajā būs {n}.'), {r: rd + 1, n});
  }
  // nav neviena jautājuma (piem., jaunas spēles tukšā veidne) – tēmu brīdinājumi to tikai atkārtotu
  if (playable) H.cats.forEach((c, ci) => {
    const cat = filled(c.name) ? c.name.trim() : t('Nr. {n}', {n: ci + 1});
    if (!filled(c.name)) add(tk('Tēmai Nr. {n} nav nosaukuma.'), {n: ci + 1});
    if (!c.qs.some(hasQuestion)){ add(tk('Tēmā „{cat}” nav neviena jautājuma – tabulā būs tukša kolonna.'), {cat}); return; }
    c.qs.forEach(q => {
      if (hasQuestion(q) && !filled(q[2])) add(tk('„{cat}” {v}: nav atbildes.'), {cat, v: q[0]});
      else if (!hasQuestion(q)) add(tk('„{cat}” {v}: nav jautājuma – tabulā būs pelēks.'), {cat, v: q[0]});
      const m = mediaOf(q);
      if (m && mediaMissing(m)) add(m.type === 'img' ? tk('„{cat}” {v}: attēla fails nav šajā pārlūkā – pievieno to vēlreiz.') : tk('„{cat}” {v}: melodijas fails nav šajā pārlūkā – pievieno to vēlreiz.'), {cat, v: q[0]});
    });
  });
  if (rc === 1 && H.doubleOn && playable && H.doubleN > playableCount()) add(tk('Dubulto jautājumu ({n}) ir vairāk nekā jautājumu ({of}) – būs {of}.'), {n: H.doubleN, of: playableCount()});
  if (H.qDirty) add(tk('Jautājumi mainīti, bet nav saglabāti failā (⬇ Saglabāt failā).'));
  const tb = tiebreakQuestions();
  if (!tb.length) add(tk('Nav neviena izšķirošā jautājuma – ja 1. vietā būs neizšķirts, uzreiz būs kopīga 1. vieta.'));
  tb.forEach((q, i) => { if (!filled(q[1])) add(tk('Izšķirošajam jautājumam Nr. {n} nav atbildes.'), {n: i + 1}); });
  return out;
}
