#!/usr/bin/env python3
"""Jautājumu bibliotēka js/data/library.js: teksts tajā ir šifrēts (XOR + base64), lai atbildes nevarētu atrast, meklējot kodā.
Tas NAV īsts slepenums – tikai aizsardzība pret nejaušu apskatīšanu.

  python3 tools/library.py decode > /kaut/kur/ārpus/repo/library.json   # labošanai
  python3 tools/library.py encode /kaut/kur/ārpus/repo/library.json     # ieraksta js/data/library.js

Atšifrēto failu repo nelikt! Formāts: [{id, name, icon, qs: [[punkti, jautājums, atbilde], …]}], katrā tēmā 3 jautājumi katrai vērtībai 100–500.
"""
import base64, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'js', 'data', 'library.js')
KEY = b'kurszina'
VALUES = (100, 200, 300, 400, 500)

HEAD = """/* Jautājumu bibliotēka (Iestatījumi → „📚 Bibliotēka”). ĢENERĒTS ar tools/library.py – nelabo ar roku.
   Jautājumi un atbildes ir šifrēti (XOR + base64), lai tos neatrastu, meklējot kodā; tas NAV īsts slepenums.
   Katrā tēmā 3 jautājumi katrai vērtībai 100–500; pievienojot tēmu, katrai vērtībai nejauši izvēlas vienu. */
const KEY = 'kurszina';

export const LIBRARY = %s;

/** Tēmas jautājumi: [[punkti, jautājums, atbilde], …] */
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
        vals = [q[0] for q in tp['qs']]
        assert all(vals.count(v) == 3 for v in VALUES) and len(vals) == 15, f"{tp['id']}: vajag 3 jautājumus katrai vērtībai"
        assert all(q[1].strip() and q[2].strip() for q in tp['qs']), f"{tp['id']}: tukšs jautājums vai atbilde"
        data = base64.b64encode(xor(json.dumps(tp['qs'], ensure_ascii=False).encode('utf-8'))).decode()
        items.append({'id': tp['id'], 'name': tp['name'], 'icon': tp['icon'], 'n': len(tp['qs']), 'data': data})
    body = '[\n' + ',\n'.join('  ' + json.dumps(it, ensure_ascii=False) for it in items) + '\n]'
    open(OUT, 'w', encoding='utf-8').write(HEAD % body)
    print(f'{OUT}: {len(items)} tēmas')


def decode():
    s = open(OUT, encoding='utf-8').read()
    items = json.loads(re.search(r'export const LIBRARY = (\[.*?\n\]);', s, re.S).group(1))
    out = [{'id': it['id'], 'name': it['name'], 'icon': it['icon'],
            'qs': json.loads(xor(base64.b64decode(it['data'])).decode('utf-8'))} for it in items]
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'encode': encode(sys.argv[2])
    elif len(sys.argv) == 2 and sys.argv[1] == 'decode': decode()
    else: sys.exit(__doc__)
