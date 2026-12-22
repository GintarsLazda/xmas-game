"""Raundi: tabula rāda tikai pašreizējā raunda tēmas; pēc raunda – starpekrāns, sāk komanda ar vismazāk punktiem; nākamajā raundā punkti ×2."""
import json

from playwright.sync_api import expect

from waits import wait_until


def two_rounds(host, used=None):
    """1. raundā 2 jautājumi, 2. raundā 1 (vērtība 100 → uz TV 200)."""
    host.set_state(cats=[
        {'name': 'Pirmā', 'round': 0, 'qs': [[100, 'Jautājums 1', 'A1'], [100, 'Jautājums 2', 'A2']]},
        {'name': 'Otrā', 'round': 1, 'qs': [[100, 'Jautājums 3', 'A3']]},
    ], used=used or {}, round=0, doubles=[])


def test_round_break_after_last_question_then_points_doubled(game):
    host = game.host
    two_rounds(host, used={'0-0': True})
    expect(host.board.round_tag).to_have_text('1. raunds')

    game.play(('Rūķi', True))                              # 1. raunda pēdējais jautājums → starpekrāns

    expect(host.show.round_break).to_contain_text('2. RAUNDS!')
    expect(host.show.round_break).to_contain_text('Punkti tagad ×2')
    expect(host.show.round_break).to_contain_text('Sāk: Brieži')   # vismazāk punktu
    expect(game.phone('Brieži').text('Jūs sākat')).to_be_visible()
    host.shot('s_round_break')

    game.remote.start_round()

    expect(host.show.round_break).to_have_count(0)
    expect(host.board.round_tag).to_have_text('2. raunds · ×2')
    expect(host.board.cells).to_have_text(['200'])
    expect(host.board.chooser).to_contain_text('Brieži')
    game.play(('Brieži', True))                            # pēdējais raunds → rezultāti
    expect(host.show.finale).to_be_visible()
    assert host.scores == [100, 200]


def test_next_round_early_and_back_with_escape(game):
    host = game.host
    two_rounds(host)

    host.board.next_round()                                # 1. raundā vēl 2 jautājumi – ar apstiprinājumu
    expect(host.show.round_break).to_be_visible()
    host.press('Escape')                                   # pārdomāja – atpakaļ uz 1. raunda tabulu
    expect(host.show.round_break).to_have_count(0)
    expect(host.board.round_tag).to_have_text('1. raunds')

    game.remote.next_round()
    expect(host.show.round_break).to_be_visible()
    host.press('Enter')

    expect(host.board.cells).to_have_text(['200'])
    wait_until(lambda: host.stored()['round'] == 1, 'raunds saglabāts')


def test_last_answer_of_round_can_be_undone_from_round_break(game):
    host = game.host
    two_rounds(host, used={'0-0': True})
    game.play(('Rūķi', True))
    expect(host.show.round_break).to_be_visible()

    host.press('Escape')
    host.press('u')

    expect(host.board.correct_button).to_have_count(1)    # Rūķi atkal atbild
    wait_until(lambda: host.scores == [0, 0], 'punkti atsaukti')


def test_rounds_in_settings(host):
    host.setup.add_round()

    expect(host.setup.round_tabs).to_have_count(2)
    expect(host.setup.round_tabs.nth(1)).to_have_attribute('aria-pressed', 'true')
    expect(host.page.locator('.catbox')).to_have_count(1)  # 2. raundā pagaidām viena tēma
    expect(host.text('Nākamajos raundos punkti ×2 / ×3')).to_be_visible()
    assert [c['round'] for c in host.stored()['cats']][-1] == 1
    host.shot('s_rounds_settings')


def test_old_file_with_many_topics_is_split_into_rounds(host, tmp_path):
    cats = [{'name': f'Tēma {i + 1}', 'qs': [[100, f'J{i}', f'A{i}']]} for i in range(8)]
    path = tmp_path / 'vecs.json'
    path.write_text(json.dumps({'cats': cats}), encoding='utf-8')

    host.setup.load_questions_file(str(path))

    wait_until(lambda: [c['round'] for c in host.stored()['cats']] == [0] * 6 + [1] * 2, '8 tēmas → 6 + 2')
    expect(host.setup.round_tabs).to_have_text(['1. raunds (6)', '2. raunds (2)'])
