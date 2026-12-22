"""Slepenais dubultais jautājums: redz tikai vadītāja pults, uz TV – 💣 ekrāns, punkti ×2."""
from playwright.sync_api import expect

from waits import wait_until


def test_secret_double_question_doubles_points(host, join_party):
    host.setup.enable_doubles()
    host.setup.set_doubles_count(1)
    game = join_party(host)
    game.start()
    game.skip_draw_prize()
    assert len(host.stored()['doubles']) == 1, 'izlozē izvēlēts 1 dubultais'

    cats = host.stored()['cats']
    last = f'{len(cats) - 1}-{len(cats[-1]["qs"]) - 1}'
    host.set_state(doubles=[last])                   # zināma vieta: pēdējais jautājums
    value = cats[-1]['qs'][-1][0]

    expect(game.remote.double_buttons).to_have_count(1)
    expect(host.board.grid).not_to_contain_text('💣')            # TV neizdod, kur tas ir
    before = host.scores

    game.remote.double_buttons.click()

    expect(host.board.double_splash).to_contain_text('DUBULTAIS JAUTĀJUMS')
    host.shot('s_double_splash')
    for phone in game.phones:
        expect(phone.body).not_to_contain_text('DUBULTAIS')     # telefoniem nekā īpaša
    briezi = game.phone('Brieži')
    briezi.buzz_in()
    expect(host.board.meta).to_contain_text('×2')
    game.remote.correct()
    wait_until(lambda: host.scores[1] - before[1] == 2 * value, f'+{2 * value} punkti')

    game.remote.to_board()
    expect(host.page.locator('.cell.used.dbl')).to_contain_text('💣')
