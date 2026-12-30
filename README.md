# Kurš zina?

Viktorīna "Savas spēles" stilā: jautājumu tabula uz TV, komandu telefoni kā pogas, vadītāja pults telefonā.
Iestatījumos var izvēlēties izskatu: Neons, Studija, Papīrs vai 🎄 Ziemassvētku edition (piedāvāta līdz 07.01.2027).

Valodas: latviešu, angļu, krievu – katra ierīce izvēlas savu (pārslēgs LV / EN / RU). Spēles nosaukums: Kurš zina? / Who Knows? / Кто знает?

Pilna instrukcija spēlētājiem un vadītājam: `…/?help` (saite **📖 Instrukcija** sākumlapā, telefonā un Iestatījumos).

## Palaišana
1. Datorā, kas pieslēgts TV, atver `https://kurszina.lv` un spied **▶ Sākt spēli** (tas pats, kas `…/?host`). Nākamreiz tajā pašā pārlūkā spēle atveras uzreiz. Jautājumi glabājas tikai šī datora pārlūkā – cita ierīce, kas nospiež pogu, redz tikai savu tukšo spēli.
   Telefonā / planšetē „▶ Sākt spēli” piedāvā izvēli: **📷 Esmu dalībnieks** (komandu QR kodu skenē kamera lapā) vai **🎛 Esmu vadītājs, spēle ir datorā** (kamera lapā noskenē pults QR kodu no datora Iestatījumiem – telefons kļūst par pulti); tur sākumlapa rādās vienmēr.
2. Iestatījumos sagatavo jautājumus (max 6 tēmas raundā, vienā tēmā max 5; gatavas tēmas – **📚 Bibliotēka**, latviski / angliski / krieviski) un izšķirošos jautājumus, tad spied **▶ Uz spēli**.
   Ar **↑ ↓** jautājumu pārvieto citā vietā tēmā (vērtība paliek vietā) vai maina tēmu secību. **👁 Priekšskatījums** rāda raunda tabulu un katru jautājumu (ar attēlu / melodiju) tieši tā, kā uz TV – spēlei tas neko nemaina.
   Spēle pārbauda, vai nekas nav aizmirsts (jautājumi bez atbildēm, tukšas tēmas, izšķirošie jautājumi, tikai 1 komanda), un parāda sarakstu: **← Labot** vai **Sākt tik un tā →**.
3. Komandas noskenē QR kodu (ar telefona kameru vai kurszina.lv → **▶ Sākt spēli** → **📷 Esmu dalībnieks**), telefonā ievada savu komandas nosaukumu, izvēlas emocijzīmi (🦊 🐼 🚀 …, redzama uz TV) un spiež **Gatavi!**. Katra komanda automātiski saņem savu pogas skaņu (🔔 zvans, 📯 taure, 🦆 pīle …), kas skan no TV.
   Labāk, ja telefoni ir tajā pašā Wi-Fi, kur dators (tiešs savienojums – ātrākais). Ja tiešs savienojums neizdodas (mobilie dati, viesu Wi-Fi, Windows ugunsmūris), telefons savienojas caur Cloudflare TURN starpniekserveri. Ja telefons 10 s nevar savienoties, tas parāda 📶 padomu. Uz ekrāna redzams, kuras komandas ir pieteikušās un gaida. Kad visi ir klāt, spied **Aiziet!** – izloze nosaka, kura komanda sāk.
4. Vadītāja pults QR kods ir Iestatījumos (tavam telefonam). Katrai jaunai spēlei tas mainās; „🔄 Mainīt pults kodu” – ja kods nonācis pie citiem.
5. Pirms sākuma: **🔔 Pārbaudīt pogas** (katra komanda nospiež pogu telefonā – uz TV iedegas 🔔) un **🔊 Pārbaudīt skaņu** (vai skaņa nāk no TV).
6. Ja dators ir pieslēgts TV ar HDMI (paplašināts ekrāns): spied **🖥 Vadītāja logs**, spēles logu pārvelc uz TV un ieslēdz pilnekrānu, bet vadītāja logu (ar atbildēm) atstāj datora ekrānā.

## Spēles laikā
- **Atbildes taimeris**: pēc pogas nospiešanas skaitās laiks (Iestatījumos „Noteikumi”, noklusējums 10 s, 0 = bez taimera). Kad laiks beidzies – signāls un „⏰ Laiks!”; ✓ / ✗ izlemj vadītājs.
- **🎬 Raundi** (Iestatījumos „Jautājumi” → „+ Raunds”, līdz 3, katrā līdz 6 tēmām): uz TV tikai pašreizējā raunda tabula; pēc raunda – starpekrāns ar punktiem, nākamo sāk komanda ar vismazāk punktiem; nākamajos raundos punkti ×2 / ×3 (2. / 3. raunda vērtības iestatījumos aprēķinās pašas un ir bloķētas; lai rakstītu savas, izņem ķeksīti); „⏭ Nākamais raunds” – pabeigt raundu agrāk.
- **🎲 Slepenie dubultie jautājumi** (Iestatījumos „Noteikumi”, 1–3): ×2 punkti (arī mīnuss). Uz TV pirms jautājuma – „💣 DUBULTAIS JAUTĀJUMS!”; kur tie ir, iepriekš redz tikai vadītāja pults telefonā.
- **Spiešanas secība**: uz TV, pultī un telefonā redzams, kura komanda nospieda kā otrā, trešā un cik tuvu (piem. „2. Brieži +0,09 s”, ⚡ ja < 0,1 s).
- **🖼 🎵 Attēlu un melodiju jautājumi**: jautājumam pievieno attēlu (uz TV liels) vai melodiju (skan no TV, pogas atveras uzreiz, nospiežot – apstājas, pēc ✗ turpinās; R – vēlreiz). Attēls līdz 15 MB, melodija līdz 60 MB; faili paliek tikai pārlūkā.
- **🎖 Apbalvojumi** pēc čempiona (~7 s, pa vienam): Ātrākie pirksti, Snaiperi, Drosmīgākie, Karstā sērija, Sapieri, Mierīgie prāti, Laika ķērāji – katram viena teikuma paskaidrojums.
- **↶ Atsaukt**: atgriež nejauši nospiestu ✓ / ✗ (punkti atpakaļ, komanda atbild vēlreiz), kamēr nav atvērts nākamais jautājums.
- **Atcelt** jautājumu pirms atbildes: atņemtie punkti un izlozes balva tiek atdoti, jautājums paliek tabulā. Tas pats notiek, ja TV lapu pārlādē jautājuma laikā.
- Datora ekrāns spēles laikā neaizmieg. Ja jautājumi mainīti, Iestatījumos atgādina tos **⬇ Saglabāt failā** (tie glabājas tikai pārlūkā).

## Taustiņi (spēles logā un vadītāja logā)
Enter / P: pareizi · N / Backspace: nepareizi · A: rādīt atbildi · U: atsaukt pēdējo ✓/✗ · R: melodija vēlreiz · Esc: uz tabulu / atcelt jautājumu · Atstarpe: atvērt pogas uzreiz
Izlozē un neizšķirtā ekrānos: Enter / Atstarpe – tālāk · Starp raundiem: Enter – sākt raundu, Esc – atpakaļ · Rezultātos: Esc – uz tabulu, M – mūzika pauze/turpināt
QR logā: Esc – atpakaļ · Priekšskatījumā: ← → – cits jautājums, A – atbilde, R – melodija vēlreiz, Esc – uz tabulu / aizvērt

Tehniskās detaļas un testi ir aprakstīti `CLAUDE.md`.

## Koda struktūra
- `index.html`: tikai lapas karkass.
- `css/`: stili (izskati, pamata, TV, šova momenti, telefons, instrukcija). `css/fonts/`: fonti (OFL), iebūvēti – lapa neielādē neko no Google vai citiem serveriem, izņemot PeerJS savienojumu.
- `js/config.js`: visi iestatījumi un konstantes. `js/data/questions.js`: jaunas spēles tukšā veidne. `js/data/library.js`: jautājumu bibliotēka (šifrēta, labo ar `tools/library.py`).
- `js/data/lang/`: angļu un krievu tulkojumi. `js/data/help/`: instrukcijas saturs trīs valodās.
- `js/host/`: TV un vadītāja loģika, ekrāni ir `js/host/views/`. `js/player.js`: komandas telefons. `js/remote.js`: vadītāja pults un logs. `js/help.js`: instrukcija.
- `js/landing.js`: sākumlapa (telefonā – dalībnieks / vadītājs). `js/scan.js`: QR skenēšana ar kameru lapā.
- `js/vendor/`: PeerJS, qrcode-generator (MIT) un jsQR (Apache-2.0, QR lasītājs) – iebūvēti, nevis no CDN.
- `tools/turn-worker.js`: Cloudflare Worker, kas izsniedz īslaicīgas TURN paroles (sk. „Cloudflare TURN”).
- `tools/stamp.py`: kešatmiņas versijas un drošības politika (CSP) index.html (pirms publicēšanas). `tools/i18n_keys.py`: pārbauda, vai visi teksti ir iztulkoti.

Lapa jāatver caur http(s) (GitHub Pages vai `python3 test/serve.py`), nevis kā failu no diska.

## Cloudflare TURN
Ja telefons nevar savienoties ar datoru tieši, dati iet caur Cloudflare TURN (bez maksas līdz 1000 GB mēnesī). Atslēga glabājas tikai Cloudflare:
1. Cloudflare panelī **Realtime → TURN Server → Create** – saglabā atslēgas ID un slepeno kodu (rāda tikai vienreiz).
2. **Workers & Pages → Create → Worker** (nosaukums, piem., `kurszina-turn`) → **Edit code** → iekopē `tools/turn-worker.js` → **Deploy**.
3. Worker **Settings → Variables and Secrets**: `TURN_KEY_ID` (Text) un `TURN_KEY_API_TOKEN` (Secret).
Spēle paroles prasa no Worker adreses `https://kurszina-turn.gintarss-lazda.workers.dev/` (`TURN_URL` js/config.js; CSP – tools/stamp.py). Ja Worker neatbild, spēle strādā kā agrāk (tikai tiešs savienojums).
