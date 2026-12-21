/* Piemēra jautājumi. Formāts: { name: 'Tēma', qs: [[punkti, 'jautājums', 'atbilde'], …] }
   Īstos jautājumus vadītājs ievada Iestatījumos – tie glabājas tikai viņa pārlūkā, nevis šajā failā. */
export const DEFAULT_CATEGORIES = [
  { name:'Tradīcijas', qs:[
    [100,'Kādu koka gabalu pēc tradīcijas velk apkārt pa sētu un beigās sadedzina?','Bluķi'],
    [200,'Kā sauc maskotos ļaudis, kas Ziemassvētku laikā staigā no sētas uz sētu?','Ķekatnieki (budēļi)'],
    [300,'Cik ēdienu pēc tradīcijas jāapēd Ziemassvētku vakarā?','Deviņi'],
    [400,'Kas jāēd Ziemassvētkos, lai nākamajā gadā nebūtu jāraud?','Pelēkie zirņi'],
    [500,'Kā senāk sauca Ziemassvētkus, kas iezīmē saules atgriešanos?','Ziemas saulgrieži'],
  ]},
  { name:'Latvija', qs:[
    [100,'Kurā pilsētā, kā vēsta leģenda, 1510. gadā rotāja pirmo Ziemassvētku egli?','Rīgā'],
    [200,'Kuras brālības locekļi, saskaņā ar leģendu, rotāja šo egli?','Melngalvju brālība'],
    [300,'Kurā datumā Latvijā svin Ziemassvētku vakaru (Svēto vakaru)?','24. decembrī'],
    [400,'Kura ir garākā upe, kas plūst tikai pa Latvijas teritoriju?','Gauja'],
    [500,'Kurā gadā Latvija pievienojās eirozonai?','2014. gadā'],
  ]},
  { name:'Filmas un dziesmas', qs:[
    [100,'Kā sauc zēnu, kuru filmā "Viens pats mājās" aizmirst mājās?','Kevins'],
    [200,'Kurš zaļais tēls nozaga Ziemassvētkus?','Grinčs'],
    [300,'Kura dziedātāja izpilda "All I Want for Christmas Is You"?','Mariah Carey'],
    [400,'Kurā pilsētā notiek filmas "Viens pats mājās 2" darbība?','Ņujorkā'],
    [500,'Kura grupa izpilda dziesmu "Last Christmas"?','Wham!'],
  ]},
  { name:'Pasaulē', qs:[
    [100,'Kurā valstī atrodas Rovaniemi – Ziemassvētku vecīša "oficiālās" mājas?','Somijā'],
    [200,'Kāda ātrās ēdināšanas ķēde Japānā ir Ziemassvētku tradīcija?','KFC (ceptā vista)'],
    [300,'Kā Itālijā sauc labo raganu, kas bērniem nes dāvanas 6. janvārī?','Befana'],
    [400,'Nosauc valsti, kur Ziemassvētki ir vasarā un tos bieži svin pludmalē!','Austrālija (vai cita dienvidu puslodes valsts)'],
    [500,'Kura valsts katru gadu dāvina Londonai egli Trafalgāra laukumā?','Norvēģija'],
  ]},
  { name:'Galds', qs:[
    [100,'Kādus garšvielu cepumus cep Ziemassvētkos?','Piparkūkas'],
    [200,'Kas ir klasiskais pīrādziņu pildījums?','Speķis (ar sīpoliem)'],
    [300,'Kā sauc karsto vīnu ar garšvielām?','Karstvīns'],
    [400,'Kura garšviela, iegūta no koka mizas, piešķir piparkūkām smaržu?','Kanēlis'],
    [500,'Kā sauc vācu Ziemassvētku kūku ar žāvētiem augļiem un pūdercukuru?','Štolle'],
  ]},
];

/** Izšķirošie jautājumi, ja beigās 1. vietā ir vairākas komandas ar vienādiem punktiem: [jautājums, atbilde].
    Izmanto pēc kārtas, līdz kāda komanda atbild pareizi (max 3). */
export const DEFAULT_TIEBREAK = [
  ['Kā sauc Latvijas augstāko kalnu?', 'Gaiziņkalns'],
  ['Kurā gadā tika proklamēta Latvijas valsts?', '1918. gadā (18. novembrī)'],
  ['Kā sauc Latvijas garāko upi, kas visa tek pa Latvijas teritoriju?', 'Gauja'],
];
