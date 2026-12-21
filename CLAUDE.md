# Ziemassvētku spēle – projekta konteksts

Jeopardy / "Savā spēle" stila viktorīna ģimenes saietam. Telefoni kalpo kā komandu pogas.
Lietotāja valoda ir latviešu, un visam UI tekstam jābūt latviski.

## Struktūra
- `index.html`: visa lietotne vienā failā (HTML + CSS + JS, bez build soļa).
  - Faila sākumā ir iebūvētas bibliotēkas: **PeerJS 1.5.5** un **qrcode-generator 1.4.4** (abas MIT).
    Tās netiek ielādētas no CDN, tāpēc šos garos `<script>` blokus nelabo.
  - Lietotnes kods ir pēdējā `<script>` blokā.
- `test/e2e.py`: Playwright E2E tests (TV + 2 telefoni + pults).
- `test/peer-server.js`: lokāls PeerJS signalizācijas serveris testiem (127.0.0.1:9000).

## Režīmi (pēc URL)
- `index.html` bez parametriem → **sākumlapa** („noskenē QR kodu”, `landingMain`), lai telefoni neredzētu jautājumus.
  Izņēmums: pārlūkā, kurā jau ir `xmasHost_v1` (vadītāja Mac), atveras vadītāja režīms.
- `index.html?host` → **TV / vadītājs** (`hostMain`). Glabā stāvokli `localStorage` atslēgā `xmasHost_v1`
  (komandas `{id, name, color}`, punkti, jautājumi, izspēlētie jautājumi, `peerId`, pults `key`).
  Komandas netiek iestatītas iepriekš: tās izveidojas, kad telefons piesakās ar nosaukumu (max 8, nosaukumi unikāli).
- `index.html?join=<peerId>` → **komandas telefons** (`playerMain`). Ievada nosaukumu → „Gatavi!” → gaida spēles sākumu (`started`) → poga.
  Telefons glabā `{id, name}` atslēgā `xmasTeam2_<peerId>` un pēc pārlādes pievienojas atpakaļ ar `re:true`.
- `index.html?join=<peerId>&k=<key>` → **vadītāja pults** (`remoteMain`). Redz atbildes un var vadīt spēli.
- `index.html?presenter=1` → **vadītāja logs** tajā pašā datorā (`remoteMain(..., local=true)`): tas pats pults UI, bet sazinās ar TV logu caur `BroadcastChannel('xmasPresenter_v1')`, nevis PeerJS. Taustiņi strādā arī tajā.
- `&ps=host:port` → izmanto lokālu PeerJS serveri (tikai testiem). Bez tā izmanto PeerJS bezmaksas mākoni (0.peerjs.com).

## Tīkls
TV dators ir PeerJS "serveris" ar fiksētu ID `lvxmas-xxxxxxxx`. Telefoni ar to savienojas caur WebRTC DataChannel.
- Telefons → TV: `{t:'join', id, name, re?}` (atbilde kļūdas gadījumā `{t:'err', msg}`), `{t:'buzz'}`, `{t:'remote', k}`, `{t:'ctl', a:'open'|'ok'|'bad'|'reveal'|'board'|'unlock', c?, r?}`
- TV → telefons: `{t:'state', me, started, ...}` (pilns publiskais stāvoklis; `me` = šī telefona komandas indekss), pultij `{t:'host', ...}` (ar jautājumu, atbildi un tabulu)
- Vienmēr tiek sūtīts **pilns stāvoklis**, nevis izmaiņas. Kurš nospieda pirmais, nosaka pēc tā, kad TV saņēma ziņu.
- Klienti katras 2,5 s pārbauda savienojumu un paši pievienojas atkārtoti (`makeClient`).
- Pēc TV lapas pārlādes PeerJS ID var būt vēl aizņemts, tāpēc `unavailable-id` tiek atkārtots ik 2,5 s
  (pēc 12 mēģinājumiem ģenerē jaunu ID).

## Izloze
Spēles sākumā (pirmais „▶ Uz spēli” / „Aiziet!”, kad visas komandas savienotas) `startDraw()` nejauši izvēlas komandu, kas izvēlas pirmo jautājumu:
atskaite 5…1 un uzvarētājs ar 🎉 uz TV, telefoniem un vadītāja logā (`state.draw = {n, winner}`). Notiek vienreiz (`H.drawn`);
„Jauna spēle” vai visu komandu noņemšana to atiestata. Enter / klikšķis / vadītāja loga „Uz tabulu →” aizver uzreiz, citādi pēc 6 s.

## Rezultāti
Kad aizvērts pēdējais jautājums (vai vadītājs spiež „🏆 Rezultāti”), `startFinale()`: bungu rīboņa, komandas atklātas no pēdējās vietas
uz augšu, tad čempions(-i) ar 🏆 un konfeti (`state.final = {rows, shown, drum, champ}`, vienādi punkti = vienāda vieta).
Uzvaras dziesma: YouTube saite Iestatījumos (`H.songUrl`, sākums `H.songStart`, tiek nolasīts arī no saites `t=`).
Atskaņotājs `#ytbox` atrodas ārpus `#app` (lai pārzīmēšana to neizdzēš) un ir redzams stūrī, kamēr skan. Ja video
nevar iegult (kļūda 101/150) vai pārlūks bloķē skaņu, skan sintezētas fanfaras. Repo nedrīkst likt autortiesību aizsargātu mūziku.
Pārlūks atļauj skaņu tikai pēc klikšķa spēles logā – ja tā nav, TV un vadītāja logā redzams 🔇 brīdinājums.
TV taustiņi rezultātos: Esc – uz tabulu, M – mūzika pauze/turpināt.

## Jauna spēle
Punkti, izspēlētie jautājumi un komandas glabājas `localStorage`, lai pārlāde nepazaudētu spēli. Atverot lapu ar nepabeigtu
spēli, vadītājam jautā: turpināt / jauna spēle ar tām pašām komandām / jauna spēle ar jaunām komandām (`resetGame`).

## Spēles fāzes (`G.phase`)
`board` → (izvēlas jautājumu) → `reading` (pogas bloķētas `H.delay` sekundes; spiedējs par agru dabū 1 s sodu)
→ `open` → (pirmā nospiešana) → `answering` → ✓ `reveal` (+punkti, komanda izvēlas nākamo)
  vai ✗ (−punkti, ja `H.minus`; komanda bloķēta; atpakaļ uz `open` pārējām) → `reveal` → `board`.
Ja visas komandas atbildējušas nepareizi, atbilde tiek parādīta automātiski.

## Testēšana
```bash
npm install
npm run peer          # 1. terminālis: PeerJS serveris uz 127.0.0.1:9000
python -m http.server 8080   # 2. terminālis: projekta saknē
pip install playwright && python -m playwright install chromium
python test/e2e.py    # 3. terminālis; ekrānšāviņi tiek saglabāti test/screens/
# TEST_YT='https://www.youtube.com/watch?v=…' – pārbauda arī uzvaras dziesmu; CHROME_PATH=… – izmanto instalēto Chrome
```
Gaidāmā izvade beidzas ar `reconnect after host reload OK` un `ERRORS []`.

## Publicēšana
GitHub Pages: repo Settings → Pages → Deploy from branch `main` / root.
Telefoniem lapa jāatver caur https (nevis `file://`).

## Konvencijas
- Lietotāja un citu ierīču dati DOM tiek likti tikai ar `textContent` (palīgfunkcija `h()`), nekad ar `innerHTML`.
  Vienīgais izņēmums ir QR SVG, ko ģenerē bibliotēka.
- Bez ietvariem un build rīkiem: lai paliek viens fails, kuru var vienkārši augšupielādēt.
