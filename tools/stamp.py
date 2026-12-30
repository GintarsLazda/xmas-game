"""Kešatmiņas versija: pirms publicēšanas palaid `python3 tools/stamp.py`.
GitHub Pages ļauj pārlūkam failus paturēt 10 min, un JS moduļus (arī tos, ko ielādē vēlāk) pat Cmd+Shift+R neatjauno.
Skripts index.html ieraksta import map, kur katram js/ modulim ir ?v=<satura hash>, un to pašu pievieno CSS / skriptu saitēm.
Ja fails nav mainījies, tā adrese paliek tā pati (kešatmiņa joprojām strādā).
Tas arī ieraksta drošības politiku (CSP <meta>) ar import map hash: bez tā pārlūks iekļauto import map neizpildītu."""
import base64, hashlib, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def ver(path):
    return hashlib.sha1(open(os.path.join(ROOT, path), 'rb').read()).hexdigest()[:8]
files = []
for d, _, fs in os.walk(os.path.join(ROOT, 'js')):
    for f in fs:
        if f.endswith('.js') and '/vendor' not in d: files.append(os.path.relpath(os.path.join(d, f), ROOT))
files.sort()
imap = {'imports': {'./' + f: './' + f + '?v=' + ver(f) for f in files}}
p = os.path.join(ROOT, 'index.html')
s = open(p, encoding='utf-8').read()
block = '<script type="importmap" id="versions">\n' + json.dumps(imap, indent=1) + '\n</script>'
if 'id="versions"' in s:
    s = re.sub(r'<script type="importmap" id="versions">.*?</script>', lambda m: block, s, flags=re.S)
else:
    s = s.replace('<script src="js/vendor/peerjs.min.js"', block + '\n<script src="js/vendor/peerjs.min.js"', 1)
# CSS, bibliotēkas un main.js: ?v=<hash>
s = re.sub(r'(href|src)="((?:css|js)/[^"?]+\.(?:css|js))(?:\?v=[0-9a-f]+)?"', lambda m: f'{m.group(1)}="{m.group(2)}?v={ver(m.group(2))}"', s)
# CSP: tikai savi faili; savienojumi – PeerJS mākonis (0.peerjs.com), TURN paroles (Cloudflare Worker, tools/turn-worker.js) un lokāls testa serveris (&ps=127.0.0.1:9000)
body = block[block.index('>') + 1:block.rindex('</script>')]
digest = base64.b64encode(hashlib.sha256(body.encode('utf-8')).digest()).decode()
csp = ("default-src 'self'; "
       f"script-src 'self' 'sha256-{digest}'; "
       "style-src 'self' 'unsafe-inline'; "
       "img-src 'self' blob: data:; "
       "media-src 'self' blob:; "
       "font-src 'self'; "
       "connect-src 'self' https://0.peerjs.com wss://0.peerjs.com https://kurszina-turn.gintarss-lazda.workers.dev http://127.0.0.1:* ws://127.0.0.1:* http://localhost:* ws://localhost:*; "
       "object-src 'none'; base-uri 'self'; form-action 'none'")
meta = f'<meta http-equiv="Content-Security-Policy" content="{csp}">'
if 'http-equiv="Content-Security-Policy"' in s:
    s = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>', lambda m: meta, s)
else:
    s = s.replace('<title>', meta + '\n<title>', 1)
open(p, 'w', encoding='utf-8').write(s)
print('stamped', len(files), 'modules')
