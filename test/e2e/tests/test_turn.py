"""TURN: ja tiešs savienojums neizdodas (Windows ugunsmūris, viesu Wi-Fi, mobilie dati), telefoni savienojas caur Cloudflare TURN.
Paroles izsniedz mūsu Cloudflare Worker (tools/turn-worker.js); ja tas neatbild, spēle strādā kā agrāk (tikai STUN)."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

TURN = [{'urls': ['stun:stun.cloudflare.com:3478']},
        {'urls': ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'],
         'username': 'u1', 'credential': 'p1'}]
WORKER = Path(__file__).resolve().parents[3] / 'tools' / 'turn-worker.js'


def test_connections_use_turn_from_the_worker(host):
    ice = host.turn_servers({'iceServers': TURN})       # arī: CSP atļauj Worker adresi
    assert ice['used'] == TURN
    assert ice['peer'] == TURN                           # PeerJS jaunajiem savienojumiem


@pytest.mark.parametrize('worker', [500, None, {'iceServers': []}, {'nav': 1}])
def test_without_worker_game_keeps_plain_connection(host, worker):
    ice = host.turn_servers(worker)
    assert ice['used'] and all('turn' not in json.dumps(s) for s in ice['used'])   # tikai STUN, bez kļūdas
    assert ice['peer'] == ice['used']


WORKER_CHECK = """
import worker from './worker.mjs';
const calls = [];
let upstream = 201;
globalThis.fetch = async (url, init) => { calls.push({url, init});
  return new Response(JSON.stringify({iceServers: [{urls: ['turn:turn.cloudflare.com:3478'], username: 'u', credential: 'p'}]}), {status: upstream}); };
const env = {TURN_KEY_ID: 'KEYID', TURN_KEY_API_TOKEN: 'k1SECRET'};
const ask = (origin, method = 'GET', ip = '10.0.0.1') => worker.fetch(new Request('https://kurszina-turn.gintarss-lazda.workers.dev/',
  {method, headers: {...(origin ? {Origin: origin} : {}), 'CF-Connecting-IP': ip}}), env);
const out = {};
let r = await ask('https://kurszina.lv');
out.game = {status: r.status, cors: r.headers.get('Access-Control-Allow-Origin'), body: await r.json(), cache: r.headers.get('Cache-Control')};
out.call = {url: calls[0].url, auth: calls[0].init.headers.Authorization, body: JSON.parse(calls[0].init.body)};
r = await ask('https://evil.example'); out.other = {status: r.status, cors: r.headers.get('Access-Control-Allow-Origin'), text: await r.text()};
r = await ask(null); out.noOrigin = r.status;
r = await ask('https://kurszina.lv', 'POST'); out.post = r.status;
upstream = 401; r = await ask('https://kurszina.lv'); out.upstreamFail = {status: r.status, text: await r.text()};
out.calls = calls.length;
upstream = 201;
const party = []; for (let i = 0; i < 20; i++) party.push((await ask('https://kurszina.lv', 'GET', '10.0.0.2')).status);   // ballīte vienā Wi-Fi
out.party = [...new Set(party)];
const flood = []; for (let i = 0; i < 70; i++) flood.push((await ask('https://kurszina.lv', 'GET', '10.0.0.3')).status);
out.flood = {ok: flood.filter(s => s === 200).length, limited: flood.filter(s => s === 429).length};
out.otherIp = (await ask('https://kurszina.lv', 'GET', '10.0.0.4')).status;
out.callsAfterFlood = calls.length;
console.log(JSON.stringify(out));
"""


@pytest.mark.skipif(not shutil.which('node'), reason='vajag node')
def test_worker_gives_turn_only_to_the_game_site(tmp_path):
    shutil.copy(WORKER, tmp_path / 'worker.mjs')
    (tmp_path / 'check.mjs').write_text(WORKER_CHECK, encoding='utf-8')
    out = json.loads(subprocess.run(['node', 'check.mjs'], cwd=tmp_path, capture_output=True, text=True, check=True).stdout)

    assert out['game']['status'] == 200 and out['game']['cors'] == 'https://kurszina.lv'
    assert out['game']['body'] == {'iceServers': [{'urls': ['turn:turn.cloudflare.com:3478'], 'username': 'u', 'credential': 'p'}]}
    assert out['game']['cache'] == 'no-store'
    assert out['call'] == {'url': 'https://rtc.live.cloudflare.com/v1/turn/keys/KEYID/credentials/generate-ice-servers',
                           'auth': 'Bearer k1SECRET', 'body': {'ttl': 6 * 3600}}   # nozagta parole der tikai 6 h
    assert out['other'] == {'status': 403, 'cors': None, 'text': 'forbidden'}   # cita lapa paroles nedabū
    assert out['noOrigin'] == 403 and out['post'] == 403
    assert out['upstreamFail'] == {'status': 502, 'text': 'turn error'}          # atslēgas slepenais kods netiek atklāts
    assert out['calls'] == 2                                                       # Cloudflare tiek prasīts tikai spēles lapai
    assert out['party'] == [200]                                                   # 20 pieprasījumi no vienas Wi-Fi – visi saņem
    assert out['flood'] == {'ok': 60, 'limited': 10}                               # > 60 / 10 min no vienas IP – 429
    assert out['otherIp'] == 200                                                   # citas IP neietekmē
    assert out['callsAfterFlood'] == out['calls'] + 20 + 60 + 1                    # pēc limita Cloudflare vairs netiek prasīts
