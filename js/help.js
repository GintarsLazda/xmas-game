/* Instrukcija (?help): kam spēle domāta, kas vajadzīgs, kā sagatavot, spēlēt un vadīt. Bez atbildēm – droši arī telefoniem. */
import { h, mount } from './lib/dom.js';
import { lsGet } from './lib/storage.js';
import { baseUrl, params } from './lib/util.js';
import { STORAGE, MAX_TEAMS, MAX_NAME, XMAS_UNTIL } from './config.js';
import { applyTheme, brandEl } from './lib/theme.js';

const k = key => h('kbd', {text:key});
const xmasDate = XMAS_UNTIL.getDate() - 1 + '.' + String(XMAS_UNTIL.getMonth() + 1).padStart(2, '0') + '.' + XMAS_UNTIL.getFullYear();

/* Saturs: katra sadaļa – virsraksts un bloki (p – rindkopa, ul/ol – saraksts, keys – taustiņu tabula, tip – izcelts padoms) */
const SECTIONS = [
  {id:'kas', title:'Kas ir „Kurš zina?”', blocks:[
    {p:'„Kurš zina?” ir viktorīna ģimenes vai draugu vakaram, līdzīga TV spēlei „Savā spēlē”. Uz lielā ekrāna (TV) ir jautājumu tabula: tēmas un jautājumi ar vērtībām no 100 līdz 500 punktiem. Komandas spēlē ar saviem telefoniem – telefons ir liela poga, ko spiež, kad zina atbildi.'},
    {p:'Kura komanda pirmā nospiež pogu, tā atbild. Pareiza atbilde dod punktus, nepareiza tos atņem, un tad iespēja ir pārējām komandām. Uzvar komanda ar visvairāk punktiem.'},
    {ul:['Komandas: 2 līdz ' + MAX_TEAMS + ' (katrā var būt viens vai vairāki cilvēki ar vienu telefonu).',
         'Vadītājs: viens cilvēks, kurš lasa jautājumus, vērtē atbildes un vada spēli no datora.',
         'Ilgums: parasti 45–90 minūtes atkarībā no jautājumu skaita.']},
  ]},
  {id:'vajag', title:'Kas vajadzīgs', blocks:[
    {ul:['Dators (piemēram, Mac) ar interneta pieslēgumu – tas ir spēles „galvenā mašīna”.',
         'TV vai projektors, pieslēgts datoram (piemēram, ar HDMI), lai visi redz tabulu. Var spēlēt arī tikai uz datora ekrāna.',
         'Skaļruņi (TV skaņa der) – bungu rīboņai, pogu skaņām un uzvaras dziesmai.',
         'Katrai komandai viens telefons ar internetu un kameru QR koda skenēšanai. Nekas nav jāinstalē – spēle atveras pārlūkā.',
         'Ieteicams: vadītāja telefons vai otrs ekrāns, kur redzamas pareizās atbildes (sk. „Vadītāja logs un pults”).']},
    {tip:'Telefoni savienojas ar datoru caur internetu, tāpēc visām ierīcēm vajag strādājošu internetu (Wi-Fi vai mobilos datus).'},
  ]},
  {id:'sagatavot', title:'Sagatavošana (pirms viesi ierodas)', blocks:[
    {ol:['Datorā atver spēles adresi ar „?host” beigās, piemēram gintarslazda.github.io/xmas-game/?host. Nākamreiz tajā pašā pārlūkā pietiek ar adresi bez „?host”.',
         'Atveras Iestatījumi. Sadaļā „Izskats” izvēlies izskatu: Neons, Studija, Papīrs vai 🎄 Ziemassvētku edition (pieejama līdz ' + xmasDate + ').',
         'Sadaļā „Jautājumi” ieraksti savas tēmas, jautājumus, vērtības un atbildes. Ir piemēra jautājumi, ko var izmantot vai aizstāt. „+ Tēma” un „+ Jautājums” pievieno jaunus.',
         'Sadaļā „⚔️ Izšķirošie jautājumi” ieraksti līdz 3 jautājumiem gadījumam, ja beigās 1. vietā ir neizšķirts.',
         'Sadaļā „Noteikumi” izvēlies, cik sekundes pogas ir bloķētas pēc jautājuma parādīšanās (laiks to izlasīt), un vai par nepareizu atbildi atņem punktus.',
         'Ja gribi, sadaļā „🏆 Uzvaras dziesma” ievelc MP3 failu un norādi, no kuras vietas sākt. Fails paliek tikai tavā pārlūkā, internetā tas netiek augšupielādēts. Bez dziesmas skan fanfaras.',
         'Ar „⬇ Saglabāt failā” saglabā jautājumus kā rezerves kopiju; ar „⬆ Ielādēt no faila” tos var ielādēt atpakaļ vai citā datorā.']},
    {tip:'Viss, ko ieraksti, glabājas tikai šajā pārlūkā tavā datorā. Citi cilvēki, kas atver spēles adresi, tavus jautājumus neredz.'},
  ]},
  {id:'pievienoties', title:'Komandu pievienošanās', blocks:[
    {ol:['Iestatījumos (vai spēlē ar pogu „📱 Pievienoties”) redzams QR kods komandām.',
         'Katra komanda ar telefona kameru noskenē QR kodu – atveras spēles lapa.',
         'Komanda ieraksta savu nosaukumu (līdz ' + MAX_NAME + ' simboliem, nosaukumiem jābūt atšķirīgiem) un spiež „Gatavi!”.',
         'Uz ekrāna komanda parādās sarakstā ar atzīmi „gatavi, gaida”. Telefonā redzams „Jūs esat pieteikušies! Gaidiet, kamēr vadītājs sāk spēli…”.']},
    {ul:['Ja telefons nejauši aizveras vai pārlādējas, atver to pašu lapu vēlreiz – komanda pievienosies atpakaļ pati, nosaukums nav jāraksta.',
         'Nosaukumu var mainīt telefonā ar „Mainīt nosaukumu”. Vadītājs Iestatījumos var mainīt nosaukumu, krāsu, punktus vai noņemt komandu.',
         'Komanda var pievienoties arī spēles laikā – vadītājs nospiež „📱 Pievienoties”, lai atkal parādītu QR kodu.']},
    {tip:'Neskenējiet QR kodu sadaļā „Vadītāja pults” – tas ir tikai vadītājam un rāda pareizās atbildes. Komandu kods ir pie uzraksta „📱 Komandām: noskenējiet šo QR kodu”.'},
  ]},
  {id:'sakums', title:'Spēles sākums un izloze', blocks:[
    {ol:['Vadītājs nospiež „▶ Uz spēli”. Ja vēl ne visas komandas ir pievienojušās, parādās QR logs; kad visi klāt, spiež „Aiziet! →”.',
         'Sākas izloze: uz ekrāna un visos telefonos „Un komanda, kura uzsāks spēli šovakar, būūūūsss…” un atskaite 5, 4, 3, 2, 1.',
         'Izlozes uzvarētāji izvēlas pirmo jautājumu UN uz to atbild pirmie – bez pogas spiešanas (izlozes balva). Ja viņi kļūdās, pogas atveras pārējām komandām.']},
  ]},
  {id:'gaita', title:'Kā notiek viens jautājums', blocks:[
    {ol:['Komanda, kurai ir uzraksts „Izvēlas”, skaļi pasaka tēmu un vērtību, piemēram „Latvija par 300”. Vadītājs to uzklikšķina tabulā.',
         'Jautājums parādās uz ekrāna. Dažas sekundes pogas ir bloķētas („Gatavojieties…”), lai visi paspēj izlasīt.',
         'Kad parādās „SPIEDIET!”, telefonos pogas kļūst krāsainas. Kura komanda pirmā nospiež, tā atbild – uz ekrāna „Atbild: …”, un tās telefonā „JŪS!”.',
         'Komanda skaļi pasaka atbildi. Vadītājs spiež ✓ Pareizi vai ✗ Nepareizi.',
         'Pareizi: komanda saņem jautājuma punktus un izvēlas nākamo jautājumu.',
         'Nepareizi: punkti tiek atņemti (ja tā iestatīts), šī komanda uz šo jautājumu vairs nevar atbildēt, un pogas atveras pārējām.',
         'Ja visas komandas atbildējušas nepareizi, pareizā atbilde parādās automātiski. Vadītājs atbildi var parādīt arī pats („Rādīt atbildi”).',
         'Ar „Uz tabulu →” atgriežas pie tabulas; izspēlētais jautājums kļūst tukšs.']},
    {tip:'Kas nospiež pogu, kamēr tā vēl bloķēta („PAR AGRU!”), saņem 1 sekundes sodu: telefonā „SODS 1 s”, un šajā laikā spiediens neskaitās. Tāpēc negaidiet pirms laika!'},
    {p:'Kurš bija pirmais, nosaka pēc tā, kad spiediens pienāca datoram. Ļoti lēns telefona internets var nedaudz kavēt – labāk lietot Wi-Fi.'},
  ]},
  {id:'beigas', title:'Spēles beigas un rezultāti', blocks:[
    {ol:['Kad izspēlēts pēdējais jautājums un vadītājs spiež „Uz tabulu →”, uzreiz sākas rezultāti: „Un šī vakara uzvarētāji ir…” un bungu rīboņa.',
         'Parādās čempioni ar 🏆, konfeti un uzvaras dziesmu, zem tiem visas pārējās vietas ar punktiem. Katrā telefonā redzama komandas vieta.',
         'Rezultātus var parādīt arī agrāk ar pogu „🏆 Rezultāti” (spēle tad beidzas).']},
    {p:'Vienādi punkti nozīmē vienādu vietu (piemēram, divas 2. vietas, tad 4. vieta).'},
  ]},
  {id:'neizskirts', title:'Neizšķirts 1. vietā', blocks:[
    {ol:['Ja 1. vietā ir vairākas komandas ar vienādiem punktiem, vispirms parādās „⚔️ Neizšķirts!” un izšķirošais jautājums.',
         'Spēlē tikai neizšķirtās komandas – pārējām pogas ir bloķētas. Punkti nemainās.',
         'Kura komanda pirmā atbild pareizi, kļūst par čempioni.',
         'Ja neviena neatbild pareizi, nāk nākamais izšķirošais jautājums (kopā līdz 3).',
         'Ja arī pēc 3 jautājumiem nav uzvarētāja: „Jūs apnikāt neatbildēt uz jautājumiem, tāpēc apķeriet viens otru – paliek neizšķirts!” – un visas neizšķirtās komandas ir čempioni.']},
    {p:'Par zemākām vietām izšķirošo jautājumu nav.'},
  ]},
  {id:'vaditajs', title:'Vadītāja logs un pults', blocks:[
    {p:'Pareizās atbildes uz TV parādās tikai tad, kad vadītājs tās atklāj. Lai vadītājs atbildi redzētu iepriekš, ir divas iespējas:'},
    {ul:['Vadītāja logs (datoram ar TV): Iestatījumos „🖥 Atvērt vadītāja logu”. Datora displejam jābūt iestatītam kā paplašinātam (nevis spoguļotam). Spēles logu pārvelc uz TV un ieslēdz pilnekrānu, bet vadītāja logu atstāj datora ekrānā. Tajā redzams jautājums, pareizā atbilde, pogu secība un visas vadības pogas. Kamēr vadītāja logs ir atvērts, uz TV vadības pogas netiek rādītas.',
         'Vadītāja pults (telefonam): Iestatījumos sadaļā „Vadītāja pults” spied „📱 Rādīt QR kodu” un noskenē ar savu telefonu, kamēr citi neredz ekrānu. Telefonā redzama atbilde un pogas ✓ / ✗, var izvēlēties jautājumus.']},
  ]},
  {id:'taustini', title:'Taustiņi (spēles logā un vadītāja logā)', blocks:[
    {keys:[['Enter vai P', 'Pareizi'], ['N vai Backspace', 'Nepareizi'], ['A', 'Rādīt atbildi'], ['Esc', 'Uz tabulu / atcelt jautājumu'],
           ['Atstarpe', 'Atvērt pogas uzreiz (nav jāgaida bloķēšanas laiks)'],
           ['Enter / Atstarpe / klikšķis', 'Izlozē – uz tabulu; neizšķirtā – sākt izšķirošo jautājumu'],
           ['Esc (rezultātos)', 'Atpakaļ uz tabulu'], ['M (rezultātos)', 'Mūzika pauze / turpināt']]},
  ]},
  {id:'jauna', title:'Jauna spēle, pārlāde un vairākas spēles', blocks:[
    {ul:['Punkti, komandas un izspēlētie jautājumi tiek saglabāti, tāpēc lapas pārlāde spēli nesabojā – telefoni pievienojas atpakaļ paši.',
         'Atverot spēli ar nepabeigtu spēli, tiek jautāts: turpināt, jauna spēle ar tām pašām komandām (punkti uz 0) vai jauna spēle ar jaunām komandām.',
         'To pašu var izvēlēties jebkurā brīdī ar „↺ Jauna spēle” Iestatījumos.',
         'Spēli vienlaikus vada tikai viena pārlūka cilne. Ja to atver vēl vienā cilnē, vecā apstājas („Spēle ir atvērta citā cilnē vai logā”).',
         'Citā datorā atvērta spēle ir pilnīgi atsevišķa – ar savu QR kodu, komandām un jautājumiem.']},
  ]},
  {id:'problemas', title:'Ja kaut kas nestrādā', blocks:[
    {ul:['Nav skaņas: noklikšķini vienreiz jebkur spēles logā (uz TV). Pārlūki atļauj skaņu tikai pēc klikšķa. Kamēr skaņa nav ieslēgta, redzams 🔇 brīdinājums.',
         'Telefons rāda „Gaida spēles datoru…”: pārbaudi, vai spēle datorā ir atvērta un vai ir internets. Pagaidi 10–20 sekundes vai pārlādē telefona lapu.',
         'Pie komandas ir „nav savienojuma”: telefons ir aizmidzis vai zaudējis internetu – atbloķē to vai pārlādē lapu; komanda atgriezīsies ar saviem punktiem.',
         'Uzvaras dziesma neskan: pārbaudi, vai fails ir izvēlēts šajā pašā pārlūkā, un ka spēles logā ir noklikšķināts. Ar „▶ Klausīties no šī brīža” to var pārbaudīt iepriekš.',
         'Pēc atjauninājuma redzama vecā versija: pārlādē lapu (Cmd + Shift + R vai Ctrl + Shift + R).']},
  ]},
];

function block(b){
  if (b.p) return h('p', {text:b.p});
  if (b.ul) return h('ul', {}, b.ul.map(x => h('li', {text:x})));
  if (b.ol) return h('ol', {}, b.ol.map(x => h('li', {text:x})));
  if (b.tip) return h('div', {class:'tip', text:'💡 ' + b.tip});
  if (b.keys) return h('table', {class:'keys-t'}, h('tbody', {}, b.keys.map(([key, d]) => h('tr', {}, h('td', {}, k(key)), h('td', {text:d})))));
  return null;
}

export function helpMain(){
  const host = lsGet(STORAGE.host, null);
  applyTheme(host && host.theme);
  document.title = 'Instrukcija – Kurš zina?';
  const back = baseUrl() + (params.get('ps') ? '?ps=' + params.get('ps') : '');
  mount(h('div', {class:'help'},
    h('div', {class:'help-top'}, brandEl('44px'), h('a', {class:'btnlink', href: back}, '← Uz spēli')),
    h('h1', {text:'Instrukcija'}),
    h('nav', {class:'toc', 'aria-label':'Saturs'}, h('b', {text:'Saturs'}),
      h('ol', {}, SECTIONS.map(s => h('li', {}, h('a', {href:'#' + s.id, text:s.title}))))),
    SECTIONS.map(s => h('section', {class:'panel', id:s.id}, h('h2', {text:s.title}), s.blocks.map(block))),
    h('p', {class:'muted', style:'text-align:center', text:'Lai jauka spēle! 🎉'})));
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
