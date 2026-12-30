/* Iestatījumi (redz tikai vadītājs, pirms spēles): komandas, noteikumi, uzvaras dziesma, pults, jautājumi */
import { h, mount, qrSvg } from '../../lib/dom.js';
import { H, st, save, syncScores, isOnline, gameInProgress, remapAll as moveQuestions, playableCount, mediaOf, hasQuestion, roundCount, roundCats, fixRounds, cleanValue, cleanScore, qValue } from '../state.js';
import { fileKind, fileProblem, setMedia, removeMedia, dropMediaOf, mediaUrl, mediaMissing, previewClip, stopClip, stopClipOf, clipPlayingOf, clipRange, loadMedia } from '../media.js';
import { CLIP_MAX_SEC } from '../../config.js';
import { MAX_NAME, MAX_SONG_BYTES, MAX_QUESTIONS, MAX_CATS, MAX_DOUBLES, MAX_DELAY, MAX_ROUNDS } from '../../config.js';
import { pickDoubles } from '../draw.js';
import { fmtTime, parseTime, helpUrl, cleanName, randomInt } from '../../lib/util.js';
import { songInfo, setSongFile, removeSong, playSong, stopSong, resumeAudio, fanfare } from '../audio.js';
import { broadcast } from '../network.js';
import { removeTeams, resetGame, toggleBtnTest } from '../teams.js';
import { joinUrl, remoteUrl } from '../links.js';
import { changeRemoteKey } from '../network.js';
import { startGame, goGame, openPresenter } from '../render.js';
import { TIEBREAK_MAX } from '../tiebreak.js';
import { brandEl, applyTheme, effectiveTheme, appName } from '../../lib/theme.js';
import { availableThemes, XMAS_UNTIL } from '../../config.js';
import { statusEl } from './board.js';
import { t, tk, langSwitch, inAllLangs, getLang, LANGS } from '../../lib/i18n.js';
import { previewEl, openPreview, fitPreview } from './preview.js';

export function renderSetup(){
  syncScores();
  mount(
    st.askNew ? newGameEl() : st.preflight ? preflightEl() : null,
    h('div', {class:'setup'},
      h('div', {class:'row'},
        h('h1', {style:'flex:1;margin:0', 'aria-label':appName() + ' – ' + t('iestatījumi')}, brandEl('48px')),
        h('span', {id:'setupStatus'}, statusEl()),
        langSwitch()),
      h('div', {class:'row'},
        h('button', {class:'gold', onclick: startGame}, t('▶ Uz spēli')),
        h('button', {class:'presbtn', onclick: openPresenter}, t('🖥 Atvērt vadītāja logu')),
        h('button', {onclick: () => { st.askNew = 'new'; renderSetup(); }}, t('↺ Jauna spēle')),
        h('a', {class:'btn', href: helpUrl(), target:'_blank', rel:'opener'}, t('📖 Instrukcija'))),
      themePanel(),
      h('div', {class:'panel', id:'teamsPanel'}, ...teamsPanelKids()),
      rulesPanel(), songPanel(), remotePanel(), questionsPanel(), tiebreakPanel(),
      h('div', {class:'row'}, h('button', {class:'gold', onclick: startGame}, t('▶ Uz spēli')))),
    previewEl());
  fitPreview();
}

/** Atjauno tikai statusu un komandu sarakstu (telefoni piesakās, kamēr vadītājs ir iestatījumos) */
export function renderSetupStatus(){
  const el = document.getElementById('setupStatus');
  if (el) el.replaceChildren(statusEl());
  // nepārzīmē, ja vadītājs pašlaik raksta komandu sarakstā
  const tp = document.getElementById('teamsPanel');
  if (tp && !tp.contains(document.activeElement)) tp.replaceChildren(...teamsPanelKids().flat().filter(Boolean));   // replaceChildren null pārvērstu tekstā „null”
}

/* ---------- komandas ---------- */
function teamsPanelKids(){
  const url = joinUrl();
  return [
    h('div', {class:'row'}, h('h2', {style:'flex:1', text:t('Komandas ({n})', {n: H.teams.length})}),
      H.teams.length ? h('button', {class:'bad', onclick: () => {
        if (confirm(t('Noņemt visas komandas? Telefoniem būs jāpiesakās no jauna.'))) removeTeams(H.teams.map((_, i) => i));
      }}, t('Noņemt visas')) : null),
    H.teams.length ? testRow() : null,
    h('div', {class:'joinqr'}, qrSvg(url, 4),
      h('div', {style:'flex:1;min-width:220px;display:flex;flex-direction:column;gap:6px'},
        h('b', {style:'font-size:20px;color:var(--accent)', text:t('📱 Komandām: noskenējiet šo QR kodu')}),
        h('div', {text:t('Telefonā ievadiet komandas nosaukumu un spiediet „Gatavi!”. Komanda parādīsies šeit.')}),
        h('div', {class:'url', text:url}))),
    H.teams.length
      ? h('div', {class:'teamrow muted'}, h('span'), h('span', {text:t('Nosaukums')}), h('span', {text:t('Krāsa')}), h('span', {text:t('Punkti')}), h('span'))
      : h('div', {class:'muted', text:t('Vēl neviena komanda nav pieteikusies.')}),
    H.teams.map((tm, i) => h('div', {class:'teamrow'},
      h('span', {class:'tmhead'},
        h('span', {class:'dot ' + (isOnline(tm) ? 'on' : 'off'), title: isOnline(tm) ? t('Telefons pievienots') : t('Nav pievienots')}),
        st.btnTest ? h('span', {class:'tested', title:t('Pogu pārbaude'), text: st.btnTest.pressed.has(tm.id) ? '🔔' : '…'}) : null,
        h('span', {class:'temo', text: tm.emoji || ''})),
      h('input', {value:tm.name, maxlength:MAX_NAME, title:t('Nosaukums'),
        // tukšu vai citas komandas nosaukumu nesaglabā (kā pieteikšanās telefonā); pēc lauka atstāšanas atjauno derīgo
        oninput: e => {
          const v = cleanName(e.target.value, MAX_NAME), dup = H.teams.some((o, j) => j !== i && o.name.toLowerCase() === v.toLowerCase());
          e.target.classList.toggle('invalid', !v || dup);
          e.target.title = !v ? t('Ievadiet komandas nosaukumu') : dup ? t('Šāds nosaukums jau ir – izvēlieties citu') : t('Nosaukums');
          if (v && !dup){ tm.name = v; save(); broadcast(); }
        },
        onchange: e => { e.target.value = tm.name; e.target.classList.remove('invalid'); e.target.title = t('Nosaukums'); }}),
      h('input', {type:'color', title:t('Krāsa'), value:tm.color, oninput: e => { tm.color = e.target.value; save(); broadcast(); }}),
      h('input', {type:'number', title:t('Punkti'), value:H.scores[i] || 0, step:100, oninput: e => { H.scores[i] = cleanScore(e.target.value); st.tbWinner = null; save(); broadcast(); }, onchange: e => { e.target.value = H.scores[i]; }}),
      h('button', {class:'bad', title:t('Noņemt komandu'), onclick: () => { if (confirm(t('Noņemt komandu "{name}"?', {name: tm.name}))) removeTeams([i]); }}, '✕'))),
  ];
}

/** Pogu pārbaude: telefoni rāda pogu; kura komanda nospiež – tai 🔔 */
export function testRow(){
  const n = st.btnTest ? H.teams.filter(tm => st.btnTest.pressed.has(tm.id)).length : 0;
  return h('div', {class:'row'},
    h('button', {class: st.btnTest ? 'gold' : '', onclick: toggleBtnTest}, st.btnTest ? t('✓ Beigt pogu pārbaudi') : t('🔔 Pārbaudīt pogas')),
    h('span', {class:'muted', text: st.btnTest ? t('Lai katra komanda nospiež pogu telefonā. Nospiedušas: {n}/{of}', {n, of: H.teams.length})
      : t('Pirms spēles pārliecinies, ka katra telefona poga strādā.')}));
}

/* ---------- izskats (redz TV, telefoni un vadītāja logs) ---------- */
function themePanel(){
  const cur = effectiveTheme(H.theme);
  return h('div', {class:'panel'},
    h('h2', {text:t('Izskats')}),
    h('div', {class:'themes'}, availableThemes().map(th => h('button', {class:'theme-opt' + (th.id === cur ? ' sel' : ''), 'data-theme':th.id,
        'aria-pressed': th.id === cur ? 'true' : 'false',
        onclick: () => { H.theme = th.id; save(); applyTheme(th.id); broadcast(); renderSetup(); }},
      h('div', {class:'tiles'}, h('i', {class:'c', text:t('TĒMA')}), h('i', {text:'100'}), h('i', {text:'200'})),
      h('span', {class:'nm', text:t(th.name)}),
      h('span', {class:'muted', style:'font-size:13px', text:t(th.note)}),
      // apakšējā rinda: „✓ Izvēlēts” pa kreisi, Ziemassvētku termiņš pa labi
      th.id === cur || th.id === 'xmas' ? h('div', {class:'foot'},
        th.id === cur ? h('span', {class:'sw', text:t('✓ Izvēlēts')}) : h('span'),
        th.id === 'xmas' ? h('span', {class:'until', text:t('⏳ līdz {date}', {date: xmasLastDay()})}) : null) : null))));
}
/** Pēdējā diena, kad Ziemassvētku edition vēl piedāvā (dd.mm) */
function xmasLastDay(){
  const d = new Date(XMAS_UNTIL - 1), pad = n => String(n).padStart(2, '0');
  return pad(d.getDate()) + '.' + pad(d.getMonth() + 1);
}

/* ---------- slepenie dubultie jautājumi (×2) ---------- */
/** Ķeksītis; ja atzīmēts – skaits (ne vairāk kā MAX_DOUBLES un kā ierakstīto jautājumu). Spēles laikā izlozē no jauna starp neizspēlētajiem. */
function doublesRow(){
  const max = () => Math.min(MAX_DOUBLES, playableCount());
  const apply = () => { if (H.drawn) pickDoubles(); save(); broadcast(); };
  const err = h('span', {class:'err'});
  return h('div', {class:'row'},
    h('label', {class:'row'}, h('input', {type:'checkbox', checked:H.doubleOn, onchange: e => { H.doubleOn = e.target.checked; apply(); renderSetup(); }}),
      t('🎲 Slepenie dubultie jautājumi (×2 punkti)')),
    H.doubleOn ? h('label', {class:'row'}, roundCount() > 1 ? t('Cik katrā raundā:') : t('Cik:'),
      h('input', {type:'number', min:1, max:max(), step:1, value:H.doubleN, style:'width:80px',
        oninput: e => {
          const v = Math.round(+e.target.value || 0), m = max();
          err.textContent = v > m ? t('Ne vairāk kā {max} (jautājumu ir {n}).', {max: m, n: playableCount()}) : v < 1 ? t('Vismaz 1.') : '';
          if (v >= 1 && v <= m){ H.doubleN = v; apply(); }
        },
        onchange: e => { e.target.value = H.doubleN; err.textContent = ''; }})) : null,
    H.doubleOn ? err : null,
    H.doubleOn ? h('span', {class:'muted', text:t('Spēles sākumā tiek izvēlēti nejauši. Tos redz tikai vadītāja pults telefonā (💣).')}) : null);
}

/* ---------- noteikumi ---------- */
const clampDelay = v => Math.min(MAX_DELAY, Math.max(0, Math.round((+v || 0) * 2) / 2));   // 0–20 s, solis 0,5
function rulesPanel(){
  return h('div', {class:'panel'},
    h('h2', {text:t('Noteikumi')}),
    h('label', {class:'row'}, t('Sekundes, kamēr pogas bloķētas pēc jautājuma parādīšanās (laiks izlasīt):'),
      h('input', {type:'number', min:0, max:MAX_DELAY, step:0.5, value:H.delay, style:'width:90px',
        oninput: e => { H.delay = clampDelay(e.target.value); save(); }, onchange: e => { e.target.value = H.delay; }})),
    h('label', {class:'row'}, t('Laiks atbildei (sekundes, 0 = bez taimera):'),
      h('input', {type:'number', min:0, max:120, step:1, value:H.answerTime, style:'width:90px',
        oninput: e => { H.answerTime = Math.min(120, Math.max(0, Math.round(+e.target.value || 0))); save(); },
        onchange: e => { e.target.value = H.answerTime; }})),
    doublesRow(),
    h('label', {class:'row'}, h('input', {type:'checkbox', checked:H.minus, onchange: e => { H.minus = e.target.checked; save(); }}),
      t('Par nepareizu atbildi atņemt punktus (kā "Savā spēlē")')),
    h('div', {class:'muted', text:t('Kas spiež pogu, kamēr tā vēl bloķēta, saņem 1 sekundes sodu. Pēc nepareizas atbildes pogas atveras pārējām komandām. Pareizi atbildējusī komanda izvēlas nākamo jautājumu.')}));
}

/* ---------- uzvaras dziesma (fails paliek tikai šajā pārlūkā) ---------- */
function songPanel(){
  const song = songInfo();
  const useFile = f => {
    if (!f) return;
    if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name)){ alert(t('Tas nav audio fails (der MP3, M4A, WAV…).')); return; }
    if (f.size > MAX_SONG_BYTES){ alert(t('Fails ir pārāk liels (max 60 MB).')); return; }
    setSongFile(f).catch(() => alert(t('Neizdevās saglabāt failu šajā pārlūkā.')));
  };
  const panel = h('div', {class:'panel', id:'songPanel',
      ondragover: e => { e.preventDefault(); panel.classList.add('drop'); },
      ondragleave: () => panel.classList.remove('drop'),
      ondrop: e => { e.preventDefault(); panel.classList.remove('drop'); useFile(e.dataTransfer.files[0]); }},
    h('h2', {text:t('🏆 Uzvaras dziesma')}),
    h('div', {class:'muted', text:t('Skan, kad parādās čempions (tikai skaņa). Ievelc šeit MP3 failu no sava datora vai izvēlies to ar pogu. Fails netiek augšupielādēts internetā – tas paliek tikai šajā pārlūkā. Bez dziesmas skanēs fanfaras.')}),
    h('div', {class:'row'},
      h('b', {text: song.name ? '🎵 ' + song.name : t('⬇ Ievelc failu šeit')}),
      h('input', {type:'file', accept:'audio/*', onchange: e => useFile(e.target.files[0])}),
      song.name ? h('button', {class:'bad', onclick: removeSong}, t('Noņemt')) : null),
    song.error ? h('div', {style:'color:var(--bad);font-weight:700', text:t('⚠ Šo failu pārlūks nevar atskaņot – izvēlies MP3 vai M4A.')}) : null,
    song.name ? h('div', {class:'row'},
      h('label', {class:'row'}, t('Sākt no (min:sek):'),
        h('input', {id:'songStart', value:fmtTime(H.songStart || 0), style:'width:100px',
          onchange: e => { H.songStart = parseTime(e.target.value); e.target.value = fmtTime(H.songStart); save(); }})),
      h('button', {onclick: () => { stopClip(); playSong(H.songStart, true); }}, t('▶ Klausīties no šī brīža')),
      h('button', {onclick: () => stopSong()}, t('⏹ Apturēt'))) : null,
    h('div', {class:'row'},
      h('button', {onclick: () => { resumeAudio(); setTimeout(fanfare, 150); }}, t('🔊 Pārbaudīt skaņu')),
      h('span', {class:'muted', text:t('Jāskan no TV. Ja skan no datora – datora skaņas iestatījumos izvēlies TV / HDMI kā izvadi.')})));
  return panel;
}

/* ---------- vadītāja pults QR (paslēpts, jo ar to redz atbildes) ---------- */
function remotePanel(){
  const url = remoteUrl();
  return h('div', {class:'panel'},
    h('div', {class:'row'}, h('h2', {style:'flex:1', text:t('Vadītāja pults (tavam telefonam)')}),
      h('button', {onclick: () => { st.showRemoteQr = !st.showRemoteQr; renderSetup(); }}, st.showRemoteQr ? t('Paslēpt QR kodu') : t('📱 Rādīt QR kodu'))),
    !st.showRemoteQr
      ? h('div', {class:'muted', text:t('QR kods ir paslēpts, lai to nenoskenētu spēlētāji (ar to redz atbildes). Rādi to tikai tad, kad ekrānu neredz citi.')})
      : h('div', {class:'row', style:'align-items:flex-start'}, qrSvg(url, 4),
          h('div', {style:'flex:1;min-width:240px;display:flex;flex-direction:column;gap:8px'},
            h('p', {text:t('Noskenē ar savu telefonu: tur redzēsi pareizo atbildi un varēsi spiest ✓ / ✗ un izvēlēties jautājumus, nestaigājot pie datora.')}),
            h('p', {class:'muted', text:t('Telefonā: {site} → „▶ Sākt spēli” → „🎛 Esmu vadītājs, spēle ir datorā”. Der arī telefona kameras lietotne.', {site: location.host})}),
            h('p', {class:'muted', text:t('Nerādi šo kodu citiem – ar to var vadīt spēli.')}),
            h('div', {class:'url', text:url}),
            h('div', {class:'row'}, h('button', {onclick: () => { if (confirm(t('Mainīt pults kodu? Pieslēgtajai pultij būs jānoskenē jaunais QR kods.'))){ changeRemoteKey(); renderSetup(); } }}, t('🔄 Mainīt pults kodu'))),
            h('div', {class:'muted', text:t('Ja kods nonācis pie citiem. Jaunai spēlei tas mainās pats.')}))));
}

/* ---------- jautājumi ---------- */
/** Jautājumi mainīti – atgādina saglabāt failā (tie glabājas tikai šajā pārlūkā) */
function saveQ(){
  save();
  if (!H.qDirty){ H.qDirty = true; save(); const w = document.getElementById('qDirty'); if (w) w.replaceChildren(...[dirtyWarn()].filter(Boolean)); }
}
const dirtyWarn = () => H.qDirty ? h('div', {class:'warn', text:t('⚠ Jautājumi mainīti, bet nav saglabāti failā. Spied „⬇ Saglabāt failā” – ja pārlūka dati pazūd, pazudīs arī jautājumi.')}) : null;

const NEW_CAT = tk('Jauna tēma');
const newCat = round => ({name:t(NEW_CAT), round, qs:[100, 200, 300, 400, 500].map(v => [v, '', ''])});
const tooManyCats = () => alert(roundCount() > 1 ? t('Vienā raundā var būt ne vairāk kā {max} tēmas.', {max: MAX_CATS}) : t('Var būt ne vairāk kā {max} tēmas.', {max: MAX_CATS}));

/* ---------- jautājumu bibliotēka (js/data/library.js – ielādē tikai, kad atver) ---------- */
let libMod = null;
function libraryEl(cur, edit){
  if (!st.libOpen) return null;
  if (!libMod){ import('../../data/library.js').then(m => { libMod = m; renderSetup(); }); return h('div', {class:'library muted', text:'…'}); }
  const lang = st.libLang || getLang();   // sākumā – kā šīs ierīces valoda; jautājumi tiek pievienoti izvēlētajā valodā
  return h('div', {class:'library'},
    h('div', {class:'libhead'}, h('span', {class:'muted', text:t('Jautājumu valoda:')}),
      h('span', {class:'liblangs'},   // pogas kopā – šaurā ekrānā nelūzt pa vienai
        LANGS.map(L => h('button', {class:'liblang' + (L.id === lang ? ' gold' : ''), 'aria-pressed': L.id === lang ? 'true' : 'false', title:L.name,
          onclick: () => { st.libLang = L.id; renderSetup(); }}, L.short)))),
    h('div', {class:'muted', text:t('Pievienojot tēmu, katrai vērtībai (100–500) nejauši tiek izvēlēts viens no 3 jautājumiem.')}),
    h('div', {class:'libgrid'}, libMod.LIBRARY.map(tp => h('button', {class:'libtopic', onclick: () => addFromLibrary(tp, lang, cur, edit)},
      h('span', {class:'ic', text:tp.icon}), h('b', {text:tp.name[lang]}),
      h('small', {text: roundCount() > 1 ? t('+ Pievienot {n}. raundam', {n: cur + 1}) : t('+ Pievienot')})))));
}
/** Tēma no bibliotēkas pašreizējam raundam valodā lang: katrai vērtībai nejauši viens jautājums (vispirms tie, kuru spēlē vēl nav – jebkurā valodā).
    Ja raundā ir neaiztikta tukša tēma (jaunas spēles veidne, „+ Raunds” / „+ Tēma” „Jauna tēma”) – aizstāj to. */
function addFromLibrary(tp, lang, cur, edit){
  const cis = roundCats(cur), name = tp.name[lang], names = Object.values(tp.name).map(n => n.toLowerCase());
  const dup = cis.find(ci => names.includes(H.cats[ci].name.trim().toLowerCase()));
  if (dup != null){ alert(t('Tēma „{name}” jau ir šajā raundā.', {name: H.cats[dup].name.trim()})); return; }   // nosaukums, kā tas ir spēlē (var būt citā valodā)
  const untitled = n => !n.trim() || inAllLangs(NEW_CAT).includes(n.trim());
  const blank = ci => untitled(H.cats[ci].name) && H.cats[ci].qs.every(q => !hasQuestion(q) && !String(q[2] ?? '').trim());
  const replace = cis.find(blank) ?? -1;
  if (replace < 0 && cis.length >= MAX_CATS){ tooManyCats(); return; }
  const per = Object.values(tp.data).map(d => libMod.unpack(d)), all = libMod.unpack(tp.data[lang]);   // valodās – tie paši jautājumi tajā pašā secībā
  const have = new Set(H.cats.flatMap(c => c.qs.map(q => q[1]))), used = k => per.some(qs => have.has(qs[k][1]));
  const qs = [100, 200, 300, 400, 500].map(v => {
    const opts = all.map((q, k) => k).filter(k => all[k][0] === v), fresh = opts.filter(k => !used(k)), from = fresh.length ? fresh : opts;
    return all[from[randomInt(from.length)]].slice(0, 3);
  });
  edit(() => { const cat = {name, round: cur, qs}; if (replace >= 0) H.cats[replace] = cat; else H.cats.push(cat); })();
}

/* ---------- pārkārtošana (↑ ↓): izspēlētie, dubultie un atvērtais jautājums pārvietojas līdzi ---------- */
function remapAll(f){ moveQuestions(f); broadcast(); }
/** Divi jautājumi tēmā apmainās vietām; vērtības paliek savās vietās (100 vietā joprojām 100) */
function swapQs(ci, a, b){
  const qs = H.cats[ci].qs, A = qs[a], B = qs[b];
  [A[0], B[0]] = [B[0], A[0]];
  qs[a] = B; qs[b] = A;
  remapAll((c, r) => [c, c !== ci ? r : r === a ? b : r === b ? a : r]);
}
/** Divas tēmas (vienā raundā) apmainās vietām – uz TV kolonnas pa kreisi / pa labi */
function swapCats(x, y){
  [H.cats[x], H.cats[y]] = [H.cats[y], H.cats[x]];
  remapAll((c, r) => [c === x ? y : c === y ? x : c, r]);
}

function questionsPanel(){
  const edit = fn => () => { fn(); fixRounds(); st.setupRound = Math.min(st.setupRound, roundCount() - 1); saveQ(); renderSetup(); };
  const rc = roundCount(), cur = Math.min(st.setupRound, rc - 1), cis = roundCats(cur);
  const roundName = rd => t('{n}. raunds', {n: rd + 1});
  return h('div', {class:'panel'},
    h('div', {id:'qDirty'}, dirtyWarn()),
    h('div', {class:'muted', text:t('Jautājumam var pievienot attēlu (🖼) vai melodiju (🎵) – ievelc failu jautājuma rindā vai spied pogu. Melodija skan no TV, un pogas atveras uzreiz.')}),
    h('div', {class:'row'}, h('h2', {style:'flex:1', text:t('Jautājumi')}),
      h('button', {onclick: () => {
        if (cis.length >= MAX_CATS){ tooManyCats(); return; }
        edit(() => H.cats.push(newCat(cur)))();
      }}, t('+ Tēma')),
      h('button', {onclick: () => openPreview(cur), title:t('Tabula un jautājumi tieši tā, kā tos redzēs uz TV')}, t('👁 Priekšskatījums')),
      h('button', {class: st.libOpen ? 'gold' : null, 'aria-pressed': st.libOpen ? 'true' : 'false',
        onclick: () => { st.libOpen = !st.libOpen; st.libLang = null; renderSetup(); }}, t('📚 Bibliotēka')),
      h('button', {onclick: exportJson}, t('⬇ Saglabāt failā')),
      h('label', {class:'btn'}, t('⬆ Ielādēt no faila'),
        h('input', {type:'file', accept:'.json,application/json', onchange: importJson}))),
    // raundi: cilnes; katrā raundā līdz MAX_CATS tēmām
    h('div', {class:'rtabs'},
      Array.from({length: rc}, (_, rd) => h('button', {class:'rtab' + (rd === cur ? ' sel' : ''), 'aria-pressed': rd === cur ? 'true' : 'false',
        onclick: () => { st.setupRound = rd; renderSetup(); }}, roundName(rd) + ` (${roundCats(rd).length})`)),
      rc < MAX_ROUNDS ? h('button', {title:t('Vēl viens raunds ar savām tēmām (līdz {max} raundiem)', {max: MAX_ROUNDS}),
        onclick: edit(() => { H.cats.push(newCat(rc)); st.setupRound = rc; })}, t('+ Raunds')) : null),
    libraryEl(cur, edit),
    rc > 1 ? h('div', {class:'row'},
      h('label', {class:'row'}, h('input', {type:'checkbox', checked:H.roundMult, onchange: e => { H.roundMult = e.target.checked; saveQ(); broadcast(); renderSetup(); }}),
        t('Nākamajos raundos punkti ×2 / ×3')),
      cur > 0 && H.roundMult ? h('span', {class:'muted', text:t('Vērtības aprēķinātas automātiski (×{x}). Lai rakstītu savas, izņem ķeksīti.', {x: cur + 1})}) : null) : null,
    cis.map((ci, pos) => { const c = H.cats[ci], auto = H.roundMult && cur > 0, err = h('div', {class:'err', text: c.qs.length > MAX_QUESTIONS
        ? t('Šajā tēmā ir {n} jautājumi – atļauti ne vairāk kā {max}. Izdzēs liekos.', {n: c.qs.length, max: MAX_QUESTIONS}) : ''});
      return h('div', {class:'catbox'},
      h('div', {class:'row'},
        h('input', {value:c.name, style:'flex:1;font-weight:700', oninput: e => { c.name = e.target.value; saveQ(); }}),
        rc > 1 ? h('select', {class:'rsel', title:t('Pārcelt uz citu raundu'), onchange: e => {
          const to = +e.target.value;
          if (roundCats(to).length >= MAX_CATS){ alert(t('Vienā raundā var būt ne vairāk kā {max} tēmas.', {max: MAX_CATS})); e.target.value = c.round; return; }
          edit(() => { c.round = to; })();
        }}, Array.from({length: rc}, (_, rd) => h('option', {value: rd, selected: rd === c.round}, roundName(rd)))) : null,
        h('button', {onclick: () => {
          if (c.qs.length >= MAX_QUESTIONS){ err.textContent = t('Vienā tēmā var būt ne vairāk kā {max} jautājumi.', {max: MAX_QUESTIONS}); return; }
          edit(() => c.qs.push([(c.qs.length + 1) * 100, '', '']))();
        }}, t('+ Jautājums')),
        h('button', {class:'mv', title:t('Tēmu augstāk (uz TV – pa kreisi)'), 'aria-label':t('Tēmu augstāk (uz TV – pa kreisi)'), disabled: pos === 0,
          onclick: edit(() => swapCats(ci, cis[pos - 1]))}, '↑'),
        h('button', {class:'mv', title:t('Tēmu zemāk (uz TV – pa labi)'), 'aria-label':t('Tēmu zemāk (uz TV – pa labi)'), disabled: pos === cis.length - 1,
          onclick: edit(() => swapCats(ci, cis[pos + 1]))}, '↓'),
        h('button', {class:'bad', disabled: H.cats.length <= 1, onclick: () => { if (confirm(t('Dzēst tēmu "{name}"?', {name: c.name}))) edit(() => { dropMediaOf(H.cats.splice(ci, 1)[0].qs); remapAll((c, r) => c === ci ? null : [c > ci ? c - 1 : c, r]); })(); }}, t('Dzēst tēmu'))),
      c.qs.flatMap((q, ri) => [h('div', {class:'qrow'},
        h('div', {class:'qnum'},
          auto   // ×2 / ×3 ieslēgts: 2. / 3. raundā rāda vērtību, kāda būs uz TV, un to nelabo (dati paliek, kā ierakstīti)
            ? h('input', {class:'autoval', type:'number', value:qValue(ci, ri), disabled:true, title:t('Vērtības aprēķinātas automātiski (×{x}). Lai rakstītu savas, izņem ķeksīti.', {x: cur + 1})})
            : h('input', {type:'number', value:q[0], min:0, step:100, oninput: e => { q[0] = cleanValue(e.target.value); saveQ(); }, onchange: e => { e.target.value = q[0]; }}),
          h('div', {class:'qmove'},   // jautājums pārvietojas, vērtība paliek vietā
            h('button', {class:'mv', title:t('Jautājumu augstāk'), 'aria-label':t('Jautājumu augstāk'), disabled: ri === 0, onclick: edit(() => swapQs(ci, ri, ri - 1))}, '↑'),
            h('button', {class:'mv', title:t('Jautājumu zemāk'), 'aria-label':t('Jautājumu zemāk'), disabled: ri === c.qs.length - 1, onclick: edit(() => swapQs(ci, ri, ri + 1))}, '↓'))),
        h('textarea', {rows:2, placeholder:t('Jautājums'), value:q[1], oninput: e => { q[1] = e.target.value; saveQ(); e.target.parentNode.querySelector('.ans').classList.toggle('invalid', noAns(q)); }}),
        h('div', {class:'qans'},
          h('input', {class:'ans' + (noAns(q) ? ' invalid' : ''), placeholder:t('Atbilde'), value:q[2], style:'flex:1;min-width:0', oninput: e => { q[2] = e.target.value; saveQ(); e.target.classList.toggle('invalid', noAns(q)); }}),
          h('button', {title:t('Dzēst jautājumu'), disabled: c.qs.length <= 1, onclick: edit(() => { dropMediaOf(c.qs.splice(ri, 1)); remapAll((cc, r) => cc !== ci ? [cc, r] : r === ri ? null : [cc, r > ri ? r - 1 : r]); })}, '✕'))),
        mediaRow(q, h('button', {class:'pv', title:t('Priekšskatīt uz TV'), 'aria-label':t('Priekšskatīt uz TV'), disabled: !hasQuestion(q), onclick: () => openPreview(cur, ci, ri)}, '👁'))]),
      err); }),
    H.cats.some(c => c.qs.some(mediaOf)) ? h('div', {class:'muted', text:t('🖼 🎵 Attēli un melodijas glabājas tikai šajā pārlūkā – „⬇ Saglabāt failā” saglabā tikai to nosaukumus. Citā datorā tie jāpievieno vēlreiz.')}) : null);
}

/* ---------- izšķirošie jautājumi (ja 1. vietā neizšķirts) ---------- */
function tiebreakPanel(){
  while (H.tiebreak.length < TIEBREAK_MAX) H.tiebreak.push(['', '']);
  return h('div', {class:'panel'},
    h('h2', {text:t('⚔️ Izšķirošie jautājumi')}),
    h('div', {class:'muted', text:t('Ja beigās 1. vietā ir vairākas komandas ar vienādiem punktiem, tām tiek uzdots 1. jautājums (pārējām pogas bloķētas). Kura pirmā atbild pareizi – čempione. Ja neviena neatbild pareizi – nākamais jautājums. Ja arī tie beidzas – „apķeriet viens otru” un kopīga 1. vieta. Punkti nemainās.')}),
    H.tiebreak.slice(0, TIEBREAK_MAX).map((q, i) => h('div', {class:'qrow'},
      h('b', {style:'align-self:center', text: (i + 1) + '.'}),
      h('textarea', {rows:2, placeholder:t('Izšķirošais jautājums'), value:q[0], oninput: e => { q[0] = e.target.value; saveQ(); }}),
      h('input', {class:'ans', placeholder:t('Atbilde'), value:q[1], oninput: e => { q[1] = e.target.value; saveQ(); }}))));
}

function exportJson(){
  H.qDirty = false; save(); renderSetup();
  const blob = new Blob([JSON.stringify({cats:H.cats, tiebreak:H.tiebreak, delay:H.delay, minus:H.minus, answerTime:H.answerTime, doubleOn:H.doubleOn, doubleN:H.doubleN, roundMult:H.roundMult}, null, 2)], {type:'application/json'});
  const a = h('a', {href:URL.createObjectURL(blob), download:'kurs-zina-jautajumi.json'});
  document.body.append(a); a.click(); a.remove();
}
/** Attēla / melodijas apraksts no faila (pats fails – tikai pārlūkā, ja tas ir šajā datorā) */
function cleanMedia(m){
  if (!m || (m.type !== 'img' && m.type !== 'audio') || typeof m.id !== 'string' || !/^[a-z0-9]{1,40}$/i.test(m.id)) return null;
  const x = {type: m.type, id: m.id, name: String(m.name ?? '').slice(0, 200)};
  if (m.type === 'audio') Object.assign(x, clipRange(m));
  delete x.end;
  return x;
}
function importJson(e){
  const f = e.target.files[0]; if (!f) return;
  e.target.value = '';   // to pašu failu var ielādēt vēlreiz
  f.text().then(txt => {
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.cats)) throw new Error('format');
    // nederīgus ierakstus (tēma bez jautājumu saraksta, jautājums / izšķirošais, kas nav saraksts) izlaiž, pārējo ielādē
    let skipped = 0;
    const valid = d.cats.filter(c => (c && typeof c === 'object' && Array.isArray(c.qs)) || (skipped++, false))
      .map(c => ({...c, qs: c.qs.filter(q => Array.isArray(q) || (skipped++, false))}));
    if (!valid.length){ alert(t('Failā nav nevienas tēmas – jautājumi netika mainīti.')); return; }
    const cut = valid.filter(c => c.qs.length > MAX_QUESTIONS).map(c => String(c.name ?? ''));
    // raunds no faila; vecos failos (bez raundiem) – pa MAX_CATS tēmām katrā raundā
    const cats = valid.slice(0, MAX_CATS * MAX_ROUNDS * 2).map(c => ({name:String(c.name ?? ''), round: Number.isInteger(c.round) ? c.round : null, qs:c.qs.slice(0, MAX_QUESTIONS).map(q => { const x = [cleanValue(q[0]), String(q[1] ?? ''), String(q[2] ?? '')], m = cleanMedia(q[3]); if (m) x.push(m); return x; })}));
    const tmp = {cats, round: 0}; fixRounds(tmp);
    const per = {}, kept = tmp.cats.filter(c => (per[c.round] = (per[c.round] || 0) + 1) <= MAX_CATS);
    if (kept.length < valid.length) setTimeout(() => alert(t('Vienā raundā var būt ne vairāk kā {max} tēmas, un raundu – ne vairāk kā {r}. Liekās tēmas neielādēja.', {max: MAX_CATS, r: MAX_ROUNDS})), 0);
    H.cats = kept; fixRounds(); H.round = 0; st.setupRound = 0;
    if (cut.length) setTimeout(() => alert(t('Vienā tēmā var būt ne vairāk kā {max} jautājumi. Lieko neielādēja tēmās: {list}', {max: MAX_QUESTIONS, list: cut.join(', ')})), 0);
    if (Array.isArray(d.tiebreak)) H.tiebreak = d.tiebreak.filter(q => Array.isArray(q) || (skipped++, false)).slice(0, TIEBREAK_MAX).map(q => [String(q[0] ?? ''), String(q[1] ?? '')]);
    if (skipped) setTimeout(() => alert(t('Failā bija nederīgi ieraksti – tos neielādēja: {n}.', {n: skipped})), 0);
    if (typeof d.delay === 'number') H.delay = clampDelay(d.delay);
    if (typeof d.minus === 'boolean') H.minus = d.minus;
    if (typeof d.doubleOn === 'boolean') H.doubleOn = d.doubleOn;
    if (typeof d.doubleN === 'number') H.doubleN = Math.min(MAX_DOUBLES, Math.max(1, Math.round(d.doubleN)));
    if (typeof d.roundMult === 'boolean') H.roundMult = d.roundMult;
    if (typeof d.answerTime === 'number') H.answerTime = Math.min(120, Math.max(0, Math.round(d.answerTime)));
    H.used = {}; H.qDirty = false; if (H.drawn) pickDoubles(); else H.doubles = [];
    loadMedia();
    syncScores(); save(); broadcast(); renderSetup();
  }).catch(() => alert(t('Neizdevās nolasīt failu – tam jābūt šīs spēles saglabātajam .json failam.')));
}

/** Jautājums ir ierakstīts (teksts vai fails), bet atbilde nav (lauks iekrāsojas sarkans) */
const noAns = q => hasQuestion(q) && !String(q[2] ?? '').trim();

/* ---------- attēls / melodija pie jautājuma (fails paliek tikai šajā pārlūkā) ---------- */
/** extra – poga rindas beigās (👁 priekšskatījums) */
function mediaRow(q, extra){
  const m = mediaOf(q);
  const use = f => {
    if (!f) return;
    const kind = fileKind(f), bad = fileProblem(f, kind);
    if (bad){ alert(t(bad)); return; }
    setMedia(q, f, kind).then(() => { saveQ(); renderSetup(); }).catch(() => alert(t('Neizdevās saglabāt failu šajā pārlūkā.')));
  };
  const pick = (label, accept) => h('label', {class:'pick'}, label, h('input', {type:'file', accept, onchange: e => use(e.target.files[0])}));
  const row = h('div', {class:'qmedia',
      ondragover: e => { e.preventDefault(); row.classList.add('drop'); },
      ondragleave: () => row.classList.remove('drop'),
      ondrop: e => { e.preventDefault(); row.classList.remove('drop'); use(e.dataTransfer.files[0]); }},
    !m ? [pick(t('🖼 Attēls'), 'image/*'), pick(t('🎵 Melodija'), 'audio/*')] : mediaControls(q, m, pick), extra);
  return row;
}
function mediaControls(q, m, pick){
  const drop = h('button', {class:'bad', title:t('Noņemt failu'), onclick: () => { stopClipOf(m); removeMedia(q); saveQ(); renderSetup(); }}, '✕');
  if (mediaMissing(m)) return [h('span', {class:'err', text:t('⚠ Fails „{name}” nav šajā pārlūkā – pievieno to vēlreiz.', {name: m.name})}),
    pick(m.type === 'img' ? t('🖼 Attēls') : t('🎵 Melodija'), m.type === 'img' ? 'image/*' : 'audio/*'), drop];
  if (m.type === 'img'){
    const url = mediaUrl(m);
    return [url ? h('img', {src:url, alt:''}) : null, h('span', {class:'fname', title:m.name, text:'🖼 ' + m.name}), drop];
  }
  const r = clipRange(m), playing = clipPlayingOf(m);
  return [h('span', {class:'fname', title:m.name, text:'🎵 ' + m.name}),
    h('label', {class:'row'}, t('no'), h('input', {class:'t', value:fmtTime(r.start), title:t('Sākt no (min:sek)'),
      onchange: e => { m.start = parseTime(e.target.value); e.target.value = fmtTime(m.start); saveQ(); }})),
    h('label', {class:'row'}, t('skan (s)'), h('input', {type:'number', min:1, max:CLIP_MAX_SEC, step:1, value:r.dur,
      onchange: e => { m.dur = Math.min(CLIP_MAX_SEC, Math.max(1, Math.round(+e.target.value || 0))); e.target.value = m.dur; saveQ(); }})),
    h('button', {onclick: () => { if (playing) stopClip(); else { stopSong(true); previewClip(m); } }}, playing ? t('⏹ Apturēt') : t('▶ Klausīties')),
    drop];
}

/* ---------- pārbaudes pirms spēles (checks.js) ---------- */
const PREFLIGHT_SHOW = 8;
function preflightEl(){
  const list = st.preflight, block = list.some(x => x.block);
  const close = () => { st.preflight = null; renderSetup(); };
  return h('div', {class:'overlay'}, h('div', {class:'ask'},
    h('h2', {style:'color:var(--accent)', text: block ? t('Spēli vēl nevar sākt') : t('Pirms spēles pārbaudi')}),
    h('ul', {class:'checks'},
      list.slice(0, PREFLIGHT_SHOW).map(x => h('li', {class: x.block ? 'bad' : '', text: t(x.key, x.vars)})),
      list.length > PREFLIGHT_SHOW ? h('li', {class:'muted', text: t('… un vēl {n}', {n: list.length - PREFLIGHT_SHOW})}) : null),
    h('button', {class:'gold', onclick: close}, t('← Labot')),
    block ? null : h('button', {onclick: goGame}, t('Sākt tik un tā →'))));
}

/* ---------- „Turpināt / jauna spēle” ---------- */
function newGameEl(){
  const resume = st.askNew === 'resume';
  const total = H.cats.reduce((n, c) => n + c.qs.length, 0), used = Object.keys(H.used).length;
  const close = () => { st.askNew = null; renderSetup(); };
  return h('div', {class:'overlay'}, h('div', {class:'ask'},
    h('h2', {style:'color:var(--accent)', text: resume ? t('Iepriekšējā spēle nav pabeigta') : t('Sākt jaunu spēli?')}),
    gameInProgress() ? h('div', {class:'muted', text:t('Izspēlēti {n} no {of} jautājumiem.', {n: used, of: total}) +
      (H.teams.length ? ' ' + t('Punkti: {list}', {list: H.teams.map((tm, i) => tm.name + ' ' + (H.scores[i] || 0)).join(', ')}) : '')}) : null,
    resume ? h('button', {class:'gold', onclick: close}, t('▶ Turpināt iepriekšējo spēli')) : null,
    H.teams.length ? h('button', {onclick: () => { resetGame(true); close(); }}, t('↺ Jauna spēle – tās pašas komandas (punkti uz 0)')) : null,
    h('button', {class: resume ? '' : 'gold', onclick: () => { resetGame(false); close(); }},
      t(H.teams.length ? '🗑 Jauna spēle – jaunas komandas (visām jāpiesakās no jauna)' : '↺ Jauna spēle (punkti uz 0)')),
    resume ? null : h('button', {onclick: close}, t('Atcelt'))));
}
