"""Attēlu un melodiju jautājumi: fails tikai šajā pārlūkā, attēls uz TV, melodija skan, līdz kāds nospiež pogu."""
import re

from playwright.sync_api import expect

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


def test_tune_plays_until_someone_buzzes_and_resumes_after_wrong(host, join_party, media_files):
    host.setup.add_tune(0, 0, media_files['tune'])
    game = join_party(host)
    game.start()
    game.skip_draw_prize()
    rukis, briezi = game.phone('Rūķi'), game.phone('Brieži')

    host.board.open_cell(0)

    rukis.expect_can_press(timeout=1500)                   # pogas atveras uzreiz, bez lasīšanas laika
    wait_until(host.clip_playing, 'melodija skan')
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
