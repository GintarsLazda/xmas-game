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
    expect(host.show.round_break).to_contain_text('Sāk: 🐻 Brieži')   # vismazāk punktu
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


def three_rounds(host):
    """Pa vienai tēmai katrā raundā; spēlē 2. raundu (Latvija)."""
    host.set_state(cats=[
        {'name': 'Tradīcijas', 'round': 0, 'qs': [[100, 'Jautājums 1', 'A1']]},
        {'name': 'Latvija', 'round': 1, 'qs': [[100, 'Jautājums 2', 'A2']]},
        {'name': 'Filmas', 'round': 2, 'qs': [[100, 'Jautājums 3', 'A3']]},
    ], used={'0-0': True}, round=1, doubles=[])


def test_deleting_earlier_round_topic_keeps_current_round(game):
    """BUG-10: dzēšot 1. raunda tēmu, spēle paliek pie Latvijas (tagad tā ir 1. raunds), nevis pārlec uz Filmām."""
    host = game.host
    three_rounds(host)
    expect(host.board.grid).to_contain_text('Latvija')

    host.open_settings()
    host.setup.category(0).delete()                        # 1. raunda cilne – Tradīcijas
    host.setup.go_to_game()

    expect(host.board.grid).to_contain_text('Latvija')
    expect(host.board.grid).not_to_contain_text('Filmas')
    wait_until(lambda: host.stored()['round'] == 0, 'raunds pārnumurēts, bet tas pats')


def test_moving_earlier_round_topic_away_keeps_current_round(game):
    """BUG-10: pārceļot vienīgo 1. raunda tēmu uz 3. raundu, spēle paliek pie Latvijas, un tabulā nav pārceltās tēmas."""
    host = game.host
    three_rounds(host)

    host.open_settings()
    host.setup.category(0).move_to_round(3)                # Tradīcijas → pie Filmām
    host.setup.go_to_game()

    expect(host.board.grid).to_contain_text('Latvija')
    expect(host.board.grid).not_to_contain_text('Tradīcijas')
    expect(host.board.round_tag).to_have_text('1. raunds')
    wait_until(lambda: [c['round'] for c in host.stored()['cats']] == [1, 0, 1] and host.stored()['round'] == 0,
               'tukšais 1. raunds izlaists: Latvija – 1. raunds, Tradīcijas un Filmas – 2.')


def test_draw_prize_does_not_carry_into_next_round(game):
    """BUG-11: izlozes balva ir tikai 1. raundā – nākamo raundu sāk un pirmā atbild viena komanda."""
    host = game.host
    two_rounds(host)
    host.set_state(firstAnswer=host.stored()['teams'][0]['id'])    # Rūķiem vēl neizmantota izlozes balva

    host.board.next_round()
    host.press('Enter')

    wait_until(lambda: host.stored()['firstAnswer'] is None, 'izlozes balva beigusies')
    host.board.open_cell(0)
    expect(host.board.correct_button).to_have_count(0)     # neviens neatbild, kamēr nav nospiests


def test_controls_visible_right_after_tv_reload(host):
    """BUG-12: pēc TV pārlādes vadības pogas redzamas uzreiz (nevis pēc 5 s)."""
    host.set_state(teams=[{'id': 'a', 'name': 'Rūķi', 'color': '#e33'}, {'id': 'b', 'name': 'Brieži', 'color': '#3e3'}],
                   scores=[0, 0], drawn=True)              # komandas bezsaistē – TV vienmēr parāda QR logu
    two_rounds(host, used={'0-0': True})
    host.reload()
    host.setup.resume()
    host.setup.go_to_game()
    host.join.back()                                       # Esc – uz tabulu

    expect(host.board.next_round_button).to_be_visible(timeout=2_000)


def test_later_round_values_are_calculated_when_multiplied(host):
    host.setup.add_round()                                  # atver 2. raundu: jauna tēma 100–500
    values = host.setup.category(0).value_inputs
    expect(values).to_have_count(5)
    for i, v in enumerate([200, 400, 600, 800, 1000]):     # kā uz TV (×2), nav labojami
        expect(values.nth(i)).to_have_value(str(v))
        expect(values.nth(i)).to_be_disabled()
    expect(host.text('Vērtības aprēķinātas automātiski (×2)')).to_be_visible()
    assert [q[0] for q in host.stored()['cats'][-1]['qs']] == [100, 200, 300, 400, 500]   # dati nemainās

    host.setup.toggle_round_mult()                          # bez ×2 / ×3 – savas vērtības
    for i, v in enumerate([100, 200, 300, 400, 500]):
        expect(values.nth(i)).to_have_value(str(v))
        expect(values.nth(i)).to_be_enabled()

    host.setup.round_tabs.first.click()                     # 1. raundā vienmēr labojami
    host.setup.toggle_round_mult()
    expect(host.setup.category(0).value_inputs.first).to_be_enabled()
