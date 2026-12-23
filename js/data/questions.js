/* Jaunas spēles sākums: viena tukša tēma ar 5 tukšiem jautājumiem un bez izšķirošajiem jautājumiem.
   Formāts: { name: 'Tēma', qs: [[punkti, 'jautājums', 'atbilde'], …] }; izšķirošie: [jautājums, atbilde].
   Šajā failā NAV īstu jautājumu un atbilžu: tas ir publisks. Jautājumus vadītājs ievada Iestatījumos – tie glabājas
   tikai viņa pārlūkā. Testu jautājumi: test/e2e/sample_questions.py. */
export const DEFAULT_CATEGORIES = [
  { name:'', qs:[100, 200, 300, 400, 500].map(v => [v, '', '']) },
];

/** Izšķirošie jautājumi, ja beigās 1. vietā ir neizšķirts (max 3; tukšos laukus Iestatījumos pievieno paši) */
export const DEFAULT_TIEBREAK = [];
