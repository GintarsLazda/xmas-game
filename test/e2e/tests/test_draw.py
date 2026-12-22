"""Izloze: kura komanda sāk, un izlozes balva – pirmā atbilde uz pirmo jautājumu bez pogas."""
from playwright.sync_api import expect


def test_draw_counts_down_everywhere_and_picks_the_chooser(party):
    host, phones = party.host, party.phones

    host.join.start()

    expect(host.show.draw_count).to_be_visible()
    expect(phones[0].page.locator('.count')).to_be_visible()
    host.shot('s_draw_count')
    winner = host.show.wait_draw_winner()
    for phone in phones:
        expect(phone.page.locator('.drawwin')).to_be_visible()
    host.shot('s_draw_win')
    stored = host.stored()
    assert stored['drawn']
    assert stored['teams'][stored['chooser']]['name'] == winner

    host.show.close_draw()

    expect(host.show.draw).to_have_count(0)
    for phone in phones:
        expect(phone.button).to_be_visible()
    host.shot('s_board')


def test_draw_winner_answers_the_first_question_without_pressing(party):
    winner = party.phone(party.start())
    other = next(p for p in party.phones if p is not winner)

    party.host.board.open_cell(0)

    winner.expect_answering()
    expect(winner.message).to_contain_text('Izlozes balva')
    expect(winner.button).to_have_text('🎤')
    expect(other.message).to_contain_text('izlozes balva')
    winner.press()                                   # sava bloķētā poga neko nemaina
    other.press()                                    # pārējās komandas negaida pogu
    other.expect_not_answering()
    expect(party.host.board.order_rows).to_have_count(0)
    winner.shot('p_bonus')
    party.host.shot('s_bonus')

    party.remote.correct()

    assert not party.host.stored().get('firstAnswer'), 'balva iztērēta'
