/* PeerJS savienojums (WebRTC). TV ir "serveris" ar fiksētu ID; telefoni un pults ir klienti. */
import { params } from '../lib/util.js';
import { TIMING, TURN_URL } from '../config.js';
import { tk } from '../lib/i18n.js';

/* Savienojuma ceļi (ICE): tiešs (tas pats Wi-Fi) → caur Cloudflare TURN, ja tiešs neizdodas
   (Windows ugunsmūris / „Publisks” tīkls, viesu Wi-Fi, mobilie dati). TURN paroles – no mūsu Worker (TURN_URL);
   ja tas neatbild, paliek tikai STUN (kā agrāk). PeerJS bezmaksas TURN vairs nedarbojas. */
export const FALLBACK_ICE = [{urls: 'stun:stun.cloudflare.com:3478'}, {urls: 'stun:stun.l.google.com:19302'}];
const iceConfig = {iceServers: FALLBACK_ICE};   // PeerJS paņem šo objektu katram jaunam savienojumam – atjaunojot mainās tikai saturs
let iceReady = null;

/** Pieprasa TURN paroles; derīgas – ieliek iceConfig. Atgriež sarakstu, kas tagad tiek lietots. */
export async function refreshIce(url = TURN_URL){
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), TIMING.iceFetchMs);
  try{
    const r = await fetch(url, {signal: ac.signal, cache: 'no-store'});
    const d = r.ok ? await r.json() : null;
    const list = Array.isArray(d && d.iceServers) ? d.iceServers.filter(s => s && (typeof s.urls === 'string' || Array.isArray(s.urls))) : [];
    if (list.length) iceConfig.iceServers = list;
  }catch(e){ console.warn('TURN nav pieejams', e && e.name); }
  finally{ clearTimeout(timer); }
  return iceConfig.iceServers;
}

/** Vienreiz pirms pirmā savienojuma (testos ar &ps= – bez TURN), tad atjauno ik TIMING.iceRefreshMs */
export function loadIce(){
  if (!iceReady){
    if (params.get('ps')) iceReady = Promise.resolve(iceConfig.iceServers);
    else { iceReady = refreshIce(); setInterval(() => refreshIce(), TIMING.iceRefreshMs); }
  }
  return iceReady;
}

/** ?ps=host:port – lokāls PeerJS serveris testiem; citādi PeerJS bezmaksas mākonis */
export function peerOpts(){
  const ps = params.get('ps');
  if (!ps) return {debug: 1, config: iceConfig};
  const [host, port] = ps.split(':');
  return {host, port: +port, path: '/', secure: false, debug: 1, config: iceConfig};
}

/**
 * Klienta savienojums ar TV, kas pats atjaunojas (telefons aizmieg, TV lapa pārlādēta, internets pazūd).
 * onOpen(conn) – savienots; onData(d) – ziņa no TV; onStatus(teksts|null) – savienojuma statuss.
 */
export function makeClient(hostId, onOpen, onData, onStatus){
  let peer = null, conn = null, connecting = false, connTimer = null;

  function newPeer(){
    try{ if (peer) peer.destroy(); }catch(e){}
    peer = new window.Peer(peerOpts());
    peer.on('open', connect);
    peer.on('disconnected', ()=> setTimeout(()=>{ if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 800));
    peer.on('error', e=>{
      console.warn('peer error', e.type);
      if (e.type === 'peer-unavailable'){ connecting = false; onStatus(tk('Gaida spēles datoru…')); }
      else if (['network','server-error','socket-error','socket-closed','unavailable-id'].includes(e.type)){ connecting = false; onStatus(tk('Nav interneta savienojuma…')); }
    });
  }

  function connect(){
    if (!peer || peer.destroyed || peer.disconnected || !peer.open) return;
    if (connecting || (conn && conn.open)) return;
    connecting = true;
    try{ if (conn) conn.close(); }catch(e){}
    const c = peer.connect(hostId, {reliable: true});
    conn = c;
    clearTimeout(connTimer);
    connTimer = setTimeout(()=>{ if (conn === c && !c.open){ connecting = false; try{ c.close(); }catch(e){} } }, 6000);
    c.on('open', ()=>{ connecting = false; clearTimeout(connTimer); onStatus(null); onOpen(c); });
    c.on('data', d=>{ if (conn === c) onData(d); });
    const lost = ()=>{ if (conn === c){ connecting = false; conn = null; onStatus(tk('Savienojums pazuda – atjauno…')); } };
    c.on('close', lost); c.on('error', lost);
  }

  function tick(){
    if (!peer || peer.destroyed) newPeer();
    else if (peer.disconnected){ try{ peer.reconnect(); }catch(e){ newPeer(); } }
    else connect();
  }

  loadIce().then(()=>{
    newPeer();
    setInterval(tick, TIMING.clientTickMs);
    document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState === 'visible') tick(); });
  });
  return { send(d){ if (conn && conn.open){ try{ conn.send(d); return true; }catch(e){} } return false; } };
}
