# „Kurš zina?” – projekta konteksts

Jeopardy / "Savā spēle" stila viktorīna ģimenes saietam (agrāk „Ziemassvētku spēle”; repo joprojām `xmas-game`). Adrese: **https://kurszina.lv**. Telefoni kalpo kā komandu pogas.
Lietotāja valoda ir latviešu. UI ir 3 valodās (LV / EN / RU, sk. „Valodas”): kodā teksti raksta latviski un ietin `t()`.

## Struktūra
Bez build soļa: pārlūks ielādē ES moduļus tieši. Tāpēc lapai vajag http(s) (GitHub Pages vai lokāls serveris), `file://` nestrādā.
```
index.html              tikai HTML karkass: <div id="app">, CSP <meta>, CSS saites, ikoniņas un skripti
img/                    ikoniņa (no logo): favicon.svg (cilne), icon-32.png (Safari), apple-touch-icon.png (180, telefona sākuma ekrāns)
css/
  fonts.css, fonts/      fonti (Space Grotesk, Unbounded, Archivo Black, Inter; woff2, OFL) – iebūvēti, nevis Google Fonts
  themes.css            4 izskati (`<html data-theme>`): neon (noklusējums), studio, paper, xmas – krāsu/fontu mainīgie,
                        logo stils un Ziemassvētku edition rotājumi (sniegs, emocijzīmes)
  base.css              pogas, ievades lauki, kopīgās klases (krāsas tikai caur mainīgajiem)
  host.css              TV: tabula, punkti, jautājums, QR logs, iestatījumi
  show.css              izloze, rezultāti, bungas, konfeti
  phone.css             telefons (poga, forma) un vadītāja pults / logs
  help.css              instrukcijas lapa (?help)
js/
  main.js               ieejas punkts: izvēlas režīmu pēc URL un ielādē tikai tā kodu (dynamic import)
  config.js             visas konstantes: glabātuves atslēgas, krāsas, limiti, laiki (TIMING)
  data/library.js       jautājumu bibliotēka (📚): 6 tēmas × 15 jautājumi × 3 valodas (LV/EN/RU – tulkojumi tajā pašā secībā), teksts šifrēts (XOR + base64) – ĢENERĒ tools/library.py, nelabo ar roku
  data/questions.js     jaunas spēles tukšā veidne (DEFAULT_CATEGORIES: 1 tukša tēma; DEFAULT_TIEBREAK: []) – repo ir publisks, tāpēc īstu jautājumu ar atbildēm kodā nav
  data/lang/en.js, ru.js  UI tulkojumi: atslēga = latviskais teksts
  data/help/lv|en|ru.js instrukcijas saturs katrā valodā (tāda pati uzbūve)
  lib/                  dom.js (h, mount, qrSvg, confetti, countdownEl), storage.js (localStorage, IndexedDB), util.js,
                        theme.js (applyTheme, logo brandEl, tēmas emocijzīmes), fit.js (fitTitles: tēmu virsraksti šaurās kolonnās – TV tabula un pults; fitLine: gari komandu nosaukumi apbalvojumu kartītēs),
                        i18n.js (t, tk, valodas pārslēgs langSwitch, onLangChange)
  net/peer.js           PeerJS iestatījumi un makeClient (telefona / pults savienojums, kas pats atjaunojas)
  vendor/               PeerJS 1.5.5 un qrcode-generator 1.4.4 (MIT), jsQR 1.4.0 (Apache-2.0, QR lasītājs) – iebūvēti, nevis no CDN; nelabo
  landing.js            sākumlapa (telefonā: izvēle dalībnieks / vadītājs)
  scan.js               QR skenēšana ar kameru lapā (jsQR ielādē tikai tad; pieņem tikai šīs adreses ?join= saites)
  help.js               instrukcijas lapa (?help): saturs js/data/help/<valoda>.js; mainot spēli, atjauno visas 3 valodas
  player.js             komandas telefons
  remote.js             vadītāja pults (telefons) un vadītāja logs (šis dators)
  host/                 TV / vadītājs
    index.js            hostMain: palaišana, ekrāns neaizmieg (keepScreenOn)
    state.js            H (saglabājamie dati), st (īslaicīgais stāvoklis), teamConn un tīri aprēķini
    network.js          PeerJS serveris, stāvokļa sūtīšana, ienākošās ziņas, vadītāja loga kanāls
    game.js             jautājuma gaita (open → answering → reveal → board), atbildes taimeris, „↶ Atsaukt”
    teams.js            pieteikšanās, komandu noņemšana, jauna spēle, pogu pārbaude
    draw.js, finale.js  izloze un rezultāti
    rounds.js           raundi: starpekrāns starp raundiem, „⏭ Nākamais raunds”
    tiebreak.js         izšķirošie jautājumi (neizšķirts 1. vietā)
    checks.js           pārbaudes pirms spēles (preflight)
    audio.js            Web Audio: skaņas efekti un uzvaras dziesma
    media.js            attēlu / melodiju jautājumi: faili IndexedDB, melodijas fragmenta atskaņošana (syncClip, replayClip)
    controls.js         pults komandas (ctl) un taustiņi
    links.js            QR / saišu adreses
    render.js           kurš ekrāns redzams, pārejas starp tiem
    views/              board.js (spēles ekrāns, `boardGrid` – arī priekšskatījumam), join.js (QR), show.js (izloze, rezultāti), setup.js (iestatījumi),
                        preview.js (iestatījumos „👁 Priekšskatījums” – tabula un jautājumi kā uz TV)
test/
  pytest.ini, requirements.txt   pytest + Playwright E2E testi (`python -m pytest test`)
  e2e/
    settings.py         adreses, porti, ierīču izmēri, gaidīšanas laiki
    conftest.py         fiksatori: serveri (palaiž paši), pārlūks, ierīces (devices), host, party, game; JS kļūdas → tests krīt;
                        ja tests krīt – ekrānšāviņi no visām ierīcēm test/screens/failures/
    pages/              Page Objects: host.py (HostPage: .setup, .join, .board, .show), phone.py, remote.py, landing.py (+ HelpPage), base.py
    party.py            Party: TV + telefoni + pults kopā (start, skip_draw_prize, play)
    waits.py            wait_until – ne-DOM nosacījumiem (punkti localStorage)
    rehearsal_report.py spēles mēģinājuma atskaite (test/screens/rehearsal/report.md + ekrānšāviņi pa soļiem)
    media_files.py      testa attēls (PNG) un melodija (WAV) bez ārējām bibliotēkām
    tests/              test_rounds, test_library, test_layout, test_landing, test_settings, test_joining, test_draw, test_question_flow, test_double, test_media, test_finale, test_tiebreak, test_devices,
                        test_host_safety, test_security (viltots telefons: pages/fake_phone.py),
                        test_rehearsal (spēles mēģinājums, marķieris `rehearsal` – parastajā palaišanā izlaists)
  peer-server.js        lokāls PeerJS signalizācijas serveris testiem (127.0.0.1:9000)
  serve.py              statisks HTTP serveris testiem (127.0.0.1:8080)
tools/stamp.py          kešatmiņas versijas un CSP (ar import map sha256) index.html (palaist pirms publicēšanas)
tools/library.py        bibliotēka: `decode > fails ārpus repo` → labo → `encode fails` (atšifrētu failu repo nelikt)
tools/turn-worker.js    Cloudflare Worker (kurszina-turn, workers.dev): īslaicīgas TURN paroles; kopē uz Cloudflare ar roku (README „Cloudflare TURN”)
tools/i18n_keys.py      pārbauda, vai katram t()/tk() tekstam ir EN un RU tulkojums (palaist pēc teksta maiņas)
```
Cikliskie importi starp `host/*` moduļiem ir apzināti: funkcijas tiek sauktas tikai izpildes laikā, nevis ielādējot.

## Režīmi (pēc URL)
- `index.html` bez parametriem → **sākumlapa** (`landingMain`): apraksts, poga „▶ Sākt spēli” un (tikai datorā) „Komanda? Noskenē QR kodu”.
  Datorā poga uzreiz atver `?host`; skārienierīcē (`pointer: coarse`) – izvēle „📷 Esmu dalībnieks” (kamera lapā, `scan.js`) vai „🎛 Esmu vadītājs, spēle ir datorā”
  (tā pati kamera, bet pieņem tikai pults saiti ar `&k=`; komandu kodam – paskaidrojums, kur datorā ir pults QR). Telefonā vadīt spēli bez datora
  sākumlapa nepiedāvā (lietotāja lēmums – 2 izvēles ir skaidrākas); `?host` telefonā joprojām strādā, ja atver tieši.
  Telefona kameras lietotni no lapas atvērt nevar, tāpēc QR kodu lasa pati lapa (`getUserMedia` + jsQR).
  Poga ir droša: jautājumi glabājas vadītāja pārlūkā, cita ierīce redz tikai savu tukšo spēli.
  Izņēmums: datorā, kura pārlūkā jau ir `xmasHost_v1` (vadītāja dators), atveras vadītāja režīms. Telefonā / planšetē (`pointer: coarse`)
  tukšā adrese vienmēr rāda sākumlapu (arī ja telefonā reiz atvērts `?host`).
- `index.html?host` → **TV / vadītājs** (`hostMain`). Glabā stāvokli `localStorage` atslēgā `xmasHost_v1`
  (komandas `{id, name, color, emoji, sound}` – `sound` no `TEAM_SOUNDS` (config.js, sintezētas host/audio.js `TEAM_SOUND`), piešķir automātiski, katrai cita, punkti, jautājumi, izspēlētie jautājumi, `peerId`, pults `key`).
  Komandas netiek iestatītas iepriekš: tās izveidojas, kad telefons piesakās ar nosaukumu (max 8, nosaukumi unikāli).
  QR logā „← Atpakaļ” / Esc (`backFromJoin`): pirms izlozes → iestatījumi (valoda, izskats), spēles laikā → tabula.
- `index.html?join=<peerId>` → **komandas telefons** (`playerMain`). Ievada nosaukumu → „Gatavi!” → gaida spēles sākumu (`started`) → poga.
  Telefons glabā `{id, name}` atslēgā `xmasTeam2_<peerId>` un pēc pārlādes pievienojas atpakaļ ar `re:true`.
- `index.html?join=<peerId>&k=<key>` → **vadītāja pults** (`remoteMain`). Redz atbildes un var vadīt spēli.
- `index.html?presenter=1` → **vadītāja logs** tajā pašā datorā (`remoteMain(..., local=true)`): tas pats pults UI, bet sazinās ar TV logu caur `BroadcastChannel('xmasPresenter_v1')`, nevis PeerJS. Taustiņi strādā arī tajā (ne ar Cmd/Ctrl/Alt). Spēles logs atbild uz `ping` ar `alive`; ja 5 s nav ziņu, vadītāja logs atkal gaida.
- `index.html?help` → **Instrukcija** (`helpMain`): kam spēle domāta, sagatavošana, gaita, taustiņi, problēmas. Bez atbildēm,
  tāpēc droši arī telefoniem; saites no sākumlapas, telefona pieteikšanās un Iestatījumiem (`helpUrl(theme)`). Izskats – no `&theme=` vai vadītāja glabātuves.
  Saites uz instrukciju no spēles ir `target=_blank` ar `rel=opener`: „← Uz spēli” aizver instrukcijas cilni un atgriežas atvērējā
  (atverot spēli vēlreiz, vecā spēles cilne apstātos). Telefons saitē padod izskatu (`&theme=`).
- `index.html?inactive` → cilne apturēta: ja tajā pašā pārlūkā atver vēl vienu vadītāja cilni, vecākā saņem `{t:'hostHere'}` un pāriet uz šo ekrānu, lai divas cilnes nevadītu spēli (un nerādītu rezultātus) reizē. Rāda saglabāto izskatu (`H.theme`).
- `&ps=host:port` → izmanto lokālu PeerJS serveri (tikai testiem). Bez tā izmanto PeerJS bezmaksas mākoni (0.peerjs.com).

## Tīkls
TV dators ir PeerJS "serveris" ar fiksētu ID `lvxmas-xxxxxxxx`. Telefoni ar to savienojas caur WebRTC DataChannel.
- Telefons → TV: `{t:'join', id, name, emoji?, re?}` (`emoji` – tikai no `TEAM_EMOJI` config.js, katrai komandai cita; citādi TV izvēlas brīvu; uz TV / telefoniem / pultī `teamLabel(tm)` = „🦊 Rūķi”) (atbilde kļūdas gadījumā `{t:'err', msg, vars?}` – `msg` ir latviskā atslēga, telefons to tulko), `{t:'buzz'}`, `{t:'remote', k}`,
  `{t:'ctl', a:'open'|'ok'|'bad'|'reveal'|'undo'|'board'|'unlock'|'final'|'music'|'replay'|'next'|'back'|'score', c?, r?, i?, n?, d?}` ('open' tikai, kad TV rāda spēli, nevis iestatījumus / QR logu, un tikai pašreizējā raunda tēmai)
- TV → telefons: `{t:'state', me, started, ...}` (pilns publiskais stāvoklis; `me` = šī telefona komandas indekss; `clock` – atbildes taimeris; `test` – pogu pārbaude), pultij `{t:'host', ...}` (ar jautājumu, atbildi, tabulu un `canUndo`).
  Vadītāja logam caur BroadcastChannel: tas pats `host` stāvoklis; `hello`/`ping`/`bye` → TV, `alive`/`hostHere` → logam.
- Izšķirošā jautājuma laikā pogu spiedienus pieņem tikai no neizšķirtajām komandām (arī ja kāda pievienojas tagad).
- Vienmēr tiek sūtīts **pilns stāvoklis**, nevis izmaiņas. Kurš nospieda pirmais, nosaka pēc tā, kad TV saņēma ziņu.
- Klienti katras 2,5 s pārbauda savienojumu un paši pievienojas atkārtoti (`makeClient`).
- Tiešs savienojums (WebRTC) – vienā Wi-Fi; ja tas neizdodas (Windows ugunsmūris / „Publisks” tīkls, viesu Wi-Fi, mobilie dati, CGNAT) – caur **Cloudflare TURN**.
  PeerJS bezmaksas TURN vairs neeksistē. TURN paroles (6 h; max 60 pieprasījumi / 10 min vienai IP) izsniedz mūsu Cloudflare Worker `https://kurszina-turn.gintarss-lazda.workers.dev/` (`TURN_URL` config.js, kods `tools/turn-worker.js`,
  atslēga tikai Cloudflare: `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`; tikai Origin kurszina.lv). net/peer.js `loadIce()` pirms pirmā savienojuma (TV `startPeer`, `makeClient`),
  gaida max `TIMING.iceFetchMs`; ja neatbild – tikai STUN (`FALLBACK_ICE`); atjauno ik stundu (`refreshIce` maina `iceConfig` saturu – PeerJS to lasa katram jaunam savienojumam). Testos (`&ps=`) – bez TURN.
  Telefons pēc `TIMING.wifiHintMs` (10 s) bez savienojuma rāda 📶 padomu „pārlādē lapu; ja nelīdz – tas pats Wi-Fi, kur dators” (player.js `wifiHint`; ne pie „Gaida spēles datoru…”). Instrukcijā – tas pats.
- **Drošība**: pults kods `H.key` mainās katrai jaunai spēlei (`resetGame`) un ar „🔄 Mainīt pults kodu” (`changeRemoteKey`, network.js);
  nepareizs kods → `{t:'err'}`, pults rāda kļūdu. Ziņu ierobežojums vienam savienojumam (`RATE` config.js: 20/s, pieteikšanās 5 / 10 s), pārējās ignorē.
  CSP: tikai savi faili; `connect-src` – 0.peerjs.com un 127.0.0.1/localhost (testi). Jaunam ārējam resursam CSP jāpapildina tools/stamp.py.
  PeerJS (vendor) uz ziņu `null` iemet kļūdu konsolē – apstājas tikai šīs ziņas apstrāde (tests `test_null_message_does_not_break_the_tv`).
- Pēc TV lapas pārlādes PeerJS ID var būt vēl aizņemts, tāpēc `unavailable-id` tiek atkārtots ik 2,5 s
  (pēc 12 mēģinājumiem ģenerē jaunu ID).

## Izloze
Spēles sākumā (pirmais „▶ Uz spēli” / „Aiziet!”, kad visas komandas savienotas) `startDraw()` nejauši izvēlas komandu, kas izvēlas pirmo jautājumu:
atskaite 5…1 un uzvarētājs ar 🎉 uz TV, telefoniem un vadītāja logā (`state.draw = {n, winner}`). Uzvarētājs arī **pirmais atbild uz pirmo jautājumu** bez pogas spiešanas (`H.firstAnswer` = komandas id, jautājumā `G.bonus`, fāze uzreiz `answering`); pēc ✓/✗/atbildes parādīšanas tiesības beidzas, pēc ✗ pogas atveras pārējām. Notiek vienreiz (`H.drawn`);
„Jauna spēle” vai visu komandu noņemšana to atiestata. Enter / klikšķis / vadītāja loga „Uz tabulu →” aizver uzreiz, citādi pēc 6 s.

## Valodas
LV / EN / RU. **Katra ierīce izvēlas savu** (TV, katrs telefons, pults) ar pārslēgu `langSwitch()`; glabājas šīs ierīces
`localStorage` (`kzLang_v1`), pirmajā reizē – pēc pārlūka valodas (citādi EN; datorā ar esošu `xmasHost_v1` – LV). Valoda netiek sūtīta tīklā.
- Kodā teksts paliek latviski un ir atslēga: `t('Gatavi!')`, ar mainīgajiem `t('Atbild: {name}', {name})`. Tulkojumi – `js/data/lang/en.js`, `ru.js`.
- Teksts, ko tulko vēlāk (TV kļūdas telefonam, savienojuma statusi, konstantes), tiek atzīmēts ar `tk('…')`. TV telefonam sūta latvisko
  atslēgu (`{t:'err', msg, vars}`), telefons to tulko savā valodā. Stāvoklī nesūta gatavus tekstus (izšķirošajam – `tbq: [n, no]`).
- Pēc jebkura UI teksta maiņas: `python3 tools/i18n_keys.py` (jābūt `problems 0`), un pievieno tulkojumu abām vārdnīcām.
- Jautājumi un komandu nosaukumi netiek tulkoti. Spēles nosaukums tiek tulkots: Kurš zina? / Who Knows? / Кто знает? (`appName()`, logo `brandEl`, cilnes virsraksts).
- Mainīgo nosaukumu `t` nelieto citam nolūkam (komandai – `tm`), citādi tas aizsedz `t()`.

## Izskats
Iestatījumos „Izskats” – 4 tēmas (`THEMES` config.js, krāsas css/themes.css), glabājas `H.theme`. TV uzliek to ar `applyTheme()`,
telefoni un vadītāja logs to saņem stāvoklī (`theme`). Jaunas krāsas CSS liek tikai kā mainīgos (`--accent`, `--cell`…), nevis tieši.
„🎄 Ziemassvētku edition” tiek piedāvāta līdz 07.01.2027 ieskaitot (`XMAS_UNTIL`, `availableThemes()`; kartītē apakšā pa labi žetons „⏳ līdz 07.01”); pēc tam izvēlē tās nav,
un saglabātā `xmas` tiek rādīta kā Neons (`effectiveTheme`). Papildus: krītošs sniegs (`#snow` ārpus `#app`), emocijzīmju vītnes, rotājumi uz kartītēm, 🎅 un svētku konfeti.

## Rezultāti
Uzreiz pēc tam, kad aizvērts pēdējais jautājums (vai vadītājs spiež „🏆 Rezultāti”), `startFinale()` (ja rezultāti jau rāda, otrreiz nesākas): uzreiz viena bungu rīboņa (2,6 s),
tad čempions(-i) ar 🏆 un konfeti, un zem tiem visas pārējās vietas reizē (vietas pa vienai netiek atklātas) (`state.final = {rows, shown, drum, champ}`, vienādi punkti = vienāda vieta).
**Neizšķirts 1. vietā** (`host/tiebreak.js`): pirms rezultātiem `maybeTiebreak()` → ievada ekrāns (`st.tb = {teams, n, intro}`, 6 s vai Enter / pults „Sākt jautājumu →”)
→ izšķirošais jautājums (`G.tb` = indekss `H.tiebreak` sarakstā, pārējām komandām pogas bloķētas, punkti nemainās).
Pareizi → `st.tbWinner` un rezultāti (`ranking(winner)` liek uzvarētāju augstāk). Neviens pareizi / „Izlaist” → nākamais (max 3, Iestatījumos „⚔️ Izšķirošie jautājumi”).
Ja beidzas – ekrāns „apķeriet viens otru – paliek neizšķirts” (`st.tb.hug`, 8 s vai Enter) un rezultāti ar kopīgu 1. vietu (`st.tbWinner = -1`); ja jautājumu nav – uzreiz kopīga vieta. Par zemākām vietām izšķirošā jautājuma nav.
Uzvaras dziesma: vadītājs Iestatījumos ievelk/izvēlas savu audio failu; tas glabājas tikai pārlūka IndexedDB
(`xmasGame/files/song`), sākuma laiks `H.songStart`. Atskaņo caur Web Audio (tikai skaņa, bez video). YouTube netiek
izmantots: tā noteikumi neļauj atskaņot tikai skaņu. Repo nedrīkst likt autortiesību aizsargātu mūziku. Bez faila skan fanfaras.
Pārlūks atļauj skaņu tikai pēc klikšķa spēles logā – ja tā nav, TV un vadītāja logā redzams 🔇 brīdinājums.
TV taustiņi rezultātos: Esc – uz tabulu, M – mūzika pauze/turpināt.

## Drošība spēles laikā
- **„✏️ Labot punktus”** (pults, `ctl 'score'` `{i, n, d}`, game.js `adjustScore`): komandai i (nosaukums n – pārbaude) ± d, d tikai no `SCORE_STEPS` (config.js; pultī izvēlas soli).
  Tikai, kad `canAdjust()`: starp jautājumiem (`G.phase` board / reveal), ne izlozē / starpekrānā / izšķirošajā / rezultātos; pultij `canScore`, ja nav – panelis aizveras
  (atvērts panelis slēpj augšējo punktu rindu). Labojums tiek pieskaitīts arī „Atsaukt” sarakstiem, tāpēc U to neatceļ; pieskaitītais sedz šīs komandas
  vēl neatdoto sodu (`G.penalties`, arī sarakstos) – „Atcelt” / pārlāde to neatdod otrreiz; notīra `st.tbWinner`.
- **„↶ Atsaukt”** (U, pults `ctl 'undo'`): pirms katra ✓/✗ `snapshot()` (game.js) saglabā `st.G`, punktus, `used`, `chooser`, `firstAnswer` → `st.undo`.
  `undo()` atjauno pēdējo (komanda atkal atbild), arī pēc „Uz tabulu”. `st.undo` notīra `resetQuestion()` (nākamais jautājums, rezultāti, komandu noņemšana)
  un izšķirošā jautājuma aizvēršana. Pultij stāvoklī `canUndo`.
- **Dators neaizmieg**: `keepScreenOn()` host/index.js (Wake Lock, atkārto pēc cilnes paslēpšanas / klikšķa).
- **Pogu pārbaude** (`st.btnTest = {pressed:Set(id)}`, teams.js `toggleBtnTest`/`testPress`): iestatījumos un QR logā; telefoniem stāvoklī `test:[indeksi]`,
  tie rāda pogu, kamēr `!started`; spiediens → skaņa un 🔔 pie komandas. Beidzas, kad spēle sākas (`goGame`, `closeJoin`).
- **🔊 Pārbaudīt skaņu** (dziesmas sadaļā): fanfaras.
- **Slepenie dubultie jautājumi** (`H.doubleOn`, `H.doubleN` ≤ `MAX_DOUBLES` (3) un ≤ ierakstīto jautājumu; iestatījumos „Noteikumi” ķeksītis → skaits; arī failā):
  `pickDoubles()` (draw.js) izvēlas nejauši izlozē (vai mainot iestatījumu spēles laikā) starp neizspēlētajiem → `H.doubles` (qKey); `remapUsed` tos pārbīda.
  Raunds / tēma, kas pievienota pēc izlozes: `topUpDoubles()` (esošos nemaina) – `goGame()` (no iestatījumiem uz spēli) un `startRound()`.
  Izlozes balvas jautājums nav dubultais (`moveDouble`). Atverot: `G.double`, `G.splash` – uz TV `TIMING.doubleSplashMs` „💣 DUBULTAIS JAUTĀJUMS!” + skaņa,
  telefoniem nekas īpašs; tad parasti. Punkti `qPoints()` ×2 (arī mīnuss, ja `H.minus`). Kur tie ir, redz tikai pults telefons
  (`remoteState(true)` → `cats[].vals[].dbl`), ne vadītāja logs. Izspēlētais dubultais tabulā – 💣.
- **Apbalvojumi** (`js/lib/awards.js`: `AWARDS`, `computeAwards`, `awardText` – kopīgs TV, pultij un telefoniem): statistika `H.stats[team.id] =
  {first:[ms], ok, bad, run, best, dbl, timeUp}` tiek skaitīta game.js (izšķirošie jautājumi neskaitās; „Atsaukt” – snapshot, „Atcelt” – `G.stats0`; „Jauna spēle” nonullē).
  `startAwards()` finale.js: `TIMING.awardsDelayMs` pēc čempiona, tad ik `awardStepMs` nākamais (`st.fin.awards = {list, shown}`); tikai ar pamatu, vienādi → vairākas komandas; bez mierinājuma balvas.
  Stāvoklī `final.awards` (parādītie) un `awardsOf`.
- **Spiešanas secība**: `buzzTime(order, n)` (lib/util.js) – pirmajam laiks („0,42 s”), pārējiem starpība („+0,09 s”, ⚡ ja < 0,1 s); `fmtSec` – komats LV/RU, punkts EN.
  TV `.order`, vadītāja logs / pults, telefonā „jūs: +…”.
- **Atbildes taimeris** (`H.answerTime` s, noklusējums 10, 0 = izslēgts; iestatījumos „Noteikumi”, arī failā): `startAnswerTimer()` game.js, kad sākas `answering`
  (spiediens vai izlozes balva; pēc „Atsaukt” – no jauna). Pēdējās 3 s tikšķ, beigās `G.timeUp` + signāls; ✗ automātiski NElieto.
  Ierīcēm stāvoklī `clock: {left, total, up}`; `countdownEl()` / `stampClock()` lib/dom.js (beigu brīdi aprēķina, saņemot stāvokli).
- **`H.qDirty`**: jautājumu / izšķirošo labojumi (`saveQ`) → brīdinājums iestatījumos un pārbaudēs pirms spēles; notīra „⬇ Saglabāt failā” un ielāde no faila.

## Jauna spēle
Punkti, izspēlētie jautājumi un komandas glabājas `localStorage`, lai pārlāde nepazaudētu spēli. Atverot lapu ar nepabeigtu
spēli, vadītājam jautā: turpināt / jauna spēle ar tām pašām komandām / jauna spēle ar jaunām komandām (`resetGame`).

## Jautājumi
Vienā tēmā max `MAX_QUESTIONS` (5) jautājumi: „+ Jautājums” 6. reizē rāda kļūdu tēmā; ielādējot no faila, liekos nogriež (ar paziņojumu).
Tēmas max `MAX_CATS` (6) **vienā raundā**: „+ Tēma” 7. reizē – kļūda.
**📚 Bibliotēka** (setup.js `libraryEl`, `addFromLibrary`): tēma pašreizējam raundam izvēlētajā valodā (`st.libLang`, sākumā – ierīces valoda; tēmas nosaukums `tp.name[lang]`, dati `tp.data[lang]`),
katrai vērtībai nejauši 1 no 3 (vispirms vēl neizmantotie – jebkurā valodā, tāpēc tā pati tēma citā valodā neatkārto jautājumus); tā pati tēma raundā otrreiz (arī citā valodā) – kļūda;
ja raundā ir neaiztikta tukša tēma (bez nosaukuma vai „Jauna tēma” jebkurā valodā – `inAllLangs`) – aizstāj to. Atbildes kodā šifrētas – tas nav īsts slepenums, tikai pret meklēšanu.
**Raundi** (līdz `MAX_ROUNDS` (3)): katrai tēmai `cat.round` (0…); `fixRounds()` (state.js) sakārto (trūkstošs – pa 6 tēmām, tukšie raundi izlaisti); `H.round` paliek pie tā paša raunda, mainās tikai numurs – pēc katra labojuma iestatījumos un ielādējot.
Iestatījumos cilnes „1. raunds (n)”, „+ Raunds”, pie tēmas izvēle „Raunds”; `H.roundMult` (noklusējums ieslēgts) – n. raundā vērtība ×n (`qValue`, `curQ()` jau atgriež reizināto); tad iestatījumos 2.–3. raunda vērtību lauki rāda reizināto un ir bloķēti (`.autoval`, glabātās vērtības nemainās).
Spēlē `H.round` – tabula, pults (`cats[].ci`) un `ctl 'open'` tikai šī raunda tēmām. Raunda pēdējais jautājums aizvērts → `startRoundBreak()` (rounds.js, `st.rb = {round, starter}`,
sāk komanda ar vismazāk punktiem, vienādi – nejauši) → Enter / pults „Sākt raundu →” (`ctl 'board'`) → `startRound()` (neizmantotā izlozes balva `H.firstAnswer` beidzas); Esc / `ctl 'back'` → atpakaļ (`st.rbUndo` – „Atsaukt” strādā).
„⏭ Nākamais raunds” (`ctl 'next'`, `canNextRound()`) – agrāk. Pēdējā raundā → rezultāti. `allUsed()` = pašreizējais raunds izspēlēts un nākamā nav. Dubultie – `H.doubleN` katrā raundā.
Ielādējot no faila: līdz 6 tēmām katrā raundā (lieko nogriež ar paziņojumu); vecs fails bez raundiem – automātiski pa 6.
**Pārbaudes pirms spēles** (`host/checks.js`, `preflight()`): „▶ Uz spēli”, kamēr `!H.drawn`, vispirms pārbauda – jautājums bez atbildes, tēma bez nosaukuma / jautājumiem,
tukšs jautājums, > MAX_CATS tēmas, 1 komanda, nav izšķirošo / bez atbildes. Ja kas atrasts – logs (`st.preflight`) ar „← Labot” / „Sākt tik un tā →” (`goGame`);
nav neviena jautājuma → tikai „← Labot” (`block`). Atbildes lauks bez atbildes iestatījumos sarkans. QR logā „Aiziet!” ar 1 komandu prasa apstiprinājumu.
Vecos datos ar vairāk jautājumiem tēmā redzams brīdinājums (dati netiek dzēsti paši).
Jautājums bez teksta (`isBlank`) tabulā ir pelēks, nav atverams un neskaitās spēles beigām (`isDone`, `allUsed`). Vērtības – veseli skaitļi 0…`MAX_VALUE` (100 000; `cleanValue` state.js, arī no faila un ielādējot); punkti – `cleanScore`.
Ielāde no faila: nederīgas tēmas / jautājumus / izšķirošos izlaiž (paziņo, cik); ja nav nevienas derīgas tēmas – fails netiek ielādēts.
Komandas nosaukumu iestatījumos nevar padarīt tukšu vai tādu pašu kā citai (lauks iekrāsojas sarkans, saglabājas iepriekšējais).
TV punktu josla vienmēr vienā rindā (8 komandas uz 720p neaizsedz tabulu); tēmas nosaukums max 3 rindas (telefonā 4).
Tēmu virsraksti (`fitTitles`, lib/fit.js): visām tēmām viens burtu izmērs, vārdus nepārrauj; ja neietilpst – pārnes pa zilbēm ar defisi (`syllables`), min 9 px (pultī 8).
Jautājuma / tēmas dzēšana un pārkārtošana spēles laikā – vienmēr caur `remapAll()` (state.js): pārbīda `H.used`, `H.doubles`, atvērto `st.G` un „Atsaukt” sarakstus (`st.undo`, `rbUndo`, `finUndo`); izdzēsts atvērtais jautājums → kā „Atcelt”. Jauns stāvoklis ar jautājuma pozīciju (c, r vai qKey) jāpārbīda tur.
**Pārkārtošana** (setup.js `swapQs` / `swapCats`, pogas ↑ ↓): jautājumi tēmā apmainās vietām, **vērtības paliek vietā**; tēmas – tikai sava raunda robežās. Izspēlētie, dubultie, atvērtais jautājums un „Atsaukt” (`remapAll`) pārvietojas līdzi.
**👁 Priekšskatījums** (views/preview.js, `st.preview = {round, c, r, answer}`): raunda tabula (`boardGrid(round, go, fresh=true)`) un jautājums ar tām pašām klasēm kā TV (`.qwrap`, `mediaEl`); melodija – `previewClip` (fragments kā spēlē). Spēlei un telefoniem neko nemaina; aizveras ar Esc / „✕ Aizvērt”, ejot uz spēli (`goGame`), un katru reizi atverot iestatījumus (`showSetup`). Šaurā ekrānā (vadītājs telefonā) uzraksts un ✕ ir augšā (`.pvbar`, `.pvx`), redzami arī ritinot; attēls jautājumā min. `min(25vh,160px)`. Punktu labošana iestatījumos atceļ veco izšķirošā jautājuma uzvarētāju (`st.tbWinner`).

**Attēlu / melodiju jautājumi** (`host/media.js`): jautājumā `q[3] = {type:'img'|'audio', id, name, start?, dur?}` (`mediaOf`, `hasQuestion` state.js – jautājums ar failu bez teksta arī ir derīgs).
Fails – tikai pārlūka IndexedDB (`media:<id>` → `{name, blob}`), failā (⬇ Saglabāt) tikai apraksts; ja faila nav (`mediaMissing`) – sarkans iestatījumos un pārbaudēs pirms spēles.
Dzēšot jautājumu / tēmu / failu – `dropMediaOf` / `removeMedia` izdzēš failu; ielāde no faila failus NEdzēš (atkārtota ielāde tos atgūst).
Attēls: uz TV liels (`.qimg`), lasīšanas laiks kā parasti. Melodija: skan uzreiz, pogas atveras pēc tā paša `H.delay` kā citiem jautājumiem (arī dubultajam; ja fragments beidzas agrāk – tad, `clipDone`), `syncClip()` (render.js `refresh`) skan, kamēr `reading` / `open`
(vai izlozes balva / `G.replay`), apstājas pie spiediena, pēc ✗ turpinās; `G.clip` – atskaņojuma nr. (jauns jautājums = no sākuma); „🔁 Melodija vēlreiz” (R, `ctl 'replay'`).
Atskaņo ar `HTMLAudioElement` (lieli faili netiek atkodēti atmiņā).
Paraugi iestatījumos („▶ Klausīties” – `previewClip`, `clipPlayingOf(m)` tikai skanošajai; uzvaras dziesma – `playSong(start, true)`) skan pa vienam un apstājas, ejot uz spēli (`goGame`: `stopClip`, `stopSongPreview`). Telefoni attēlu / melodiju nesaņem; pultij `media`, `clipOn`, tabulā `md`.

## Spēles fāzes (`G.phase`)
`board` → (izvēlas jautājumu) → `reading` (pogas bloķētas `H.delay` sekundes; spiedējs par agru dabū 1 s sodu)
→ `open` → (pirmā nospiešana) → `answering` → ✓ `reveal` (+punkti, komanda izvēlas nākamo)
  vai ✗ (−punkti, ja `H.minus`; komanda bloķēta; atpakaļ uz `open` pārējām) → `reveal` → `board`.
Ja visas komandas atbildējušas nepareizi, atbilde tiek parādīta automātiski.
„Atcelt” / Esc pirms atbildes parādīšanas: jautājums paliek neizspēlēts, par nepareizām atbildēm atņemtie punkti (`G.penalties`)
un šajā jautājumā iztērētā izlozes balva (`G.bonusOwner`) tiek atdoti (`refundOpen` state.js). Pēc atbildes parādīšanas punkti paliek.
TV pārlāde jautājuma vidū – tāpat kā „Atcelt”: `save()` glabā `H.openQ` (sods, balva, statistika – arī ja mainījusies tikai statistika), `loadHost()` to atdod.

## Testēšana
```bash
npm install                                   # PeerJS serveris testiem
pip install -r test/requirements.txt && python -m playwright install chromium
python -m pytest test                         # serverus (9000, 8080) palaiž pats; ekrānšāviņi – test/screens/
python -m pytest test -k tiebreak             # viens tests / tēma
python -m pytest test -m rehearsal -s         # spēles mēģinājums (~45 s): 8 telefoni + pults, pilna spēle → test/screens/rehearsal/report.md
# TEST_SONG=/ceļš/uz/faila.wav – pārbauda arī uzvaras dziesmu; CHROME_PATH=… – izmanto instalēto Chrome
# TEST_HTTP_PORT=8081 – ja 8080 jau aizņem cita projekta kopija (testi izmanto jau palaistu serveri – tad ielādētu TĀ kodu)
```
Visiem testiem jābūt `passed` (dziesmas testi `skipped` bez TEST_SONG).
**Spēles mēģinājums** (`test_rehearsal.py`, pirms īstas spēles vai pēc lielām izmaiņām): 8 telefoni (320…414 px, LV/EN/RU) un pults spēlē visu spēli –
izloze, vienlaicīgi spiedieni, ✓ / ✗ / ↶, telefona pārlāde, 2 raundi ar dubultajiem, starpekrāns, izšķirošais, rezultāti un apbalvojumi. Pēc katra soļa:
punkti = aprēķinātie, neviens ekrāns nav platāks par ierīci, poga redzama visa. Izlozes uzvarētājs ir nejaušs, tāpēc katrs palaidiens nedaudz atšķiras.
Jauns tests: selektori tikai lapu objektos (`pages/`), testā – darbības un `expect()`; katrs tests neatkarīgs (fiksators `game` = sākta spēle).
Stāvokli sagatavo ar `host.set_state(...)` / `host.set_timing(...)`, nevis spēlējot garu ceļu.
Pēc teksta maiņas arī `python3 tools/i18n_keys.py` → `problems 0`.

## Publicēšana
**Pirms katra commit, kas maina `js/` vai `css/`: `python3 tools/stamp.py`.** Tas index.html ieraksta versijas (`?v=<hash>`, import map),
citādi pārlūki līdz 10 min rāda vecos moduļus (dinamiski ielādētos JS neatjauno pat Ctrl/Cmd+Shift+R).
GitHub Pages: repo Settings → Pages → Deploy from branch `main` / root. Savs domēns **kurszina.lv** (fails `CNAME` – nedzēst):
DNS – Cloudflare (nameserveri NIC.lv), 4 A ieraksti uz GitHub Pages IP + `www` CNAME → `gintarslazda.github.io`, visi „DNS only” (pelēks mākonis,
citādi GitHub neizsniedz HTTPS sertifikātu); „Enforce HTTPS” ieslēgts. Vecā adrese gintarslazda.github.io/xmas-game pārsūta uz kurszina.lv.
Pārlūka dati (`localStorage`, IndexedDB) ir katrai adresei atsevišķi.
Telefoniem lapa jāatver caur https (nevis `file://`).

## Konvencijas
- Lietotāja un citu ierīču dati DOM tiek likti tikai ar `textContent` (palīgfunkcija `h()`), nekad ar `innerHTML`.
  Vienīgais izņēmums ir QR SVG, ko ģenerē bibliotēka.
- Bez ietvariem un build rīkiem: faili tiek publicēti tieši tādi, kādi ir repo.
- Konstantes – `js/config.js`, dati – `js/data/`, stili – `css/`. Nekādu iekļauto stilu blokus `index.html`.
