/* TV tīkls: PeerJS "serveris" telefoniem un BroadcastChannel vadītāja logam tajā pašā datorā.
   Vienmēr tiek sūtīts pilns stāvoklis (nevis izmaiņas): telefoniem publicState, pultij/vadītāja logam remoteState. */
import { H, st, teamConn, save, curQ, teamIdx, isOnline, isDone, allUsed, bonusTeam, isDouble, mediaOf, roundCount, roundCats, roundMult, qValue } from './state.js';
import { canNextRound } from './rounds.js';
import { mediaMissing, clipPlaying } from './media.js';
import { audioReady, songInfo, songPlaying } from './audio.js';
import { joinTeam, testPress } from './teams.js';
import { buzz, canUndo, canAdjust, answerClock } from './game.js';
import { handleCtl } from './controls.js';
import { refresh } from './render.js';
import { peerOpts, loadIce } from '../net/peer.js';
import { rand, baseUrl } from '../lib/util.js';
import { tiebreakQuestions } from './tiebreak.js';
import { PRESENTER_CHANNEL, TIMING, RATE } from '../config.js';
import { tk } from '../lib/i18n.js';

let peer = null, peerOk = false, peerMsg = tk('Savienojas ar serveri…'), idRetries = 0;
const allConns = new Set();
const channel = ('BroadcastChannel' in window) ? new BroadcastChannel(PRESENTER_CHANNEL) : null;   // vadītāja logs

export const netStatus = () => ({ ok: peerOk, msg: peerMsg });

/* ---------- PeerJS ---------- */
export async function startPeer(){
  await loadIce();   // TURN paroles (vai bez tām pēc TIMING.iceFetchMs)
  try{ if (peer) peer.destroy(); }catch(e){}
  peerOk = false;
  peer = new window.Peer(H.peerId, peerOpts());
  peer.on('open', () => { peerOk = true; idRetries = 0; peerMsg = ''; refresh(); });
  peer.on('connection', conn => {
    allConns.add(conn);
    conn.on('open', () => sendTo(conn));
    conn.on('data', d => onMessage(conn, d));
    const gone = () => { allConns.delete(conn); for (const [k, v] of teamConn) if (v === conn) teamConn.delete(k); broadcast(); refresh(); };
    conn.on('close', gone); conn.on('error', gone);
  });
  peer.on('disconnected', () => { peerOk = false; refresh(); setTimeout(() => { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1000); });
  peer.on('error', e => {
    console.warn('peer error', e.type, e);
    if (e.type === 'unavailable-id'){
      // pēc lapas pārlādes vecais ID brīdi vēl ir aizņemts
      idRetries++;
      peerMsg = tk('Atjauno savienojumu…');
      if (idRetries > 12){ H.peerId = 'lvxmas-' + rand(8); save(); peerMsg = tk('Jauns spēles kods – telefoniem jānoskenē QR vēlreiz'); }
      setTimeout(startPeer, 2500);
    } else if (['network','server-error','socket-error','socket-closed'].includes(e.type)){
      peerOk = false; peerMsg = tk('Nav savienojuma ar serveri – mēģina vēlreiz…');
      setTimeout(() => { if (!peerOk) startPeer(); }, 3000);
    }
    refresh();
  });
}
setInterval(() => { if (peer && !peer.destroyed && peer.disconnected && !peerOk){ try{ peer.reconnect(); }catch(e){} } }, 5000);

/* ---------- stāvoklis, ko sūta ierīcēm ---------- */
export function publicState(conn){
  const q = curQ(), G = st.G, me = conn && conn.teamId != null ? teamIdx(conn.teamId) : -1;
  return {
    t: 'state', qid: st.qid,
    me: me >= 0 ? me : null,                         // šī telefona komandas indekss
    started: st.view === 'game' && !st.showJoin,     // telefoni rāda pogu tikai, kad spēle sākta
    test: st.btnTest ? H.teams.map((tm, i) => st.btnTest.pressed.has(tm.id) ? i : -1).filter(i => i >= 0) : null,   // pogu pārbaude: kuras nospiedušas
    draw: st.draw ? {n: st.draw.n, winner: st.draw.winner} : null,
    final: st.fin ? {rows: st.fin.rows, shown: st.fin.shown, drum: !!st.fin.drum, champ: st.fin.champ,
      awards: st.fin.awards ? st.fin.awards.list.slice(0, st.fin.awards.shown) : null,   // apbalvojumi, kas jau parādīti
      awardsOf: st.fin.awards ? st.fin.awards.list.length : 0} : null,
    over: allUsed(),
    round: roundCount() > 1 ? {n: H.round + 1, of: roundCount(), x: roundMult(H.round)} : null,   // raunds n/no un punktu reizinātājs
    rb: st.rb ? {n: st.rb.round + 1, of: roundCount(), x: roundMult(st.rb.round), starter: st.rb.starter} : null,   // starpekrāns pirms raunda
    theme: H.theme || 'neon',                       // izskats – telefoni un vadītāja logs to pārņem
    teams: H.teams.map((t, i) => ({name: t.name, emoji: t.emoji, color: t.color, score: H.scores[i] || 0, online: isOnline(t)})),
    phase: G.phase, order: G.order, blocked: [...G.blocked], answering: G.answering, chooser: H.chooser,
    bonus: G.bonus,                                  // izlozes uzvarētājs atbild pirmais (bez pogas)
    clock: answerClock(),                            // atbildes taimeris {left, total, up} vai null
    firstAnswer: bonusTeam() >= 0 ? bonusTeam() : null,   // kurai komandai vēl ir šīs tiesības
    val: G.tb != null ? '⚔️' : q ? q[0] : null,
    cat: G.tb == null && G.c != null && H.cats[G.c] ? H.cats[G.c].name : null,
    tbq: G.tb != null ? [G.tb + 1, tiebreakQuestions().length] : null,   // izšķirošais jautājums n/no (teksts – katras ierīces valodā)
    tb: st.tb ? {teams: st.tb.teams, n: st.tb.n + 1, of: tiebreakQuestions().length, intro: st.tb.intro, hug: !!st.tb.hug} : null,
  };
}
/** Vadītājam: + jautājums, atbilde, tabula, skaņas stāvoklis.
    secret – vadītāja pults telefonā: arī kuri jautājumi ir slepenie dubultie (vadītāja logs datorā to neredz) */
export function remoteState(secret){
  const s = publicState(), q = curQ(), m = st.G.tb == null ? mediaOf(q) : null;
  return Object.assign(s, {
    t: 'host', q: q ? q[1] : null, a: q ? q[2] : null,
    canUndo: canUndo(),
    canScore: canAdjust(),                         // „✏️ Labot punktus” pieejams
    hasSong: !!songInfo().name, songOn: songPlaying(), audioOk: audioReady(),
    double: !!st.G.double,                         // atvērtais jautājums ir dubultais (×2)
    media: m ? {type: m.type, name: m.name, missing: mediaMissing(m)} : null,   // attēls / melodija atvērtajā jautājumā
    clipOn: clipPlaying(),                         // melodija pašlaik skan uz TV
    canNext: canNextRound(),                       // „⏭ Nākamais raunds” pieejams
    cats: roundCats(H.round).map(ci => { const c = H.cats[ci];   // tikai pašreizējā raunda tēmas; ci – indekss, ko sūtīt atpakaļ ('open')
      return {ci, name: c.name, vals: c.qs.map((x, ri) => ({v: qValue(ci, ri), used: isDone(ci, ri), dbl: secret && isDouble(ci, ri) || undefined,
        md: (mediaOf(x) || {}).type}))}; }),   // 🖼 / 🎵 – vadītājs redz, kur tie ir
  });
}
export function sendTo(conn){
  if (!conn.open) return;
  try{ conn.send(conn.isRemote ? remoteState(true) : publicState(conn)); }catch(e){}
}
export function broadcast(){
  for (const c of allConns) sendTo(c);
  if (channel) try{ channel.postMessage(remoteState()); }catch(e){}
}

/* ---------- ziņas no telefoniem ---------- */
/** Vai ziņu vēl pieņem: ne vairāk kā RATE.perSec sekundē, pieteikšanās – RATE.joinsPer10s 10 sekundēs */
function allowed(conn, join){
  const now = performance.now(), r = conn.rl || (conn.rl = {t: now, n: 0, jt: now, jn: 0});
  if (now - r.t >= 1000){ r.t = now; r.n = 0; }
  if (++r.n > RATE.perSec) return false;
  if (!join) return true;
  if (now - r.jt >= 10000){ r.jt = now; r.jn = 0; }
  return ++r.jn <= RATE.joinsPer10s;
}
const BAD_KEY = tk('Pults kods ir mainīts – noskenē jauno QR kodu spēles iestatījumos.');
/** Jauns pults kods: vecās saites un pieslēgtās pultis vairs nedarbojas (jaunai spēlei un pogai iestatījumos) */
export function changeRemoteKey(){
  H.key = rand(10); save();
  for (const c of allConns) if (c.isRemote){ c.isRemote = false; try{ c.send({t: 'err', msg: BAD_KEY}); }catch(e){} }
}
function onMessage(conn, d){
  if (!d || typeof d !== 'object' || typeof d.t !== 'string') return;
  if (!allowed(conn, d.t === 'join')) return;
  if (d.t === 'join'){
    const res = joinTeam(d);
    if (res.status === 'invalid') return;
    if (res.status === 'unknown'){ sendTo(conn); return; }          // komanda noņemta – telefons rādīs nosaukuma ievadi
    if (res.status === 'error'){ try{ conn.send({t: 'err', msg: res.msg, vars: res.vars}); }catch(e){} return; }
    const old = teamConn.get(res.id); if (old && old !== conn) old.teamId = null;   // tā pati komanda no cita telefona
    for (const [k, v] of teamConn) if (v === conn) teamConn.delete(k);
    teamConn.set(res.id, conn); conn.teamId = res.id;
    broadcast(); refresh();
  } else if (d.t === 'buzz'){
    if (conn.teamId != null && teamConn.get(conn.teamId) === conn){ const i = teamIdx(conn.teamId); if (i >= 0) (st.btnTest ? testPress(i) : buzz(i)); }
  } else if (d.t === 'remote'){
    if (typeof d.k === 'string' && d.k === H.key){ conn.isRemote = true; sendTo(conn); }
    else try{ conn.send({t: 'err', msg: BAD_KEY}); }catch(e){}
  } else if (d.t === 'ctl' && conn.isRemote){
    handleCtl(d);
  }
}

/* ---------- vadītāja logs (?presenter=1) tajā pašā pārlūkā ---------- */
let presenterSeen = -Infinity, presenterWas = false;   // -Infinity: pēc ielādes vadītāja logs nav redzēts

export const presenterAvailable = () => !!channel;
/** Vai vadītāja logs ir atvērts (tad TV nerāda vadības pogas skatītājiem) */
export const presenterOn = () => performance.now() - presenterSeen < TIMING.presenterTimeoutMs;

export function initPresenterChannel(){
  if (!channel) return;
  const check = () => { const on = presenterOn(); if (on !== presenterWas){ presenterWas = on; refresh(); } };
  channel.onmessage = e => {
    const d = e.data; if (!d || typeof d !== 'object') return;
    // spēle atvērta vēl vienā cilnē šajā pārlūkā → šī (vecākā) cilne apstājas, lai abas nevadītu spēli reizē
    if (d.t === 'hostHere'){ location.replace(baseUrl() + '?inactive'); return; }
    if (d.t === 'hello' || d.t === 'ping' || d.t === 'ctl') presenterSeen = performance.now();
    if (d.t === 'ping') channel.postMessage({t: 'alive'});   // vadītāja logs zina, ka spēles logs vēl atvērts
    if (d.t === 'bye') presenterSeen = -Infinity;
    if (d.t === 'hello') channel.postMessage(remoteState());
    else if (d.t === 'ctl') handleCtl(d);
    check();
  };
  setInterval(check, 1000);
  channel.postMessage({t: 'hostHere'});
  channel.postMessage(remoteState());   // ja vadītāja logs jau atvērts (piem., pēc pārlādes)
}
