/* Visas lietotnes konstantes vienuviet */

export const STORAGE = {
  host: 'xmasHost_v1',                       // vadītāja stāvoklis (localStorage)
  team: hostId => 'xmasTeam2_' + hostId,     // telefona komanda {id, name}
  songDb: 'xmasGame',                        // IndexedDB uzvaras dziesmai
  lang: 'kzLang_v1',                         // šīs ierīces valoda (lv / en / ru)
};

export const PRESENTER_CHANNEL = 'xmasPresenter_v1';   // BroadcastChannel: spēles logs <-> vadītāja logs

export const TEAM_COLORS = ['#e53935','#1e88e5','#43a047','#fdd835','#8e24aa','#fb8c00','#00acc1','#d81b60'];
export const MAX_TEAMS = TEAM_COLORS.length;
/** Komandu pogas skaņas (host/audio.js TEAM_SOUND): katrai komandai cita, piešķir pieteikšanās brīdī */
export const TEAM_SOUNDS = ['bell', 'horn', 'laser', 'duck', 'drum', 'xylo', 'siren', 'boing'];
/** Komandas emocijzīmes (izvēlas telefonā, redz uz TV); TV pieņem tikai šīs */
export const TEAM_EMOJI = ['🦊','🐻','🐼','🐸','🦁','🐯','🐨','🐵','🦄','🐙','🐧','🦉','🐝','🐢','🦖','🐳','🍕','🚀','⭐','🔥','🎸','👑','🍀','🎩'];
/** Ziņu ierobežojums no viena savienojuma (telefons / pults): pārējās tiek ignorētas, lai viens telefons nevarētu noslogot TV */
export const RATE = { perSec: 20, joinsPer10s: 5 };
export const MAX_NAME = 24;
export const MAX_VALUE = 100000;   // jautājuma vērtība: 0…MAX_VALUE, vesels skaitlis (arī no faila)
/** Pults „✏️ Labot punktus”: soļi, par cik var mainīt komandas punktus (noklusējums – 100) */
export const SCORE_STEPS = [10, 50, 100, 500];
export const MAX_QUESTIONS = 5;   // jautājumi vienā tēmā (vairāk tabulā neizskatās labi)
export const MAX_DELAY = 20;        // pogu bloķēšanas laiks (s) pēc jautājuma parādīšanās – ne vairāk
export const MAX_DOUBLES = 3;       // dubultie jautājumi (×2) – ne vairāk
export const MAX_ROUNDS = 3;       // raundi; katrā līdz MAX_CATS tēmām, nākamajos punkti ×2 / ×3 (H.roundMult)
export const MAX_CATS = 6;        // tēmas (vairāk – kolonnas uz TV pārāk šauras)

export const TIMING = {
  earlyPenaltyMs: 1000,      // sods par spiešanu, kamēr pogas vēl bloķētas
  drawCountdown: 5,          // izlozes atskaite
  drawAutoCloseMs: 6000,     // izlozes uzvarētāja ekrāns aizveras pats
  doubleSplashMs: 3000,      // „💣 Dubultais jautājums!” uz TV pirms jautājuma
  awardsDelayMs: 7000,       // pēc čempiona – apbalvojumi sākas paši
  awardStepMs: 3500,         // katrs nākamais apbalvojums
  clientTickMs: 2500,        // telefons pārbauda savienojumu
  wifiHintMs: 10000,         // telefons tik ilgi nevar savienoties → 📶 padoms par to pašu Wi-Fi
  presenterPingMs: 1500,     // vadītāja logs ziņo, ka ir atvērts
  presenterTimeoutMs: 5000,
  iceFetchMs: 4000,          // tik ilgi gaida TURN paroles; ja nav – savienojas bez TURN
  iceRefreshMs: 3600e3,      // jaunas TURN paroles ik stundu (derīgas 6 h, tools/turn-worker.js) – ja spēles lapa atvērta ilgi
};

/** Mūsu Cloudflare Worker (tools/turn-worker.js): izsniedz īslaicīgas TURN paroles tikai kurszina.lv lapai */
export const TURN_URL = 'https://kurszina-turn.gintarss-lazda.workers.dev/';

/** Izskati: id → nosaukums Iestatījumos (krāsas – css/themes.css). Nosaukumi tiek tulkoti ar t(). */
export const THEMES = [
  {id: 'neon',   name: 'Neons',   note: 'Tumšs, spilgti zaļš un rozā – spēļu vakars'},
  {id: 'studio', name: 'Studija', note: 'Tumši zils ar zeltu – TV viktorīnas studija'},
  {id: 'paper',  name: 'Papīrs',  note: 'Gaišs, melnas kartītes – gaišai telpai'},
  {id: 'xmas',   name: '🎄 Ziemassvētku edition', note: 'Eglītes zaļš, sniegs un daudz svētku emocijzīmju'},
];
export const DEFAULT_THEME = 'neon';
/** Ziemassvētku edition tiek piedāvāta līdz 2027. gada 7. janvārim ieskaitot (ierīces vietējā laikā); pēc tam – Neons */
export const XMAS_UNTIL = new Date(2027, 0, 8);   // mēneši no 0: 8. janvāris 00:00
/** Izskati, kurus šobrīd var izvēlēties */
export const availableThemes = (now = new Date()) => THEMES.filter(t => t.id !== 'xmas' || now < XMAS_UNTIL);

export const MAX_SONG_BYTES = 60 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;   // attēls jautājumā
export const CLIP_SEC = 15;                         // melodijas jautājums: cik sekundes skan (noklusējums)
export const CLIP_MAX_SEC = 120;
