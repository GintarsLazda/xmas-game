"""Spēles mēģinājuma atskaite: soļi, pārbaudes, laiki un ekrānšāviņi no visām ierīcēm (test/screens/rehearsal/)."""
import re
import shutil
import time

from settings import SCREENS

DIR = SCREENS / 'rehearsal'


class Report:
    def __init__(self, devices):
        self.devices = devices          # conftest Devices: .pages {nosaukums: Page}
        self.steps = []                 # [{n, name, secs, checks: [str], ok}]
        self.notes = []
        self.t0 = time.monotonic()
        shutil.rmtree(DIR, ignore_errors=True)
        DIR.mkdir(parents=True, exist_ok=True)

    def step(self, name: str):
        self.steps.append({'n': len(self.steps) + 1, 'name': name, 'start': time.monotonic(), 'checks': [], 'ok': None})
        return self

    def check(self, text: str) -> None:
        self.steps[-1]['checks'].append(text)

    def note(self, text: str) -> None:
        self.notes.append(text)

    def done(self, shots: bool = True) -> None:
        s = self.steps[-1]
        s['ok'], s['secs'] = True, time.monotonic() - s['start']
        if shots:
            slug = re.sub(r'[^\w]+', '_', s['name']).strip('_')[:40]
            folder = DIR / f"{s['n']:02d}_{slug}"
            folder.mkdir(exist_ok=True)
            for label, page in self.devices.pages.items():
                page.screenshot(path=str(folder / f'{label}.png'))

    def write(self, failed: str = None) -> str:
        total = time.monotonic() - self.t0
        lines = ['# Spēles mēģinājums', '',
                 f"Rezultāts: {'❌ KRITA – ' + failed if failed else '✅ viss kārtībā'} · ilgums {total:.0f} s · ierīces: {len(self.devices.pages)}", '',
                 '| # | Solis | s | Pārbaudīts |', '|---|---|---|---|']
        for s in self.steps:
            mark = '✅' if s['ok'] else '❌'
            secs = f"{s['secs']:.1f}" if s.get('secs') is not None else '–'
            lines.append(f"| {s['n']} | {mark} {s['name']} | {secs} | {'; '.join(s['checks']) or '–'} |")
        if self.notes:
            lines += ['', '## Piezīmes', *[f'- {n}' for n in self.notes]]
        lines += ['', f'Ekrānšāviņi: {DIR}/<solis>/<ierīce>.png']
        path = DIR / 'report.md'
        path.write_text('\n'.join(lines) + '\n', encoding='utf-8')
        return str(path)
