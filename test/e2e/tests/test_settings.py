"""Iestatījumi (tikai TV): QR kodi, noteikumi, jautājumu limiti, pārbaudes pirms spēles, izskats."""
import datetime
import re

import pytest
from playwright.sync_api import expect

from media_files import make_png
from pages.host import HostPage
from settings import SCREENS, TEST_SONG
from waits import wait_until

XMAS_LAST_DAY = datetime.date(2027, 1, 7)


def test_settings_show_team_qr_but_hide_remote_qr(host):
    expect(host.body).to_contain_text('Komandām: noskenējiet šo QR kodu')
    expect(host.body).not_to_contain_text('Nerādi šo kodu')
    expect(host.setup.teams_panel).not_to_contain_text('null')
    host.shot('s_setup')


def test_answer_time_is_saved(host):
    host.setup.set_answer_time(2)

    assert host.stored()['answerTime'] == 2


def test_double_questions_count_is_limited(host):
    host.setup.enable_doubles()

    host.setup.doubles_count.fill('99')
    expect(host.page.locator('.err', has_text='Ne vairāk kā 3')).to_be_visible()

    host.setup.set_doubles_count(1)
    stored = host.stored()
    assert stored['doubleOn'] is True and stored['doubleN'] == 1


def test_category_accepts_at_most_five_questions(host):
    category = host.setup.category(0)
    expect(category.questions).to_have_count(5)

    category.add_question()

    expect(category.error).to_contain_text('ne vairāk kā 5')
    expect(category.questions).to_have_count(5)
    category.root.screenshot(path=str(SCREENS / 's_max_questions.png'))


def test_preflight_lists_missing_answer_and_unsaved_questions(host):
    answer = host.setup.category(0).answers.first
    original = answer.input_value()

    answer.fill('')
    expect(answer).to_have_class(re.compile('invalid'))        # lauks bez atbildes – sarkans
    host.setup.go_to_game()
    expect(host.setup.preflight_items.filter(has_text='nav atbildes')).to_be_visible()
    expect(host.text('Sākt tik un tā →')).to_have_count(1)
    host.shot('s_preflight')

    host.setup.fix_problems()
    host.setup.category(0).answers.first.fill(original)
    expect(host.setup.preflight_items).to_have_count(0)
    expect(host.setup.unsaved_warning).to_have_count(1)     # jautājumi laboti → atgādinājums saglabāt failā

    host.setup.go_to_game()
    expect(host.setup.preflight_items.filter(has_text='nav saglabāti failā')).to_be_visible()
    host.setup.start_anyway()
    host.join.expect_visible()


def test_christmas_edition_offered_only_until_jan_7(host):
    xmas_on = datetime.date.today() <= XMAS_LAST_DAY
    host.expect_theme('neon')

    expect(host.setup.theme_options).to_have_count(4 if xmas_on else 3)
    if xmas_on:
        host.setup.pick_theme('xmas')
        host.expect_theme('xmas')
        expect(host.setup.snow).to_have_count(1)
        host.shot('s_theme_xmas_setup')


@pytest.mark.skipif(not TEST_SONG, reason='TEST_SONG nav norādīts')
def test_victory_song_start_time_is_saved(host):
    host.setup.set_song(TEST_SONG, '0:02')

    assert host.stored()['songStart'] == 2


@pytest.mark.parametrize('theme', ['neon', 'xmas'])
def test_settings_fit_on_a_phone_screen(devices, theme):
    """Vadītājs telefonā (iPhone 375 px): iestatījumi nav platāki par ekrānu, arī ar „🎄 Ziemassvētku edition” logo."""
    page = devices.open('phone', phone=True)
    page.set_viewport_size({'width': 375, 'height': 812})
    host = HostPage(page).open()
    host.set_state(theme=theme)
    host.reload()

    expect(host.text('Gaida komandas')).to_be_visible()
    assert host.horizontal_overflow() == 0
    host.shot(f'p_host_settings_{theme}')


def test_new_game_starts_with_an_empty_template(devices):
    """Kodā (publiskā repo) nav jautājumu ar atbildēm: jauna spēle sākas ar vienu tukšu tēmu, 5 tukšiem jautājumiem."""
    host = HostPage(devices.open('tv')).open(questions=False)

    expect(host.setup.categories).to_have_count(1)
    category = host.setup.category(0)
    expect(category.questions).to_have_count(5)
    for i in range(5):
        expect(category.question_texts.nth(i)).to_have_value('')
        expect(category.answers.nth(i)).to_have_value('')
    expect(host.body).not_to_contain_text('Piemēra jautājumi')
    assert host.stored()['tiebreak'] in ([], [['', '']] * 3)


def test_empty_template_check_says_it_once(devices):
    """K-6: tukšajai veidnei pārbaudes pirms spēles nedublējas („nav jautājuma” + „tēmai nav nosaukuma” + „tēmā nav jautājuma”)."""
    host = HostPage(devices.open('tv')).open(questions=False)

    host.setup.go_to_game()

    expect(host.setup.preflight_items).to_have_count(2)
    expect(host.setup.preflight_items.nth(0)).to_contain_text('Nav neviena jautājuma')
    expect(host.setup.preflight_items.nth(1)).to_contain_text('Nav neviena izšķirošā jautājuma')


def test_unnamed_topic_is_numbered_the_same_way(host):
    cats = host.stored()['cats']
    cats[0]['name'] = ''
    cats[0]['qs'][0][2] = ''                                     # bez nosaukuma un bez atbildes
    host.set_state(cats=cats)
    host.reload()

    host.setup.go_to_game()

    expect(host.setup.preflight_items.filter(has_text='Tēmai Nr. 1 nav nosaukuma')).to_have_count(1)
    expect(host.setup.preflight_items.filter(has_text='„Nr. 1”')).to_have_count(1)
    expect(host.setup.preflight_items.filter(has_text='#1')).to_have_count(0)


def test_team_list_shows_each_teams_emoji(host):
    host.set_state(teams=[{'id': 'a', 'name': 'Rūķi', 'color': '#e33', 'emoji': '🦊'},
                          {'id': 'b', 'name': 'Brieži', 'color': '#3e3', 'emoji': '🐻'}], scores=[0, 0])
    expect(host.setup.team_emojis).to_have_text(['🦊', '🐻'])     # K-7


def test_file_values_are_whole_numbers_within_limits(host, tmp_path):
    raw = '{"cats": [{"name": "Tēma", "qs": [[1e999, "J1", "A1"], [150.6, "J2", "A2"], [-5, "J3", "A3"], ["teksts", "J4", "A4"]]}]}'
    host.setup.load_json(tmp_path, raw)
    wait_until(lambda: host.stored()['cats'][0]['name'] == 'Tēma', 'fails ielādēts')
    assert [q[0] for q in host.stored()['cats'][0]['qs']] == [100000, 151, 0, 0]   # BUG-27: nav Infinity / null / daļskaitļu


def test_file_without_categories_is_rejected(host, tmp_path):
    before = host.stored()['cats']
    msg = host.setup.load_json(tmp_path, {'cats': []}, alert=True)
    assert 'nav nevienas tēmas' in msg
    assert host.stored()['cats'] == before                # BUG-28: tēmas nepazūd


def test_file_invalid_entries_are_skipped(host, tmp_path):
    data = {'cats': [None, {'name': 'Tēma', 'qs': [[100, 'J1', 'A1'], None, 'jautājums', [200, 'J2', 'A2']]}],
            'tiebreak': [None, 'str', ['Izšķirošais', 'Atbilde']]}
    msg = host.setup.load_json(tmp_path, data, alert=True)
    assert 'neielādēja: 5' in msg                           # BUG-28: izlaiž nederīgos, pārējos ielādē
    cats = host.stored()['cats']
    assert [c['name'] for c in cats] == ['Tēma']
    assert [q[:3] for q in cats[0]['qs']] == [[100, 'J1', 'A1'], [200, 'J2', 'A2']]
    assert host.stored()['tiebreak'] == [['Izšķirošais', 'Atbilde']]


# ---------- pārkārtošana (↑ ↓) ----------
def three_questions(name):
    return {'name': name, 'round': 0, 'qs': [[100, f'{name} J1', 'A1'], [200, f'{name} J2', 'A2'], [300, f'{name} J3', 'A3']]}


def test_question_moves_but_value_stays(host):
    cat = three_questions('Tēma')
    cat['qs'][0].append({'type': 'img', 'id': 'bilde1', 'name': 'bilde.png'})
    host.set_state(cats=[cat])
    host.reload()
    box = host.setup.category(0)

    box.move_question(0, 'down')
    qs = host.stored()['cats'][0]['qs']
    assert [q[:3] for q in qs] == [[100, 'Tēma J2', 'A2'], [200, 'Tēma J1', 'A1'], [300, 'Tēma J3', 'A3']]
    assert qs[1][3]['id'] == 'bilde1'                     # attēls pārvietojas līdzi jautājumam
    for i, text in enumerate(['Tēma J2', 'Tēma J1', 'Tēma J3']):
        expect(box.question_texts.nth(i)).to_have_value(text)

    box.move_question(2, 'up')
    assert [q[1] for q in host.stored()['cats'][0]['qs']] == ['Tēma J2', 'Tēma J3', 'Tēma J1']
    expect(box.questions.first.get_by_role('button', name='Jautājumu augstāk')).to_be_disabled()


def test_category_moves_within_its_round(host):
    host.set_state(cats=[three_questions('Pirmā'), three_questions('Otrā'), dict(three_questions('Trešā'), round=1)])
    host.reload()
    host.setup.category(0).move('down')
    assert [(c['name'], c['round']) for c in host.stored()['cats']] == [('Otrā', 0), ('Pirmā', 0), ('Trešā', 1)]
    expect(host.setup.category(1).root.get_by_role('button', name='Tēmu zemāk (uz TV – pa labi)', exact=True)).to_be_disabled()   # pēdējā šajā raundā


def test_reordering_during_the_game_keeps_played_and_double_marks(host):
    host.set_state(used={'0-0': True}, doubles=['1-2'], drawn=True)
    host.load_questions([three_questions('Pirmā'), three_questions('Otrā')], [])
    expect(host.setup.category(1).question_texts.first).to_have_value('Otrā J1')
    host.setup.category(0).move_question(0, 'down')        # izspēlētais „Pirmā J1” tagad 2. vietā
    assert host.stored()['used'] == {'0-1': True}
    host.setup.category(0).move('down')                    # tēmas apmainās – atzīmes līdzi
    stored = host.stored()
    assert [c['name'] for c in stored['cats']] == ['Otrā', 'Pirmā']
    assert stored['used'] == {'1-1': True} and stored['doubles'] == ['0-2']


def test_undo_after_moving_the_played_question_restores_it_in_its_new_place(game):
    """BUG-30: „Atsaukt” pēc pārkārtošanas atjauno to pašu jautājumu jaunajā vietā, nevis citu."""
    host = game.host
    game.play(('Rūķi', True))                               # „Tradīcijas · 100” – Bluķis
    host.open_settings()
    host.setup.category(0).move_question(0, 'down')        # tagad 200 vietā
    host.setup.go_to_game()
    host.press('u')
    expect(host.board.question).to_contain_text('Kādu koka gabalu')
    game.remote.correct()
    wait_until(lambda: host.stored()['used'] == {'0-1': True}, 'izspēlēts pārvietotais jautājums')


def test_undo_after_deleting_an_earlier_question(game):
    """BUG-30: arī pēc iepriekšēja jautājuma dzēšanas „Atsaukt” atjauno pareizo jautājumu."""
    host = game.host
    host.board.open_cell(5)                                # „Tradīcijas · 200” (2. rinda, 1. kolonna)
    expect(host.board.question).to_contain_text('maskotos')
    host.board.open_buzzers()
    game.phone('Rūķi').buzz_in()
    game.remote.correct()
    game.remote.to_board()
    host.open_settings()
    host.setup.category(0).delete_question(0)              # jautājums pārbīdās uz 1. vietu
    host.setup.go_to_game()
    host.press('u')
    expect(host.board.question).to_contain_text('maskotos')
    game.remote.correct()
    wait_until(lambda: host.stored()['used'] == {'0-0': True}, 'izspēlēts tas pats jautājums')


# ---------- priekšskatījums „tā izskatīsies uz TV” ----------
def test_preview_shows_the_board_and_questions_like_the_tv(host):
    before = host.stored()
    host.setup.open_preview()
    expect(host.setup.preview_cells).to_have_count(25)     # testa jautājumi: 5 tēmas × 5
    expect(host.setup.preview_cells.first).to_have_text('100')

    host.setup.preview_cells.first.click()
    expect(host.setup.preview_meta).to_have_text('Tradīcijas · 100')
    expect(host.setup.preview_text).to_contain_text('Kādu koka gabalu')
    expect(host.setup.preview_answer).to_be_hidden()
    host.press('a')
    expect(host.setup.preview_answer).to_have_text('Atbilde: Bluķi')

    host.setup.preview_button('Nākamais →').click()
    expect(host.setup.preview_meta).to_have_text('Tradīcijas · 200')
    expect(host.setup.preview_answer).to_be_hidden()      # nākamajam atbilde atkal paslēpta
    host.shot('s_preview_question')

    host.press('Escape')                                    # → tabula
    expect(host.setup.preview_cells.first).to_be_visible()
    host.press('Escape')                                    # → aizvērts
    expect(host.setup.preview).to_be_hidden()
    after = host.stored()
    assert (after['used'], after['scores']) == (before['used'], before['scores'])   # spēlei nekas nemainās


def test_preview_plays_the_tune_like_on_the_tv(host, media_files):
    host.setup.add_tune(0, 1, media_files['tune'])
    host.setup.preview_question(0, 1)
    expect(host.setup.preview_meta).to_have_text('Tradīcijas · 200')
    wait_until(host.clip_playing, 'melodija skan')
    expect(host.setup.preview_music).to_have_class(re.compile('on'))
    host.setup.preview_button('✕ Aizvērt').click()
    expect(host.setup.preview).to_be_hidden()
    wait_until(lambda: not host.clip_playing(), 'melodija apstājas, aizverot')


def test_preview_fits_a_phone_screen(host, tmp_path):
    """BUG-31: vadītāja telefonā uzraksts nepārklāj tēmu, ✕ vienmēr redzams, attēls nesaraujas (K-10)."""
    host.page.set_viewport_size({'width': 360, 'height': 640})
    host.setup.add_image(0, 0, make_png(tmp_path / 'foto.png', 1600, 1200))
    cats = host.stored()['cats']
    cats[0]['qs'][0][1] = 'Šis ir garš jautājums ar attēlu, lai pārbaudītu, vai viss ietilpst telefonā: ' * 3
    host.set_state(cats=cats)
    host.set_language('ru')
    host.setup.media_row(0, 0).locator('button.pv').click()
    host.page.keyboard.press('a')                          # ar atbildi
    expect(host.setup.preview_answer).to_be_visible()
    bar, meta = host.setup.preview_bar.bounding_box(), host.setup.preview_meta.bounding_box()
    assert bar['y'] + bar['height'] <= meta['y'], 'uzraksts pārklāj tēmu'
    expect(host.setup.preview_close_x).to_be_in_viewport(ratio=1)
    assert host.setup.preview_image.bounding_box()['height'] >= 100, 'attēls saraujies'
    host.setup.preview.locator('.qwrap').evaluate('w => w.scrollTop = w.scrollHeight')
    expect(host.setup.preview_close_x).to_be_in_viewport(ratio=1)   # arī noritinot uz leju
    host.setup.preview_close_x.click()
    expect(host.setup.preview).to_have_count(0)


def test_preview_is_closed_after_results_from_the_remote(game):
    """K-9: pults „🏆 Rezultāti” priekšskatījuma laikā → atgriežoties iestatījumos, priekšskatījums vairs nav atvērts."""
    host = game.host
    host.set_state(scores=[100, 0])                        # bez neizšķirta
    host.open_settings()
    host.setup.open_preview()
    expect(host.setup.preview).to_be_visible()
    game.remote.show_results()
    expect(host.show.finale).to_be_visible()
    host.show.close_finale()
    host.open_settings()
    expect(host.setup.category(0).questions.first).to_be_visible()
    expect(host.setup.preview).to_have_count(0)
