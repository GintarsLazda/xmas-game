/* PeerJS savienojums (WebRTC). TV ir "serveris" ar fiksētu ID; telefoni un pults ir klienti. */
import { params } from '../lib/util.js';
import { TIMING } from '../config.js';
import { tk } from '../lib/i18n.js';

/** ?ps=host:port – lokāls PeerJS serveris testiem; citādi PeerJS bezmaksas mākonis */
export function peerOpts(){
  const ps = params.get('ps');
  if (!ps) return {debug: 1};
  const [host, port] = ps.split(':');
  return {host, port: +port, path: '/', secure: false, debug: 1};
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

  newPeer();
  setInterval(tick, TIMING.clientTickMs);
  document.addEventListener('visibilitychange', ()=>{ if (document.visibilityState === 'visible') tick(); });
  return { send(d){ if (conn && conn.open){ try{ conn.send(d); return true; }catch(e){} } return false; } };
}
