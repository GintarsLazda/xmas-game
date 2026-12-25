"""Jautājuma gaita: pogas, nepareizas atbildes, sods par agru spiešanu, taimeris, secība, atcelšana, atsaukšana."""
import re

from playwright.sync_api import expect

from waits import wait_until


def test_answer_timer_counts_down_and_does_not_mark_wrong(game):
    host, rukis = game.host, game.phone('Rūķi')
    host.set_state(answerTime=2)

    host.board.open_next_unused()
    host.board.open_buzzers()
    rukis.buzz_in()

    for page_timer in (host.board.timer, rukis.page.locator('.atimer'), game.remote.page.locator('.atimer')):
        expect(page_timer).to_be_visible()
    expect(host.board.timer_up).to_contain_text('Laiks!')
    expect(rukis.page.locator('.atimer.up')).to_be_visible()
    expect(host.board.correct_button).to_have_count(1)        # vēl atbild – ✗ netiek likts automātiski
    host.shot('s_timeup')
    rukis.shot('p_timeup')


def test_wrong_answers_reopen_buttons_and_reveal_when_everyone_missed(game):
    host, rukis, briezi = game.host, game.phone('Rūķi'), game.phone('Brieži')

    game.remote.open_question(1)
    briezi.press()                                   # par agru → 1 s sods
    rukis.expect_can_press()
    briezi.press()                                   # soda laikā – neskaitās
    rukis.press()
    rukis.expect_answering()
    expect(host.board.status).to_contain_text('Atbild: 🦊 Rūķi')
    host.shot('s_answering')

    game.remote.wrong()
    briezi.buzz_in()
    game.remote.wrong()

    expect(host.board.answer).to_be_visible()        # visi kļūdījās → atbilde parādās pati
    host.shot('s_reveal')
    game.remote.to_board()
    expect(host.board.used_cells).to_have_count(1)


def test_buzz_order_shows_first_time_and_gaps(game):
    host, rukis, briezi = game.host, game.phone('Rūķi'), game.phone('Brieži')
    host.board.open_next_unused()
    host.board.open_buzzers()

    rukis.buzz_in()
    briezi.press()

    expect(host.board.order_rows.filter(has_text='2. 🐻 Brieži +')).to_be_visible()
    order = host.board.order.inner_text()
    assert re.search(r'1\. 🦊 Rūķi \d,\d\d s', order), order
    assert re.search(r'2\. 🐻 Brieži \+\d,\d\d s', order), order
    expect(briezi.message).to_contain_text('jūs: +')
    expect(game.remote.text('2. 🐻 Brieži +')).to_be_visible()
    host.shot('s_order')


def test_cancel_after_wrong_answer_refunds_points(game):
    host, rukis = game.host, game.phone('Rūķi')
    scores = host.scores

    host.board.open_next_unused()
    host.board.open_buzzers()
    rukis.buzz_in()
    game.remote.wrong()
    wait_until(lambda: host.scores != scores, 'nepareizā atbilde atņem punktus')

    game.remote.cancel()

    wait_until(lambda: host.scores == scores, 'atcelšana atdod punktus')
    expect(host.board.used_cells).to_have_count(0)    # jautājums paliek neizspēlēts


def test_undo_takes_back_a_mistaken_correct(game):
    host, rukis = game.host, game.phone('Rūķi')
    host.board.open_next_unused()
    host.board.open_buzzers()
    rukis.buzz_in()
    game.remote.correct()
    expect(host.board.to_board_button).to_be_visible()
    after_correct = host.scores

    game.remote.undo()

    expect(host.board.correct_button).to_have_count(1)        # komanda atkal atbild
    assert sum(host.scores) < sum(after_correct)
    assert host.stored()['used'] == {}
    game.remote.correct()
    wait_until(lambda: host.scores == after_correct, 'atkārtots ✓ dod tos pašus punktus')



def test_tv_reload_after_wrong_answer_refunds_points(game):
    host, rukis = game.host, game.phone('Rūķi')
    scores = host.scores

    host.board.open_next_unused()
    host.board.open_buzzers()
    rukis.buzz_in()
    game.remote.wrong()
    wait_until(lambda: host.scores != scores, 'nepareizā atbilde atņem punktus')

    host.reload()                                          # BUG-26: nejauši F5 jautājuma vidū
    expect(host.body).to_contain_text('Komandas')
    assert host.scores == scores                           # sods atdots, kā pie „Atcelt”
    assert not host.stored()['used']                       # jautājums neizspēlēts – var atvērt vēlreiz


def test_tv_reload_without_penalty_restores_stats(game):
    """BUG-29: bez soda (mīnuss izslēgts) pārlāde jautājuma vidū tāpat atjauno statistiku kā pirms jautājuma."""
    host, rukis = game.host, game.phone('Rūķi')
    host.set_state(minus=False)
    stats = host.stored().get('stats') or {}

    host.board.open_next_unused()
    host.board.open_buzzers()
    rukis.buzz_in()
    game.remote.wrong()
    wait_until(lambda: (host.stored().get('stats') or {}) != stats, 'statistikā ✗ un spiešanas laiks')

    host.reload()
    expect(host.body).to_contain_text('Komandas')
    assert (host.stored().get('stats') or {}) == stats     # kā pie „Atcelt”
    assert not host.stored()['used']
