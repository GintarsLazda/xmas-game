#!/usr/bin/env python3
"""Jautājumu bibliotēka js/data/library.js: teksts tajā ir šifrēts (XOR + base64), lai atbildes nevarētu atrast, meklējot kodā.
Tas NAV īsts slepenums – tikai aizsardzība pret nejaušu apskatīšanu.

  python3 tools/library.py decode > /kaut/kur/ārpus/repo/library.json   # labošanai
  python3 tools/library.py encode /kaut/kur/ārpus/repo/library.json     # ieraksta js/data/library.js

Atšifrēto failu repo nelikt! Formāts: [{id, icon, name: {lv, en, ru}, qs: {lv: [[punkti, jautājums, atbilde], …], en: […], ru: […]}}],
katrā tēmā 3 jautājumi katrai vērtībai 100–500; valodās tie paši jautājumi tajā pašā secībā (tulkojumi).
"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'js', 'data', 'library.js')
KEY = b'kurszina'
VALUES = (100, 200, 300, 400, 500)
LANGS = ('lv', 'en', 'ru')

HEAD = """/* Jautājumu bibliotēka (Iestatījumi → „📚 Bibliotēka”). ĢENERĒTS ar tools/library.py – nelabo ar roku.
   Jautājumi un atbildes ir šifrēti (XOR + base64), lai tos neatrastu, meklējot kodā; tas NAV īsts slepenums.
   Katrā tēmā 3 jautājumi katrai vērtībai 100–500 – latviski, angliski un krieviski (tie paši jautājumi tajā pašā secībā);
   pievienojot tēmu, katrai vērtībai nejauši izvēlas vienu. */
const KEY = 'kurszina';

export const LIBRARY = %s;

/** Tēmas jautājumi vienā valodā (tp.data[lang]): [[punkti, jautājums, atbilde], …] */
export function unpack(data){
  const b = Uint8Array.from(atob(data), c => c.charCodeAt(0)), k = new TextEncoder().encode(KEY);
  for (let i = 0; i < b.length; i++) b[i] ^= k[i %% k.length];
  return JSON.parse(new TextDecoder().decode(b));
}
"""


def xor(b: bytes) -> bytes:
    return bytes(x ^ KEY[i % len(KEY)] for i, x in enumerate(b))


def encode(path):
    topics = json.load(open(path, encoding='utf-8'))
    items = []
    for tp in topics:
        assert set(tp['name']) == set(LANGS) and set(tp['qs']) == set(LANGS), f"{tp['id']}: vajag valodas {LANGS}"
        for lang in LANGS:
            qs, vals = tp['qs'][lang], [q[0] for q in tp['qs'][lang]]
            assert tp['name'][lang].strip(), f"{tp['id']} {lang}: tukšs nosaukums"
            assert all(vals.count(v) == 3 for v in VALUES) and len(vals) == 15, f"{tp['id']} {lang}: vajag 3 jautājumus katrai vērtībai"
            assert vals == [q[0] for q in tp['qs']['lv']], f"{tp['id']} {lang}: vērtības citā secībā nekā latviski"
            assert all(q[1].strip() and q[2].strip() for q in qs), f"{tp['id']} {lang}: tukšs jautājums vai atbilde"
        data = {lang: base64.b64encode(xor(json.dumps(tp['qs'][lang], ensure_ascii=False).encode('utf-8'))).decode() for lang in LANGS}
        items.append({'id': tp['id'], 'icon': tp['icon'], 'n': 15, 'name': tp['name'], 'data': data})
    body = '[\n' + ',\n'.join('  ' + json.dumps(it, ensure_ascii=False) for it in items) + '\n]'
    open(OUT, 'w', encoding='utf-8').write(HEAD % body)
    print(f'{OUT}: {len(items)} tēmas × {len(LANGS)} valodas')


def decode():
    s = open(OUT, encoding='utf-8').read()
    items = json.loads(re.search(r'export const LIBRARY = (\[.*?\n\]);', s, re.S).group(1))
    out = [{'id': it['id'], 'icon': it['icon'], 'name': it['name'],
            'qs': {lang: json.loads(xor(base64.b64decode(d)).decode('utf-8')) for lang, d in it['data'].items()}} for it in items]
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'encode': encode(sys.argv[2])
    elif len(sys.argv) == 2 and sys.argv[1] == 'decode': decode()
    else: sys.exit(__doc__)
