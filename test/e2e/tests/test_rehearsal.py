"""Spēles mēģinājums: pilna spēle ar 8 komandu telefoniem (dažādi ekrāni un valodas) un vadītāja pulti.
Izloze, 2 raundi ar dubultajiem jautājumiem, vienlaicīgi spiedieni, ✓ / ✗ / ↶ Atsaukt, telefona pārlāde,
starpekrāns, izšķirošais jautājums, rezultāti un apbalvojumi. Pēc katra soļa: punkti sakrīt ar aprēķināto,
neviens ekrāns neiziet ārpus malām, poga telefonā redzama visa, ekrānšāviņi no visām ierīcēm.

Ilgs, tāpēc parastajā testu palaišanā netiek iekļauts. Palaiž atsevišķi:
    python -m pytest test -m rehearsal -s
Atskaite: test/screens/rehearsal/report.md (ekrānšāviņi turpat, pa soļiem)."""
import pytest
from playwright.sync_api import expect

from pages.host import HostPage
from pages.phone import PhonePage
from pages.remote import RemotePage
from rehearsal_report import Report
from sample_questions import TIEBREAK
from settings import CONNECT_MS
from waits import wait_until

pytestmark = pytest.mark.rehearsal

# komanda, telefona ekrāns, valoda
PHONES = [
    ('Rūķi',   {'width': 320, 'height': 568}, 'lv'),
    ('Brieži', {'width': 360, 'height': 740}, 'en'),
    ('Pūces',  {'width': 375, 'height': 667}, 'ru'),
    ('Lāči',   {'width': 390, 'height': 844}, 'lv'),
    ('Ezīši',  {'width': 414, 'height': 896}, 'en'),
    ('Vilki',  {'width': 360, 'height': 800}, 'ru'),
    ('Lapsas', {'width': 393, 'height': 873}, 'lv'),
    ('Zaķi',   {'width': 412, 'height': 915}, 'en'),
]


def _cat(name, rnd, n):
    return {'name': name, 'round': rnd, 'qs': [[100 * (i + 1), f'{name}: jautājums {i + 1}?', f'Atbilde {i + 1}'] for i in range(n)]}


# 1. raunds: 2 tēmas × 3 jautājumi; 2. raunds (×2): 2 tēmas × 2 jautājumi
CATS = [_cat('Mūzika', 0, 3), _cat('Sports', 0, 3), _cat('Filmas', 1, 2), _cat('Daba', 1, 2)]


class Rehearsal:
    def __init__(self, devices, report):
        self.devices, self.r = devices, report
        self.host = self.remote = None
        self.phones = {}            # nosaukums → PhonePage
        self.ledger = {}            # nosaukums → punkti, ko sagaidām
        self.doubles = []           # raundi, kuros atvērts dubultais jautājums
        self.round = 1

    # ---------- palīgi ----------
    def phone(self, i: int) -> PhonePage:
        return self.phones[PHONES[i][0]]

    def expect_scores(self) -> None:
        wait_until(lambda: self.host.team_scores() == self.ledger,
                   f'punkti uz TV = aprēķinātie {self.ledger} (ir {self.host.team_scores()})')

    def screens_ok(self) -> None:
        wide = [label for label, page in self.devices.pages.items()
                if page.evaluate('document.documentElement.scrollWidth - innerWidth') > 0]
        assert not wide, f'ekrāns platāks par ierīci: {wide}'
        hidden = [name for name, p in self.phones.items() if not p.button_in_view()]
        assert not hidden, f'poga nav visa redzama: {hidden}'
        self.r.check(f'{len(self.devices.pages)} ekrāni bez pārplūdes')

    def open_q(self) -> dict:
        self.remote.open_next_unused()
        wait_until(lambda: self.host.question_now()['phase'] != 'board', 'jautājums atvērts')
        q = self.host.question_now()
        if q['double']:
            self.doubles.append(self.round)
            self.r.check(f'💣 dubultais ({q["points"]} p.)')
        return q

    def judge(self, name: str, ok: bool) -> None:
        q = self.host.question_now()
        assert q['phase'] == 'answering' and q['answering'] == name, f'atbild {q["answering"]}, gaidīja {name}'
        self.remote.correct() if ok else self.remote.wrong()
        self.ledger[name] += q['points'] if ok else (-q['points'] if q['minus'] else 0)
        self.expect_scores()

    def to_board(self) -> None:
        self.remote.to_board()

    # ---------- soļi ----------
    def join(self) -> None:
        self.r.step('Pieteikšanās – 8 telefoni un pults')
        devices = self.devices
        self.host = host = HostPage(devices.open('tv')).open(questions=False)
        host.load_questions(CATS, TIEBREAK)
        host.set_state(doubleOn=True, doubleN=1)
        host.set_timing(drawCountdown=2, doubleSplashMs=600, awardsDelayMs=800, awardStepMs=400)
        host.setup.go_to_game()
        if host.setup.preflight_items.count():
            host.setup.start_anyway()
        host.join.expect_visible()
        for i, (name, vp, lang) in enumerate(PHONES):
            p = PhonePage(devices.open(f'phone{i + 1}_{vp["width"]}_{lang}', phone=True, viewport=vp)).open(host.peer_id).join(name)
            p.set_language(lang)
            self.phones[name], self.ledger[name] = p, 0
        self.remote = RemotePage(devices.open('remote', phone=True)).open(host.peer_id, host.remote_key)
        host.join.expect_ready(*self.phones)
        teams = host.stored()['teams']
        assert len({tm['emoji'] for tm in teams}) == 8, 'katrai komandai sava emocijzīme'
        assert len({tm['sound'] for tm in teams}) == 8, 'katrai komandai sava pogas skaņa'
        self.r.check('8 komandas gatavas uz TV; emocijzīmes un skaņas visas dažādas; valodas LV/EN/RU')
        self.screens_ok()
        self.r.done()

    def draw(self) -> str:
        self.r.step('Izloze')
        self.host.join.start()
        winner = self.host.show.wait_draw_winner()
        self.r.check(f'izlozē uzvar {winner}')
        self.screens_ok()
        self.r.done()
        self.to_board()
        expect(self.host.board.grid).to_be_visible()
        for p in self.phones.values():
            expect(p.button).to_be_visible()
        return winner

    def bonus_question(self, winner: str) -> None:
        self.r.step('Izlozes balva – uzvarētājs atbild bez pogas')
        self.open_q()
        self.phones[winner].expect_answering()
        self.judge(winner, True)
        self.r.check(f'{winner} atbild pirmā, ✓ → +punkti')
        self.screens_ok()
        self.r.done()
        self.to_board()

    def race(self) -> None:
        self.r.step('Vienlaicīgi spiedieni – 3 komandas reizē')
        self.open_q()
        trio = [self.phone(i) for i in (1, 2, 3)]
        for p in trio:
            p.expect_can_press()
        for p in trio:
            p.press()
        wait_until(lambda: self.host.question_now()['order'] == 3, 'TV saņēma 3 spiedienus')
        first = self.host.question_now()['answering']
        self.phones[first].expect_answering()
        for p in trio:
            if p.name != first:
                p.expect_not_answering()
        self.r.check(f'TV secībā 3 komandas, atbild pirmā ({first})')
        self.screens_ok()
        self.r.done()
        self.judge(first, False)
        second = next(p for p in trio if p.name != first)
        second.expect_can_press()
        assert not self.phones[first].can_press(), 'kļūdījusies komanda vairs nevar spiest'
        second.buzz_in()
        self.judge(second.name, True)
        self.r.check(f'✗ {first} (bloķēta), ✓ {second.name}')
        self.to_board()

    def undo(self) -> None:
        self.r.step('↶ Atsaukt – ✓ pārvēršas par ✗')
        self.open_q()
        p = self.phone(4)
        p.buzz_in()
        before = dict(self.ledger)
        self.judge(p.name, True)
        self.remote.undo()
        self.ledger = before
        self.expect_scores()
        p.expect_answering()
        self.judge(p.name, False)
        self.r.check(f'{p.name}: ✓ → ↶ punkti atpakaļ, atkal atbild → ✗')
        self.remote.reveal()
        expect(self.host.board.answer).to_be_visible()
        self.r.check('neviens cits neatbild – „Rādīt atbildi”')
        self.screens_ok()
        self.r.done()
        self.to_board()

    def reload_phone(self) -> None:
        self.r.step('Telefons pārlādē lapu spēles vidū')
        p = self.phone(5)
        p.page.reload()
        expect(p.button).to_be_visible(timeout=CONNECT_MS)
        self.host.board.expect_online(8, 8)
        self.open_q()
        p.buzz_in()
        self.judge(p.name, True)
        self.r.check(f'{p.name} pievienojas atpakaļ pati, tiešsaistē 8/8, spiež un atbild ✓')
        self.screens_ok()
        self.r.done()
        self.to_board()

    def finish_round_one(self) -> None:
        self.r.step('1. raunda beigas')
        self.open_q()
        self.phone(6).buzz_in()
        self.judge(self.phone(6).name, True)
        self.to_board()
        self.open_q()
        self.phone(7).buzz_in()
        self.judge(self.phone(7).name, False)
        self.phone(0).buzz_in()
        self.judge(self.phone(0).name, True)
        self.to_board()
        expect(self.host.show.round_break).to_be_visible()
        starter = self.host.round_break_starter()
        low = min(self.ledger.values())
        assert self.ledger[starter] == low, f'sāk {starter} ({self.ledger[starter]}), bet vismazāk ir {low}'
        assert self.doubles.count(1) == 1, f'1. raundā viens dubultais jautājums (bija {self.doubles.count(1)})'
        self.r.check(f'starpekrāns „2. RAUNDS”; sāk {starter} ar vismazāk punktiem ({low}); 1. raundā 1 dubultais')
        self.screens_ok()
        self.r.done()
        self.remote.start_round()
        expect(self.host.show.round_break).to_have_count(0)
        self.round = 2

    def round_two(self) -> None:
        self.r.step('2. raunds – punkti ×2')
        self.open_q()
        self.phone(1).buzz_in()
        q = self.host.question_now()
        assert q['points'] in (200, 400, 800), f'2. raundā vērtība ×2 (ir {q["points"]})'
        self.judge(self.phone(1).name, True)
        self.to_board()
        self.open_q()
        self.phone(2).buzz_in()
        self.judge(self.phone(2).name, True)
        self.to_board()
        self.open_q()
        self.phone(3).buzz_in()
        self.judge(self.phone(3).name, False)
        self.phone(4).buzz_in()
        self.judge(self.phone(4).name, True)
        self.to_board()
        self.r.check('vērtības ×2, punkti sakrīt pēc katra ✓ / ✗')
        self.screens_ok()
        self.r.done()

    def tiebreak(self) -> str:
        self.r.step('Neizšķirts 1. vietā → izšķirošais jautājums')
        a, b = self.phone(0).name, self.phone(1).name
        top = max(self.ledger.values()) + 1000
        self.ledger[a] = self.ledger[b] = top
        self.host.set_state(scores=[self.ledger[tm['name']] for tm in self.host.stored()['teams']])
        self.r.note(f'Pirms pēdējā jautājuma {a} un {b} punkti iestatīti vienādi ({top}), lai pārbaudītu izšķirošo jautājumu.')
        self.open_q()
        self.remote.reveal()
        self.to_board()
        assert self.doubles.count(2) == 1, f'2. raundā viens dubultais jautājums (bija {self.doubles.count(2)})'
        self.host.show.expect_tiebreak_intro()
        self.remote.start_question()
        self.host.show.expect_tiebreak_question(1)
        self.phones[a].expect_can_press()
        self.phones[b].expect_can_press()
        others = [n for n in self.phones if n not in (a, b)]
        assert not any(self.phones[n].can_press() for n in others), 'pārējām komandām poga bloķēta'
        self.r.check(f'spiest var tikai {a} un {b}; 2. raundā 1 dubultais')
        self.phones[b].buzz_in()
        self.remote.correct()
        expect(self.host.text('uzvar!')).to_be_visible()
        self.expect_scores()
        self.r.check(f'{b} ✓ → uzvar, punkti nemainās')
        self.screens_ok()
        self.r.done()
        self.remote.next()
        return b

    def results(self, champion: str) -> None:
        self.r.step('Rezultāti un apbalvojumi')
        expect(self.host.show.champions).to_have_count(1)
        expect(self.host.show.champions).to_contain_text(champion)
        expect(self.remote.all_awards_shown).to_be_visible(timeout=30_000)
        self.expect_scores()
        for name, p in self.phones.items():
            expect(p.body).to_contain_text(str(self.ledger[name]))
        self.r.check(f'čempions {champion}; visi apbalvojumi parādīti; katrs telefons rāda savus punktus')
        self.screens_ok()
        assert not self.devices.errors, f'JS kļūdas: {self.devices.errors}'
        self.r.check('nevienā ierīcē JS kļūdu')
        self.r.done()
        self.r.note('Gala punkti: ' + ', '.join(f'{n} {s}' for n, s in sorted(self.ledger.items(), key=lambda x: -x[1])))


def test_dress_rehearsal(devices):
    report = Report(devices)
    g, failed = Rehearsal(devices, report), None
    try:
        g.join()
        winner = g.draw()
        g.bonus_question(winner)
        g.race()
        g.undo()
        g.reload_phone()
        g.finish_round_one()
        g.round_two()
        g.results(g.tiebreak())
    except BaseException as e:
        failed = (report.steps[-1]['name'] if report.steps else 'sākums') + ': ' + (str(e).splitlines() or [type(e).__name__])[0][:300]
        raise
    finally:
        print('\nAtskaite:', report.write(failed))
