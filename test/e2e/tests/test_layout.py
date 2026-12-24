"""Izkārtojums: vadītājs telefonā, instrukcija šaurā ekrānā, TV augšējā josla un komandu kartītes (QA: BUG-13, 14, 16, K-1, 2, 3)."""
import pytest
from playwright.sync_api import expect

from pages.host import HostPage
from pages.landing import HelpPage
from pages.phone import PhonePage
from sample_questions import CATEGORIES, TIEBREAK

TEAMS = [{'id': 'a', 'name': 'Ziemassvētku vecīši', 'color': '#e33', 'emoji': '🦄'},
         {'id': 'b', 'name': 'Brieži', 'color': '#3e3', 'emoji': '🐻'},
         {'id': 'c', 'name': 'Rūķi', 'color': '#33e', 'emoji': '🦊'}]


def host_with_teams(page) -> HostPage:
    """Vadītājs ar 3 komandām (bezsaistē) un notikušu izlozi; iestatījumi."""
    host = HostPage(page).open()
    host.set_state(teams=TEAMS, scores=[0, 0, 0], drawn=True)
    return host


def to_board(host: HostPage) -> None:
    host.setup.go_to_game()
    host.join.back()                                     # komandas bezsaistē – QR logs; Esc → tabula
    expect(host.board.cells.first).to_be_visible()


def phone(devices, width: int):
    page = devices.open('phone', phone=True)
    page.set_viewport_size({'width': width, 'height': 800})
    return page


@pytest.mark.parametrize('width', [360, 414])
def test_phone_host_game_fits_the_screen(devices, width):
    """BUG-13, K-3: spēlē augšējā josla ietilpst telefonā, bez vadītāja loga pogas un taustiņu saraksta."""
    host = host_with_teams(phone(devices, width))
    to_board(host)

    for lang in ('lv', 'ru', 'en'):
        host.set_language(lang)
        assert host.horizontal_overflow() == 0, lang
        expect(host.board.top_buttons.last).to_be_in_viewport()   # ⚙ Iestatījumi
    expect(host.board.presenter_button).to_be_hidden()
    host.set_language('lv')
    host.shot(f'p_host_board_{width}')

    host.board.open_cell(0)
    expect(host.board.keys_hint).to_be_hidden()
    assert host.horizontal_overflow() == 0


@pytest.mark.parametrize('width', [320, 375])
def test_phone_host_settings_with_teams_fit_the_screen(devices, width):
    """BUG-14: komandu rindas (nosaukums, krāsa, punkti, ✕) ietilpst telefona ekrānā."""
    host = host_with_teams(phone(devices, width))

    assert host.horizontal_overflow() == 0
    remove = host.setup.teams_panel.locator('.teamrow button.bad').first     # ✕ noņemt komandu
    remove.scroll_into_view_if_needed()
    expect(remove).to_be_in_viewport()
    host.setup.teams_panel.screenshot(path=str(__import__('settings').SCREENS / f'p_host_teams_{width}.png'))


@pytest.mark.parametrize('width', [360, 414])
def test_phone_host_topic_names_are_not_broken_mid_word(devices, width):
    """Vadītājs telefonā, 6 tēmas: tēmu nosaukumos vārdi netiek pārrauti („TRADĪ CIJAS”), burti saraujas, bet ne mazāk par 9 px.
    Vārds, kas neietilpst arī tad, tiek pārnests pa zilbēm ar defisi („Zie-mass-vēt-ku”)."""
    host = host_with_teams(phone(devices, width))
    host.load_questions(CATEGORIES + [dict(CATEGORIES[0], name='Ziemassvētku tradīcijas')], TIEBREAK)
    to_board(host)

    for lang in ('lv', 'ru'):
        host.set_language(lang)
        fits = host.board.topic_title_fit()
        assert len(fits) == 6
        assert not [f for f in fits if f['broken']], fits
        assert min(f['px'] for f in fits) >= 9, fits
        assert len({f['px'] for f in fits}) == 1, fits                  # K-4: visām tēmām viens burtu izmērs
        assert not [f for f in fits if f['hyphens'] and f['text'] in ('Galds', 'Latvija')], fits   # īsie – bez defisēm
        assert host.horizontal_overflow() == 0, lang                    # visas 6 kolonnas ekrānā
        expect(host.board.cells.last).to_be_in_viewport()
    host.set_language('lv')
    host.shot(f'p_host_topics_{width}')


def test_remote_topic_names_are_not_cut_mid_word(game):
    """BUG-18: pultī (telefons) ar 6 tēmām gari nosaukumi nav nogriezti („TRADĪCIJ”), visām viens izmērs."""
    game.host.set_state(cats=CATEGORIES + [dict(CATEGORIES[0], name='Tradīcijas un Ziemassvētku brīnumi')], round=0)
    remote = game.remote
    remote.page.set_viewport_size({'width': 360, 'height': 800})
    expect(remote.page.locator('.rgrid .h')).to_have_count(6)

    fits = remote.topic_title_fit()
    assert not [f for f in fits if f['broken']], fits
    assert len({f['px'] for f in fits}) == 1 and fits[0]['px'] >= 8, fits
    assert remote.horizontal_overflow() == 0
    remote.shot('p_remote_topics')


def test_phone_host_load_file_is_a_button(devices):
    """K-5: telefonā „⬆ Ielādēt no faila” ir poga ar visu tekstu, nevis saspiests pārlūka lauks („No…en”)."""
    host = host_with_teams(phone(devices, 360))

    button = host.setup.load_file_button
    expect(button).to_be_visible()
    expect(button.locator('input[type=file]')).to_be_hidden()
    assert button.evaluate('e => e.scrollWidth <= e.clientWidth + 1'), 'teksts nogriezts'


def test_tv_topic_names_keep_full_size(devices):
    """TV: parastiem nosaukumiem burti netiek samazināti (tikai, ja neietilpst)."""
    host = host_with_teams(devices.open('tv'))
    to_board(host)

    fits = host.board.topic_title_fit()
    sizes = {f['px'] for f in fits}
    assert len(sizes) == 1 and not [f for f in fits if f['broken'] or f['hyphens']], fits


def test_help_keys_table_fits_a_narrow_phone(devices):
    """BUG-16: instrukcijas taustiņu tabula 320 px ekrānā visās valodās."""
    page = phone(devices, 320)
    help_page = HelpPage(page)
    page.goto(help_page.url('help'))
    help_page.wait()

    for lang in ('lv', 'en', 'ru'):
        help_page.set_language(lang)
        assert help_page.horizontal_overflow() == 0, lang


def test_tv_top_bar_buttons_stay_on_one_line(devices):
    """K-1: TV (1280×720), krieviski, ar „⏭ Nākamais raunds”: neviena poga nelūzt divās rindās (visas vienā augstumā)."""
    host = host_with_teams(devices.open('tv'))
    host.set_state(cats=[dict(c, round=0 if i < 3 else 1) for i, c in enumerate(host.stored()['cats'])])
    host.reload()
    to_board(host)
    host.set_language('ru')

    heights = host.board.top_buttons.evaluate_all('b => b.map(x => Math.round(x.getBoundingClientRect().height))')
    assert len(heights) >= 5 and max(heights) < min(heights) * 1.4, heights     # divās rindās poga būtu ~2× augstāka
    assert host.horizontal_overflow() == 0
    host.shot('tv_topbar_ru')


def test_tv_long_team_name_is_not_cut_with_few_teams(devices):
    """K-2: ar 3 komandām garš nosaukums redzams pilnībā (nogriež tikai, ja komandu daudz)."""
    host = host_with_teams(devices.open('tv'))
    to_board(host)

    name = host.board.team_names.first
    expect(name).to_have_text('🦄 Ziemassvētku vecīši')
    assert name.evaluate('e => e.scrollWidth <= e.clientWidth'), 'nosaukums nogriezts ar „…”'


@pytest.mark.parametrize('size', [(320, 568), (360, 640)])
def test_phone_join_title_is_not_covered_on_short_screens(host, devices, size):
    host.setup.go_to_game()
    page = devices.open('phone0', phone=True)
    page.set_viewport_size({'width': size[0], 'height': size[1]})
    form = PhonePage(page).open(host.peer_id)
    for lang in ('lv', 'ru'):                              # BUG-20: virsraksts 2 rindās
        page.evaluate(f"localStorage.setItem('kzLang_v1', '{lang}')")
        form.open(host.peer_id)
        assert form.form_title_fit() == {'cut': False, 'covered': False}, lang


def test_phone_host_answer_fields_are_wide_enough(devices):
    host = HostPage(phone(devices, 390)).open()
    widths = host.setup.category(0).answer_widths()
    assert widths and min(widths) >= 150, widths           # agrāk – šaurajā vērtības kolonnā (~10 px)
    assert host.horizontal_overflow() == 0
