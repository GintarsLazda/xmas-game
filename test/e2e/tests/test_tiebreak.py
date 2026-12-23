"""Neizšķirts 1. vietā: izšķirošie jautājumi tikai neizšķirtajām komandām, punkti nemainās."""
from playwright.sync_api import expect


def test_tiebreak_decides_the_champion(game):
    host, rukis, briezi = game.host, game.phone('Rūķi'), game.phone('Brieži')
    host.set_state(scores=[500, 500])

    game.remote.show_results()
    host.show.expect_tiebreak_intro()
    expect(rukis.text('Izšķirošais jautājums 1/3')).to_be_visible()
    host.shot('s_tie_intro')

    # 1. jautājums: abi kļūdās → nākamais
    host.show.start_tiebreak()
    host.show.expect_tiebreak_question(1)
    briezi.buzz_in()
    game.remote.wrong()
    rukis.buzz_in()
    game.remote.wrong()
    expect(game.remote.text('Tālāk →')).to_be_visible()
    assert host.scores == [500, 500], 'izšķirošais jautājums punktus nemaina'

    # 2. jautājums: Rūķi pareizi → čempioni
    game.remote.next()
    host.show.expect_tiebreak_question(2)
    game.remote.start_question()
    rukis.buzz_in()
    game.remote.correct()
    expect(host.text('🏆 🦊 Rūķi uzvar!')).to_be_visible()
    host.shot('s_tie_win')

    game.remote.next()
    expect(host.show.champions).to_have_text(['🦊 Rūķi'])
    expect(briezi.text('2. vieta')).to_be_visible()
    host.shot('s_tie_champ')
