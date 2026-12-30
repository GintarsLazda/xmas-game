"""TV / vadītāja lapa (?host). Viena lapa ar vairākiem ekrāniem – katram savs komponents:
host.setup (iestatījumi), host.join (QR logs), host.board (tabula un jautājums), host.show (izloze, rezultāti, izšķirošais)."""
import json
import re

from playwright.sync_api import Page, expect

from pages.base import BasePage
from sample_questions import CATEGORIES, TIEBREAK


class HostPage(BasePage):
    STORAGE_KEY = 'xmasHost_v1'

    def __init__(self, page: Page):
        super().__init__(page)
        self.setup = SetupView(page)
        self.join = JoinView(page)
        self.board = BoardView(page)
        self.show = ShowView(page)

    def open(self, questions: bool = True) -> 'HostPage':
        """Jauna spēle. Spēlē ir tikai tukša veidne, tāpēc ielādē testu jautājumus (questions=False – atstāj veidni)."""
        self.page.goto(self.url('host'))
        expect(self.text('Gaida komandas')).to_be_visible(timeout=15_000)
        if questions:
            self.load_questions(CATEGORIES, TIEBREAK)
        return self

    def load_questions(self, cats: list, tiebreak: list) -> None:
        """Kā ielāde no faila: jautājumi + izšķirošie, raundi sakārtoti, iestatījumi pārzīmēti."""
        self.page.evaluate("""v => Promise.all([import('./js/host/state.js'), import('./js/host/views/setup.js')])
            .then(([m, s]) => { Object.assign(m.H, v); m.fixRounds(m.H); m.save(); if (m.st.view !== 'game') s.renderSetup(); })""",
            {'cats': cats, 'tiebreak': tiebreak})

    def reload(self) -> None:
        self.page.reload()

    # saglabātais stāvoklis (localStorage)
    def last_team_sound(self) -> str:
        """Pēdējā atskaņotā komandas pogas skaņa (host/audio.js lastSound)."""
        return self.page.evaluate("import('./js/host/audio.js').then(m => m.lastSound)")

    def play_every_team_sound(self) -> list:
        """Atskaņo visas komandu skaņas pēc kārtas; atgriež to nosaukumus."""
        return self.page.evaluate("""() => Promise.all([import('./js/host/audio.js'), import('./js/config.js')])
            .then(([a, c]) => c.TEAM_SOUNDS.map(s => { a.buzzerBeep(s); return a.lastSound; }))""")

    def stored(self) -> dict:
        return self.page.evaluate(f"JSON.parse(localStorage.getItem('{self.STORAGE_KEY}'))")

    @property
    def peer_id(self) -> str:
        return self.stored()['peerId']

    @property
    def remote_key(self) -> str:
        return self.stored()['key']

    @property
    def scores(self) -> list:
        return self.stored()['scores']

    def team_scores(self) -> dict:
        """Komandas nosaukums → punkti (saglabātie)."""
        s = self.stored()
        return {tm['name']: (s['scores'][i] if i < len(s['scores']) else 0) or 0 for i, tm in enumerate(s['teams'])}

    def question_now(self) -> dict:
        """Atvērtais jautājums uz TV: {phase, points (ar raundu un ×2), double, answering (komandas nosaukums), order (cik nospieda), minus}."""
        return self.page.evaluate("""() => Promise.all([import('./js/host/state.js'), import('./js/host/game.js')]).then(([s, g]) => {
            const G = s.st.G, tm = s.H.teams[G.answering];
            return {phase: G.phase, points: g.qPoints(), double: !!G.double, answering: tm ? tm.name : null, order: G.order.length, minus: !!s.H.minus}; })""")

    def round_break_starter(self) -> str:
        return self.page.evaluate("import('./js/host/state.js').then(m => m.st.rb && m.H.teams[m.st.rb.starter].name)")

    # sagatavošana testiem: tieši maina spēles stāvokli (H) un izsūta to ierīcēm
    def use_theme(self, theme: str) -> None:
        """Izskats uzreiz (arī spēles laikā, bez iestatījumiem): neon / studio / paper / xmas."""
        self.page.evaluate("""t => Promise.all([import('./js/host/state.js'), import('./js/lib/theme.js')])
            .then(([s, th]) => { s.H.theme = t; s.save(); th.applyTheme(t); })""", theme)
        self.expect_theme(theme)

    def rename_teams(self, *names: str) -> None:
        """Komandām (pēc kārtas) citi nosaukumi."""
        teams = self.page.evaluate("import('./js/host/state.js').then(m => m.H.teams)")
        self.set_state(teams=[{**tm, 'name': n} for tm, n in zip(teams, names)] + teams[len(names):])

    def set_state(self, **values) -> None:
        """Piemēram set_state(scores=[500, 500]) – saglabā un izsūta visiem."""
        self.page.evaluate("""v => import('./js/host/state.js')
            .then(m => { Object.assign(m.H, v); m.save(); return import('./js/host/network.js'); })
            .then(n => { n.broadcast(); return import('./js/host/render.js'); })
            .then(r => r.refresh())""", values)

    def media_file_stored(self, media_id: str) -> bool:
        """Vai attēla / melodijas fails vēl ir pārlūka IndexedDB."""
        return self.page.evaluate("id => import('./js/lib/storage.js').then(m => m.idbGet('media:' + id)).then(v => !!v)", media_id)

    def clip_playing(self) -> bool:
        """Melodijas jautājuma fragments pašlaik skan uz TV."""
        return self.page.evaluate("import('./js/host/media.js').then(m => m.clipPlaying())")

    def song_playing(self) -> bool:
        """Uzvaras dziesma (vai tās paraugs iestatījumos) pašlaik skan."""
        return self.page.evaluate("import('./js/host/audio.js').then(m => m.songPlaying())")

    def turn_servers(self, worker) -> dict:
        """Spēles lapa pieprasa TURN paroles; Worker atbildi aizstāj worker: dict (JSON), HTTP kods vai None (nav tīkla).
        Atgriež {'used': saraksts, ko lapa tagad lieto, 'peer': ko saņem PeerJS jauniem savienojumiem}."""
        cors = {'Access-Control-Allow-Origin': '*'}
        def answer(route):
            if worker is None: route.abort()
            elif isinstance(worker, int): route.fulfill(status=worker, body='error', headers=cors)
            else: route.fulfill(status=200, json=worker, headers=cors)
        self.page.route('https://kurszina-turn.gintarss-lazda.workers.dev/**', answer)
        return self.page.evaluate("""import('./js/net/peer.js')
            .then(async m => ({used: await m.refreshIce(), peer: m.peerOpts().config.iceServers}))""")

    def set_timing(self, **values) -> None:
        """Paātrina laikus testam, piemēram set_timing(awardsDelayMs=500)."""
        self.page.evaluate("v => import('./js/config.js').then(m => Object.assign(m.TIMING, v))", values)

    def press(self, key: str) -> None:
        self.page.keyboard.press(key)

    def answer_next_dialog(self, accept: bool) -> list:
        """Nākamo pārlūka logu (confirm) apstiprina vai atceļ. Atgriež sarakstu, kurā pieraksta visus logus."""
        seen = []
        def handle(d):
            seen.append(d.message)
            d.accept() if accept and len(seen) == 1 else d.dismiss()
        self.page.on('dialog', handle)
        return seen

    def open_settings(self) -> None:
        self.page.get_by_text('⚙ Iestatījumi').click()

    def click_results(self) -> None:
        self.page.locator('.topbar').get_by_text('🏆 Rezultāti').click()


class SetupView(BasePage):
    """Iestatījumi: komandas, noteikumi, jautājumi, izskats, dziesma."""

    @property
    def teams_panel(self):
        return self.page.locator('#teamsPanel')

    def remove_team(self, index: int) -> None:
        self.teams_panel.locator('.teamrow:not(.muted)').nth(index).locator('button.bad').click()

    def set_delay(self, seconds) -> None:
        field = self._field('Sekundes, kamēr pogas bloķētas')
        field.fill(str(seconds))
        self.press_tab()

    @property
    def team_names(self) -> list:
        return self.teams_panel.locator('.teamrow input[maxlength]').evaluate_all('e => e.map(x => x.value)')

    @property
    def team_emojis(self):
        """Komandu sarakstā katrai komandai – tās emocijzīme."""
        return self.teams_panel.locator('.teamrow .temo')

    def go_to_game(self) -> None:
        self.page.get_by_text('▶ Uz spēli').first.click()

    @property
    def load_file_button(self):
        """„⬆ Ielādēt no faila” (poga; pārlūka faila lauks paslēpts tajā)."""
        return self.page.locator('label.btn', has_text='Ielādēt no faila')

    # noteikumi
    def _field(self, label: str):
        return self.page.locator(f'label:has-text("{label}") input')

    def set_answer_time(self, seconds: int) -> None:
        self._field('Laiks atbildei').fill(str(seconds))
        self.press_tab()

    def enable_doubles(self) -> None:
        self._field('Slepenie dubultie').check()
        expect(self.doubles_count).to_be_visible()

    @property
    def doubles_count(self):
        return self._field('Cik:')

    def set_doubles_count(self, n: int) -> None:
        self.doubles_count.fill(str(n))
        self.press_tab()

    def press_tab(self) -> None:
        self.page.keyboard.press('Tab')

    # jautājumi
    @property
    def categories(self):
        return self.page.locator('.catbox')

    def category(self, index: int = 0) -> 'CategoryBox':
        return CategoryBox(self.page.locator('.catbox').nth(index))

    def media_row(self, category: int, question: int):
        return self.page.locator('.catbox').nth(category).locator('.qmedia').nth(question)

    def add_image(self, category: int, question: int, path: str) -> None:
        self.media_row(category, question).locator('input[accept="image/*"]').set_input_files(path)
        expect(self.media_row(category, question).locator('img')).to_be_visible()

    def add_tune(self, category: int, question: int, path: str) -> None:
        self.media_row(category, question).locator('input[accept="audio/*"]').set_input_files(path)
        expect(self.media_row(category, question).get_by_text('▶ Klausīties')).to_be_visible()

    def set_tune_length(self, category: int, question: int, seconds: int) -> None:
        """Cik sekundes skan melodijas fragments (lauks „skan (s)”)."""
        field = self.media_row(category, question).locator('label', has_text='skan (s)').locator('input')
        field.fill(str(seconds))
        self.press_tab()

    # priekšskatījums „tā izskatīsies uz TV”
    def open_preview(self) -> None:
        self.page.get_by_role('button', name='👁 Priekšskatījums').click()

    def preview_question(self, category: int, question: int) -> None:
        """👁 pie jautājuma (attēla / melodijas rindā)."""
        self.media_row(category, question).get_by_role('button', name='Priekšskatīt uz TV').click()

    @property
    def preview(self):
        return self.page.locator('.preview')

    @property
    def preview_cells(self):
        return self.page.locator('.preview .board .cell')

    @property
    def preview_meta(self):
        return self.page.locator('.preview .qmeta')

    @property
    def preview_bar(self):
        """Uzraksts „👁 Priekšskatījums…” (šaurā ekrānā kopā ar ✕)."""
        return self.page.locator('.preview .pvbar')

    @property
    def preview_close_x(self):
        """✕ augšā – tikai šaurā ekrānā (telefonā)."""
        return self.page.locator('.preview .pvx')

    @property
    def preview_image(self):
        return self.page.locator('.preview .qimg')

    @property
    def preview_text(self):
        return self.page.locator('.preview .qtext')

    @property
    def preview_answer(self):
        return self.page.locator('.preview .qanswer')

    @property
    def preview_music(self):
        return self.page.locator('.preview .qmusic')

    def preview_button(self, name: str):
        return self.page.locator('.preview').get_by_role('button', name=name)

    def tune_button(self, category: int, question: int):
        """Melodijas „▶ Klausīties” / „⏹ Apturēt” poga pie jautājuma."""
        return self.media_row(category, question).locator('button:not(.bad):not(.pv)')

    def remove_media(self, category: int, question: int) -> None:
        self.media_row(category, question).locator('button.bad').click()

    @property
    def unsaved_warning(self):
        return self.page.locator('#qDirty .warn')

    # pārbaudes pirms spēles
    @property
    def preflight_items(self):
        return self.page.locator('.ask .checks li')

    def fix_problems(self) -> None:
        self.page.get_by_text('← Labot').click()

    def start_anyway(self) -> None:
        self.page.get_by_text('Sākt tik un tā →').click()

    # izskats
    @property
    def theme_options(self):
        return self.page.locator('.theme-opt')

    def pick_theme(self, theme: str) -> None:
        self.page.locator(f'.theme-opt[data-theme={theme}]').click()

    @property
    def snow(self):
        return self.page.locator('#snow')

    # dziesma
    def set_song(self, path: str, start: str) -> None:
        self.page.set_input_files('#songPanel input[type=file]', path)
        self.page.locator('#songStart').fill(start)
        self.press_tab()

    def preview_song(self) -> None:
        self.page.get_by_text('▶ Klausīties no šī brīža').click()

    # jauna spēle / turpināt
    def resume(self) -> None:
        self.page.get_by_text('Turpināt iepriekšējo spēli').click()

    @property
    def resume_prompt(self):
        return self.page.get_by_text('Turpināt iepriekšējo spēli')

    def new_game_same_teams(self) -> None:
        same = self.page.get_by_text('tās pašas komandas')
        if not same.count():                  # jautājums vēl nav atvērts (pēc pārlādes tas parādās pats)
            self.page.get_by_text('↺ Jauna spēle', exact=True).click()
        same.click()

    # raundi
    @property
    def round_tabs(self):
        return self.page.locator('.rtab')

    def add_round(self) -> None:
        self.page.get_by_text('+ Raunds').click()

    def toggle_round_mult(self) -> None:
        """Ķeksītis „Nākamajos raundos punkti ×2 / ×3”."""
        self.page.get_by_label('Nākamajos raundos punkti ×2 / ×3').click()

    # jautājumu bibliotēka
    def open_library(self) -> None:
        self.page.get_by_role('button', name='📚 Bibliotēka').click()
        expect(self.library_topics.first).to_be_visible()

    @property
    def library_topics(self):
        return self.page.locator('.libtopic')

    def add_from_library(self, name: str) -> None:
        self.library_topics.filter(has_text=name).click()

    def library_language(self, code: str) -> None:
        """Bibliotēkas jautājumu valoda: LV / EN / RU."""
        self.page.locator('.libhead .liblang').get_by_text(code, exact=True).click()

    def library_language_rows(self) -> int:
        """Cik rindās izkārtotas bibliotēkas valodu pogas (LV / EN / RU)."""
        return self.page.evaluate("new Set([...document.querySelectorAll('.libhead .liblang')].map(b => Math.round(b.getBoundingClientRect().top))).size")

    def library_source(self) -> str:
        """js/data/library.js teksts, kā to saņem pārlūks."""
        return self.page.evaluate("fetch('js/data/library.js').then(r => r.text())")

    def library_decoded(self) -> list:
        """Visu tēmu jautājumi atšifrēti: [{name: {lv, en, ru}, qs: {lv: [[punkti, jautājums, atbilde], …], en: …, ru: …}}]."""
        return self.page.evaluate("""import('./js/data/library.js')
            .then(m => m.LIBRARY.map(tp => ({name: tp.name, qs: Object.fromEntries(Object.entries(tp.data).map(([l, d]) => [l, m.unpack(d)]))})))""")

    def load_questions_file(self, path: str) -> None:
        """„⬆ Ielādēt no faila”."""
        self.page.set_input_files('input[accept=".json,application/json"]', path)

    def load_json(self, tmp_path, data, alert: bool = False):
        """Ielādē failu ar šādu saturu (dict vai JSON teksts). alert=True – sagaida paziņojumu un atgriež tā tekstu."""
        path = tmp_path / 'jautajumi.json'
        path.write_text(data if isinstance(data, str) else json.dumps(data, ensure_ascii=False), encoding='utf-8')
        if not alert:
            self.load_questions_file(str(path))
            return None
        with self.page.expect_event('dialog') as info:
            self.load_questions_file(str(path))
        info.value.accept()
        return info.value.message

    def change_remote_key(self) -> None:
        """Vadītāja pults sadaļā: parāda QR kodu un nomaina pults kodu (apstiprinājuma logu apstiprina)."""
        self.page.once('dialog', lambda d: d.accept())
        self.page.get_by_text('📱 Rādīt QR kodu').click()
        self.page.get_by_text('🔄 Mainīt pults kodu').click()

    def start_button_test(self) -> None:
        self.page.get_by_text('🔔 Pārbaudīt pogas').click()


class CategoryBox:
    def __init__(self, root):
        self.root = root

    @property
    def questions(self):
        return self.root.locator('.qrow')

    @property
    def answers(self):
        return self.root.locator('.ans')

    @property
    def question_texts(self):
        """Jautājuma teksta lauki (bez atbildes un vērtības)."""
        return self.root.locator('.qrow textarea')

    @property
    def error(self):
        return self.root.locator('.err')

    def add_question(self) -> None:
        self.root.get_by_text('+ Jautājums').click()

    def answer_widths(self) -> list:
        """Atbildes lauku platums pikseļos."""
        return self.answers.evaluate_all('e => e.map(x => Math.round(x.getBoundingClientRect().width))')

    @property
    def value_inputs(self):
        """Jautājumu vērtību lauki."""
        return self.root.locator('.qnum input')

    def move_question(self, index: int, direction: str) -> None:
        """↑ / ↓ pie jautājuma (index – no 0)."""
        name = 'Jautājumu augstāk' if direction == 'up' else 'Jautājumu zemāk'
        self.questions.nth(index).get_by_role('button', name=name).click()

    def move(self, direction: str) -> None:
        """↑ / ↓ pie tēmas: tēma augstāk (uz TV – pa kreisi) vai zemāk."""
        name = 'Tēmu augstāk (uz TV – pa kreisi)' if direction == 'up' else 'Tēmu zemāk (uz TV – pa labi)'
        self.root.get_by_role('button', name=name, exact=True).click()

    def move_to_round(self, number: int) -> None:
        """Izvēle „Raunds”: pārceļ tēmu uz n. raundu (1…)."""
        self.root.locator('select.rsel').select_option(str(number - 1))

    def delete_question(self, index: int) -> None:
        self.root.get_by_title('Dzēst jautājumu').nth(index).click()

    def delete(self) -> None:
        """„Dzēst tēmu” (apstiprinājuma logu apstiprina)."""
        self.root.page.once('dialog', lambda d: d.accept())
        self.root.get_by_text('Dzēst tēmu').click()


class JoinView(BasePage):
    """QR logs: komandas pievienojas un gaida."""

    @property
    def box(self):
        return self.page.locator('.joinbox')

    def expect_visible(self) -> None:
        expect(self.box).to_be_visible()

    def expect_ready(self, *names: str) -> None:
        for name in names:                                       # „✅ 🦊 Rūķi” – emocijzīme pirms nosaukuma
            expect(self.page.get_by_text(re.compile(r'✅ (\S+ )?' + re.escape(name)))).to_be_visible()
        expect(self.text('gatavi, gaida')).to_have_count(len(names))   # katrai komandai

    def start(self) -> None:
        self.page.get_by_text('Aiziet!').click()

    def back(self) -> None:
        self.page.keyboard.press('Escape')


class BoardView(BasePage):
    """Spēles tabula, atvērtais jautājums un vadības pogas uz TV."""

    @property
    def grid(self):
        return self.page.locator('.board')

    @property
    def cells(self):
        return self.page.locator('.cell')

    @property
    def used_cells(self):
        return self.page.locator('.cell.used')

    @property
    def top_buttons(self):
        """Augšējās joslas pogas (⏭, 🖥, 🏆, 📱, ⚙)."""
        return self.page.locator('.topbar .tbtns button')

    @property
    def presenter_button(self):
        return self.page.locator('.topbar .presbtn')

    @property
    def keys_hint(self):
        """„Taustiņi: Enter = pareizi …” zem jautājuma."""
        return self.page.locator('.hostkeys')

    @property
    def team_names(self):
        return self.page.locator('.scores .team .n')

    @property
    def team_scores(self):
        """Punkti TV punktu joslā (komandu secībā)."""
        return self.page.locator('.scores .team .s')

    def topic_title_fit(self) -> list:
        """Katram tēmas virsrakstam: {text, px, hyphens, broken} – hyphens = vārds pārnests pa zilbēm ar defisi,
        broken = vārds pārrauts bez defises vai teksts neietilpst."""
        return self.page.locator('.board .cat span').evaluate_all("""els => els.map(s => ({text: s.textContent.replaceAll('\\u00AD', ''),
            hyphens: s.textContent.includes('\\u00AD'),
            px: parseFloat(getComputedStyle(s).fontSize),
            broken: s.classList.contains('squeeze') || s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1}))""")

    def open_cell(self, index: int) -> None:
        self.cells.nth(index).click()

    def open_next_unused(self) -> None:
        self.page.locator('.cell:not(.used):not(.blank)').first.click()

    def open_buzzers(self) -> None:
        """Space: atver pogas uzreiz (nav jāgaida lasīšanas laiks)."""
        self.page.keyboard.press('Space')

    @property
    def online(self):
        return self.text('Komandas tiešsaistē')

    def expect_online(self, n: int, of: int) -> None:
        expect(self.text(f'Komandas tiešsaistē: {n}/{of}')).to_be_visible(timeout=40_000)

    @property
    def status(self):
        return self.page.locator('.qstatus')

    @property
    def meta(self):
        return self.page.locator('.qmeta')

    @property
    def answer(self):
        return self.page.locator('.qanswer')

    @property
    def question(self):
        """Jautājuma teksts uz TV."""
        return self.page.locator('.qwrap .qtext')

    @property
    def order(self):
        return self.page.locator('.order')

    @property
    def order_rows(self):
        return self.page.locator('.order span')

    @property
    def timer(self):
        return self.page.locator('.atimer')

    @property
    def timer_up(self):
        return self.page.locator('.atimer.up')

    @property
    def correct_button(self):
        return self.page.locator('.ctrls .ok:not([disabled])')

    @property
    def to_board_button(self):
        return self.page.get_by_text('Uz tabulu →')

    def to_board(self) -> None:
        self.to_board_button.click()

    @property
    def image(self):
        return self.page.locator('.qwrap .qimg')

    @property
    def tema_line(self):
        """Jautājuma augšējā rinda „TĒMA · 100”."""
        return self.page.locator('.qwrap .qmeta')

    @property
    def control_buttons(self):
        """Vadības pogas zem jautājuma (✓, ✗, „Uz tabulu →” …)."""
        return self.page.locator('.qwrap .ctrls button')

    @property
    def music(self):
        return self.page.locator('.qwrap .qmusic')

    def replay_tune(self) -> None:
        self.page.keyboard.press('r')

    @property
    def double_splash(self):
        return self.page.locator('.dsplash')

    @property
    def chooser(self):
        return self.page.locator('.team.chooser .n')

    # raundi
    @property
    def round_tag(self):
        return self.page.locator('.topbar .roundtag')

    @property
    def next_round_button(self):
        return self.page.get_by_text('⏭ Nākamais raunds')

    def next_round(self) -> None:
        """„⏭ Nākamais raunds” (apstiprinājuma logu, ja tāds ir, apstiprina)."""
        self.page.once('dialog', lambda d: d.accept())
        self.next_round_button.click()


class ShowView(BasePage):
    """Izloze, rezultāti, apbalvojumi, izšķirošais jautājums."""

    # izloze
    @property
    def draw(self):
        return self.page.locator('.draw')

    @property
    def draw_count(self):
        return self.page.locator('.draw .count')

    @property
    def draw_winner(self):
        return self.page.locator('.drawwin .wname')

    def wait_draw_winner(self) -> str:
        """Izlozes uzvarētāja nosaukums (bez emocijzīmes: „🐻 Brieži” → „Brieži”)."""
        expect(self.draw_winner).to_be_visible(timeout=12_000)
        return re.sub(r'^[^\w\s]+\s', '', self.draw_winner.inner_text())

    # starpekrāns starp raundiem
    @property
    def round_break(self):
        return self.page.locator('.rbreak')

    def close_draw(self) -> None:
        self.page.keyboard.press('Enter')

    # rezultāti
    @property
    def finale(self):
        return self.page.locator('.fin')

    @property
    def drumroll(self):
        return self.page.locator('.fin .drum')

    @property
    def champions(self):
        return self.page.locator('.fin .wname')

    @property
    def other_places(self):
        return self.page.locator('.finrow')

    @property
    def awards(self):
        return self.page.locator('.award')

    @property
    def award_descriptions(self):
        return self.page.locator('.award .adesc')

    def close_finale(self) -> None:
        self.page.keyboard.press('Escape')

    def names_sticking_out(self) -> list:
        """Rezultātos / apbalvojumos komandu nosaukumi, kas neietilpst savā kartītē vai ekrānā."""
        return self.page.evaluate("""() => [...document.querySelectorAll('.fin .ateams span, .fin .wname, .fin .finrow, .fin .champline')]
            .filter(e => { const r = e.getBoundingClientRect(), box = (e.closest('.award') || document.documentElement).getBoundingClientRect();
                return r.left < box.left - 1 || r.right > box.right + 1 || e.scrollWidth > e.clientWidth + 1; })
            .map(e => e.textContent)""")

    # izšķirošais jautājums
    def expect_tiebreak_intro(self) -> None:
        expect(self.text('⚔️ Neizšķirts!')).to_be_visible()

    def expect_tiebreak_question(self, n: int, of: int = 3) -> None:
        expect(self.text(f'Izšķirošais jautājums {n}/{of}')).to_be_visible()

    def start_tiebreak(self) -> None:
        self.page.keyboard.press('Enter')
