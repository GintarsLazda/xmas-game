/* Cloudflare Worker kurszina-turn (kurszina-turn.gintarss-lazda.workers.dev): izsniedz īslaicīgas Cloudflare TURN paroles spēles lapai.
   TURN atslēga glabājas tikai Cloudflare (Worker iestatījumos), nekad spēles kodā vai repo.
   Iestatījumi Cloudflare panelī → Workers → šis Worker → Settings → Variables and Secrets:
     TURN_KEY_ID         – TURN atslēgas ID (Realtime → TURN Server)
     TURN_KEY_API_TOKEN  – TURN atslēgas slepenais kods (Secret, sākas ar k1)
   Atbilde: {"iceServers": [...]} – tieši to, ko vajag RTCPeerConnection. Paroles derīgas TTL sekundes.
   Šo failu kopē uz Cloudflare ar roku (sk. README „Cloudflare TURN”); spēles lapa to neielādē. */

const ORIGINS = ['https://kurszina.lv', 'https://www.kurszina.lv'];
const TTL = 172800;   // 48 h – maksimums; spēles lapa pati atjauno ik 12 h

export default {
  async fetch(request, env){
    const origin = request.headers.get('Origin') || '';
    const allowed = ORIGINS.includes(origin);
    const headers = {'Cache-Control': 'no-store', 'Vary': 'Origin'};
    if (allowed) headers['Access-Control-Allow-Origin'] = origin;
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: {...headers, 'Access-Control-Allow-Methods': 'GET'}});
    if (!allowed || request.method !== 'GET') return new Response('forbidden', {status: 403, headers});

    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST',
      headers: {'Authorization': `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json'},
      body: JSON.stringify({ttl: TTL}),
    });
    if (!r.ok) return new Response('turn error', {status: 502, headers});
    const d = await r.json();
    return new Response(JSON.stringify({iceServers: d.iceServers}), {headers: {...headers, 'Content-Type': 'application/json'}});
  },
};
