/* Cloudflare Worker kurszina-turn (kurszina-turn.gintarss-lazda.workers.dev): izsniedz īslaicīgas Cloudflare TURN paroles spēles lapai.
   TURN atslēga glabājas tikai Cloudflare (Worker iestatījumos), nekad spēles kodā vai repo.
   Iestatījumi Cloudflare panelī → Workers → šis Worker → Settings → Variables and Secrets:
     TURN_KEY_ID         – TURN atslēgas ID (Realtime → TURN Server)
     TURN_KEY_API_TOKEN  – TURN atslēgas slepenais kods (Secret, sākas ar k1)
   Atbilde: {"iceServers": [...]} – tieši to, ko vajag RTCPeerConnection. Paroles derīgas TTL sekundes.
   Šo failu kopē uz Cloudflare ar roku (sk. README „Cloudflare TURN”); spēles lapa to neielādē. */

const ORIGINS = ['https://kurszina.lv', 'https://www.kurszina.lv'];
const TTL = 6 * 3600;   // 6 h: nozagta parole ilgi nederēs; spēles lapa paroles atjauno ik stundu (TIMING.iceRefreshMs)

/* Ierobežojums vienai IP adresei: LIMIT pieprasījumi WINDOW_MS laikā (visai ballītei vienā Wi-Fi pietiek ar ~20).
   Aptuvens: katra Worker kopija skaita atsevišķi – tas ir „ātruma valnis”, nevis pilna aizsardzība. */
const LIMIT = 60, WINDOW_MS = 10 * 60e3;
const seen = new Map();   // ip → {n, since}
function tooMany(ip, now = Date.now()){
  const e = seen.get(ip);
  if (e && now - e.since < WINDOW_MS) return ++e.n > LIMIT;
  seen.set(ip, {n: 1, since: now});
  if (seen.size > 5000) for (const [k, v] of seen) if (now - v.since >= WINDOW_MS) seen.delete(k);
  return false;
}

export default {
  async fetch(request, env){
    const origin = request.headers.get('Origin') || '';
    const allowed = ORIGINS.includes(origin);
    const headers = {'Cache-Control': 'no-store', 'Vary': 'Origin'};
    if (allowed) headers['Access-Control-Allow-Origin'] = origin;
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: {...headers, 'Access-Control-Allow-Methods': 'GET'}});
    if (!allowed || request.method !== 'GET') return new Response('forbidden', {status: 403, headers});
    if (tooMany(request.headers.get('CF-Connecting-IP') || '?')) return new Response('too many requests', {status: 429, headers});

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
