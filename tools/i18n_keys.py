"""Atrod visus tulkojamos tekstus (t('…'), tk('…'), THEMES name/note) un pārbauda, vai tie ir js/data/lang/en.js un ru.js.
Palaišana: python3 tools/i18n_keys.py  (izvada trūkstošos; --list izvada visus)."""
import re, sys, os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STR = r"'((?:[^'\\]|\\.)*)'"
def js_files():
    for d, _, fs in os.walk(os.path.join(ROOT, 'js')):
        if 'vendor' in d or os.sep + 'data' in d: continue
        for f in fs:
            if f.endswith('.js'): yield os.path.join(d, f)
def call_args(src, name):
    """Visi teksta literāļi funkcijas name(...) argumentā (arī ternāros), līdz atbilstošajai iekavai vai pirmajam komatam augšējā līmenī."""
    out = []
    for m in re.finditer(r'(?<![\w.])' + name + r'\(', src):
        i, depth, q = m.end(), 1, None
        start = i
        while i < len(src) and depth:
            c = src[i]
            if q:
                if c == '\\': i += 1
                elif c == q: q = None
            elif c in "'`\"": q = c
            elif c in '([{': depth += 1
            elif c in ')]}': depth -= 1
            elif c == ',' and depth == 1: break
            i += 1
        out += [x.encode().decode('unicode_escape').encode('latin1').decode('utf-8') if '\\' in x else x for x in re.findall(STR, src[start:i])]
    return out
keys = set()
for f in js_files():
    s = open(f, encoding='utf-8').read()
    if f.endswith('i18n.js'): continue
    keys |= set(call_args(s, 't')) | set(call_args(s, 'tk'))
cfg = open(os.path.join(ROOT, 'js', 'config.js'), encoding='utf-8').read()
keys |= set(re.findall(r"(?:name|note): " + STR, cfg))
IGNORE = {'reveal'}   # fāzes nosaukums ternārajā izteiksmē t(...) iekšā, nevis teksts
keys = {k for k in keys if re.search(r'[A-Za-zĀ-ž]', k) and k not in IGNORE}
def dict_keys(lang):
    import subprocess
    path = os.path.join(ROOT, 'js', 'data', 'lang', lang + '.js')
    out = subprocess.run(['node', '--input-type=module', '-e',
        f"import d from {json.dumps('file://' + path)}; console.log(JSON.stringify(d))"], capture_output=True, text=True, check=True).stdout
    return json.loads(out)
if '--list' in sys.argv:
    print(json.dumps(sorted(keys), ensure_ascii=False, indent=1)); sys.exit()
bad = 0
for lang in ('en', 'ru'):
    d = dict_keys(lang)
    miss = sorted(keys - set(d)); extra = sorted(set(d) - keys)
    for k in miss: print(f'{lang} MISSING: {k}'); bad += 1
    for k in extra: print(f'{lang} unused: {k}')
    for k in keys & set(d):
        if set(re.findall(r'\{\w+\}', k)) != set(re.findall(r'\{\w+\}', d[k])): print(f'{lang} PLACEHOLDERS differ: {k}'); bad += 1
print('keys', len(keys), 'problems', bad)
sys.exit(1 if bad else 0)
