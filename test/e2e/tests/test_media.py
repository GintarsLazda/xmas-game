"""Attēlu un melodiju jautājumi: fails tikai šajā pārlūkā, attēls uz TV, melodija skan, līdz kāds nospiež pogu."""
import re

import pytest
from playwright.sync_api import expect

from media_files import make_png
from waits import wait_until


def test_image_question_shows_the_picture_only_on_tv(host, join_party, media_files):
    host.setup.add_image(0, 0, media_files['image'])
    game = join_party(host)
    game.start()
    game.skip_draw_prize()

    host.board.open_cell(0)

    expect(host.board.image).to_be_visible()
    expect(host.board.image).to_have_attribute('src', re.compile('^blob:'))
    for phone in game.phones:
        expect(phone.page.locator('img')).to_have_count(0)    # telefoni rāda tikai pogu
    expect(game.remote.text('🖼 bilde.png')).to_be_visible()
    host.shot('s_image_question')


def test_short_tune_opens_buttons_when_it_ends_instead_of_silence(host, join_party, media_files):
    """K-14: fragments (1 s) īsāks par pogu bloķēšanu (6 s) – pogas atveras, tiklīdz melodija beidzas, nevis pēc klusuma."""
    host.setup.add_tune(0, 0, media_files['tune'])
    host.setup.set_tune_length(0, 0, 1)
    host.setup.set_delay(6)
    game = join_party(host)
    game.start()
    game.skip_draw_prize()
    rukis = game.phone('Rūķi')

    host.board.open_cell(0)

    rukis.expect_cannot_press()
    rukis.expect_can_press(timeout=4000)
    assert not host.clip_playing()


def test_tune_plays_until_someone_buzzes_and_resumes_after_wrong(host, join_party, media_files):
    """Melodija skan uzreiz, bet pogas atveras pēc tā paša bloķēšanas laika kā citiem jautājumiem (Ziemassvētku spēlē – uzreiz)."""
    host.setup.add_tune(0, 0, media_files['tune'])
    host.setup.set_delay(4)
    game = join_party(host)
    game.start()
    game.skip_draw_prize()
    rukis, briezi = game.phone('Rūķi'), game.phone('Brieži')

    host.board.open_cell(0)

    wait_until(host.clip_playing, 'melodija skan jau, kamēr pogas bloķētas')
    rukis.expect_cannot_press()
    rukis.expect_can_press(timeout=6000)
    assert host.clip_playing()
    expect(host.board.music).to_have_class(re.compile('on'))
    host.shot('s_tune_question')

    rukis.press()
    rukis.expect_answering()
    wait_until(lambda: not host.clip_playing(), 'melodija apstājas, kad nospiež pogu')

    game.remote.wrong()
    wait_until(host.clip_playing, 'pēc ✗ melodija turpinās pārējām')

    briezi.buzz_in()
    wait_until(lambda: not host.clip_playing(), 'apstājas atkal')
    game.remote.replay_tune()
    wait_until(host.clip_playing, '🔁 Vēlreiz – skan arī, kamēr komanda atbild')

    game.remote.correct()
    game.remote.to_board()
    wait_until(lambda: not host.clip_playing(), 'tabulā melodija neskan')


def test_missing_media_file_is_reported_before_the_game(host):
    cats = host.stored()['cats']
    cats[0]['qs'][0] = cats[0]['qs'][0][:3] + [{'type': 'img', 'id': 'nav0fails', 'name': 'pazudusi.png'}]
    host.set_state(cats=cats)
    host.reload()

    expect(host.setup.media_row(0, 0).locator('.err')).to_contain_text('pazudusi.png')
    host.setup.go_to_game()
    expect(host.setup.preflight_items.filter(has_text='attēla fails nav šajā pārlūkā')).to_be_visible()


def test_short_tune_plays_once_and_does_not_loop(host, join_party, media_files):
    """BUG-07: melodija, kas īsāka par fragmentu (3 s < 15 s), nospēlē vienreiz un neskan pa apli."""
    host.setup.add_tune(0, 0, media_files['short_tune'])
    game = join_party(host)
    game.start()
    game.skip_draw_prize()

    host.board.open_cell(0)

    wait_until(host.clip_playing, 'melodija skan')
    wait_until(lambda: not host.clip_playing(), 'melodija beidzas', timeout_s=6)
    host.page.wait_for_timeout(2500)                     # vecajā versijā šeit sāka no jauna
    assert not host.clip_playing()
    game.remote.replay_tune()
    wait_until(host.clip_playing, '🔁 Vēlreiz – skan vēlreiz')


def test_undo_does_not_restart_the_tune_while_team_answers(host, join_party, media_files):
    """BUG-08: R (vēlreiz) → ✓ → „Atsaukt”: komanda atkal atbild, melodija neskan."""
    host.setup.add_tune(0, 0, media_files['tune'])
    game = join_party(host)
    game.start()
    game.skip_draw_prize()
    host.board.open_cell(0)
    game.phone('Rūķi').buzz_in()
    game.remote.replay_tune()
    wait_until(host.clip_playing, 'skan pēc 🔁')

    game.remote.correct()
    wait_until(lambda: not host.clip_playing(), 'apstājas pēc ✓')
    host.press('u')

    expect(host.board.correct_button).to_have_count(1)  # Rūķi atkal atbild
    host.page.wait_for_timeout(1000)
    assert not host.clip_playing()


def test_deleting_a_category_removes_its_files(host, media_files):
    """BUG-09: dzēšot tēmu, tās melodija tiek izdzēsta arī no pārlūka atmiņas (IndexedDB)."""
    host.setup.add_tune(1, 0, media_files['tune'])
    media_id = host.stored()['cats'][1]['qs'][0][3]['id']
    assert host.media_file_stored(media_id)

    host.setup.category(1).delete()

    wait_until(lambda: not host.media_file_stored(media_id), 'fails izdzēsts no IndexedDB')


# ---------- paraugi iestatījumos (QA: BUG-21..24, K-8) ----------
def with_two_tunes(host, media_files):
    """Iestatījumos divas melodijas (1. tēmas 1. un 2. jautājums)."""
    host.setup.add_tune(0, 0, media_files['tune'])
    host.setup.add_tune(0, 1, media_files['tune'])
    return host.setup.tune_button(0, 0), host.setup.tune_button(0, 1)


def leave_settings(host):
    host.setup.go_to_game()
    if host.setup.preflight_items.count():
        host.setup.start_anyway()
    host.join.expect_visible()


def test_only_the_playing_tune_shows_stop(host, media_files):
    first, second = with_two_tunes(host, media_files)
    first.click()
    wait_until(host.clip_playing, 'melodija skan')
    expect(first).to_have_text('⏹ Apturēt')
    expect(second).to_have_text('▶ Klausīties')            # BUG-21: otra neskan

    second.click()                                         # sāk otru, pirmā apstājas
    expect(second).to_have_text('⏹ Apturēt')
    expect(first).to_have_text('▶ Klausīties')
    assert host.clip_playing()


def test_tune_preview_stops_when_the_game_opens(host, media_files):
    first, _ = with_two_tunes(host, media_files)
    first.click()
    wait_until(host.clip_playing, 'melodija skan')
    leave_settings(host)
    wait_until(lambda: not host.clip_playing(), 'melodijas paraugs apstājies')


def test_song_preview_stops_when_the_game_opens(host, media_files):
    with_two_tunes(host, media_files)
    host.setup.set_song(media_files['tune'], '0:00')
    host.setup.preview_song()
    wait_until(host.song_playing, 'dziesma skan')
    leave_settings(host)
    wait_until(lambda: not host.song_playing(), 'dziesmas paraugs apstājies')


def test_only_one_preview_plays_at_once(host, media_files):
    first, _ = with_two_tunes(host, media_files)
    host.setup.set_song(media_files['tune'], '0:00')
    first.click()
    wait_until(host.clip_playing, 'melodija skan')

    host.setup.preview_song()                              # dziesma → melodija apstājas
    wait_until(host.song_playing, 'dziesma skan')
    wait_until(lambda: not host.clip_playing(), 'melodija apstājusies')
    expect(first).to_have_text('▶ Klausīties')

    first.click()                                          # melodija → dziesma apstājas
    wait_until(host.clip_playing, 'melodija skan')
    assert not host.song_playing()


def test_removing_another_tune_keeps_the_playing_one(host, media_files):
    first, _ = with_two_tunes(host, media_files)
    first.click()
    wait_until(host.clip_playing, 'melodija skan')
    host.setup.remove_media(0, 1)
    expect(host.setup.media_row(0, 1).get_by_text('🎵 Melodija')).to_be_visible()
    assert host.clip_playing()                             # K-8: 1. jautājuma melodija skan tālāk
    expect(first).to_have_text('⏹ Apturēt')


@pytest.mark.parametrize('size', [(1280, 720), (1366, 768)])
def test_long_image_question_fits_the_screen(host, tmp_path, size):
    host.page.set_viewport_size({'width': size[0], 'height': size[1]})
    host.setup.add_image(0, 0, make_png(tmp_path / 'foto.png', 1600, 1200))   # liels kā fotogrāfija
    cats = host.stored()['cats']
    cats[0]['qs'][0][1] = 'Šis ir garš jautājums ar attēlu, lai pārbaudītu, vai viss ietilpst ekrānā: ' * 3   # ~250 zīmes
    cats[0]['qs'][0][2] = 'Gara atbilde, kas aizņem vairāk vietas uz ekrāna nekā parasti ' * 1 + '– tā ir'
    host.set_state(cats=cats, teams=[{'id': 'a', 'name': 'Rūķi', 'color': '#e33', 'emoji': '🦊'}], scores=[0], drawn=True)
    host.setup.go_to_game()
    if host.setup.preflight_items.count():
        host.setup.start_anyway()
    host.join.back()
    host.board.open_cell(0)
    host.press('a')                                        # „Rādīt atbildi”
    expect(host.board.answer).to_be_visible()
    expect(host.board.tema_line).to_be_in_viewport(ratio=1)   # BUG-25: augšējā rinda redzama
    expect(host.board.control_buttons.last).to_be_in_viewport(ratio=1)   # „Uz tabulu →”
    expect(host.board.image).to_be_visible()


def test_long_image_question_keeps_the_picture_on_a_host_phone(host, tmp_path):
    """K-10: vadītāja telefonā ar garu jautājumu attēls nesaraujas līdz nullei (pārējo var ritināt)."""
    host.page.set_viewport_size({'width': 360, 'height': 640})
    host.setup.add_image(0, 0, make_png(tmp_path / 'foto.png', 1600, 1200))
    cats = host.stored()['cats']
    cats[0]['qs'][0][1] = 'Šis ir garš jautājums ar attēlu, lai pārbaudītu, vai viss ietilpst ekrānā: ' * 3   # ~250 zīmes
    host.set_state(cats=cats, teams=[{'id': 'a', 'name': 'Rūķi', 'color': '#e33', 'emoji': '🦊'}], scores=[0], drawn=True)
    host.setup.go_to_game()
    if host.setup.preflight_items.count():
        host.setup.start_anyway()
    host.join.back()
    host.board.open_cell(0)
    expect(host.board.image).to_be_visible()
    assert host.board.image.bounding_box()['height'] >= 100
    host.press('a')                                        # „Rādīt atbildi”
    expect(host.board.answer).to_be_visible()
    assert host.board.image.bounding_box()['height'] >= 100
