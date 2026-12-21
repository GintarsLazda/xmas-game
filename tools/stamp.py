"""Kešatmiņas versija: pirms publicēšanas palaid `python3 tools/stamp.py`.
GitHub Pages ļauj pārlūkam failus paturēt 10 min, un JS moduļus (arī tos, ko ielādē vēlāk) pat Cmd+Shift+R neatjauno.
Skripts index.html ieraksta import map, kur katram js/ modulim ir ?v=<satura hash>, un to pašu pievieno CSS / skriptu saitēm.
Ja fails nav mainījies, tā adrese paliek tā pati (kešatmiņa joprojām strādā)."""
import hashlib, json, os, re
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
open(p, 'w', encoding='utf-8').write(s)
print('stamped', len(files), 'modules')
