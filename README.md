# Kurš zina?

Viktorīna "Savas spēles" stilā: jautājumu tabula uz TV, komandu telefoni kā pogas, vadītāja pults telefonā.
Iestatījumos var izvēlēties izskatu: Neons, Studija, Papīrs vai 🎄 Ziemassvētku edition.

Valodas: latviešu, angļu, krievu – katra ierīce izvēlas savu (pārslēgs LV / EN / RU).

Pilna instrukcija spēlētājiem un vadītājam: `…/?help` (saite **📖 Instrukcija** sākumlapā, telefonā un Iestatījumos).

## Palaišana
1. Publicē repo ar GitHub Pages (Settings → Pages → `main` / root).
2. Atver `https://<lietotājs>.github.io/<repo>/?host` klēpjdatorā, kas pieslēgts TV (pēc pirmās reizes tajā pašā pārlūkā pietiek ar adresi bez `?host`). Citās ierīcēs adrese bez `?host` rāda tikai aicinājumu noskenēt QR kodu.
3. Iestatījumos sagatavo jautājumus, tad spied **▶ Uz spēli**.
4. Komandas noskenē QR kodu, telefonā ievada savu komandas nosaukumu un spiež **Gatavi!**. Uz ekrāna redzams, kuras komandas ir pieteikušās un gaida. Kad visi ir klāt, spied **Aiziet!**.
5. Vadītāja pults QR kods ir Iestatījumos (tavam telefonam).
6. Ja Mac ir pieslēgts TV ar HDMI (paplašināts ekrāns): spied **🖥 Vadītāja logs**, spēles logu pārvelc uz TV un ieslēdz pilnekrānu, bet vadītāja logu (ar atbildēm) atstāj Mac ekrānā.

## Taustiņi uz TV
Enter: pareizi · N: nepareizi · A: rādīt atbildi · Esc: uz tabulu · Atstarpe: atvērt pogas uzreiz

Tehniskās detaļas un testi ir aprakstīti `CLAUDE.md`.

## Koda struktūra
- `index.html`: tikai lapas karkass.
- `css/`: stili (pamata, TV, šova momenti, telefons).
- `js/data/questions.js`: piemēra jautājumi. `js/config.js`: visi iestatījumi un konstantes.
- `js/host/`: TV un vadītāja loģika, ekrāni ir `js/host/views/`. `js/player.js`: komandas telefons. `js/remote.js`: vadītāja pults un logs.

Lapa jāatver caur http(s) (GitHub Pages vai `python3 test/serve.py`), nevis kā failu no diska.
