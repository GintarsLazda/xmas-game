"""Rezultāti: bungas → čempions → pārējās vietas; apbalvojumi pa vienam; uzvaras dziesma."""
import pytest
from playwright.sync_api import expect

from settings import TEST_SONG


def _play_briezi_win(game) -> None:
    game.play(('Brieži', True))
    game.play(('Rūķi', False), ('Brieži', True))
    game.play(('Brieži', True))


def test_results_start_with_drumroll_then_champion_and_places(game):
    host = game.host
    game.play(('Brieži', True))

    game.remote.show_results()

    expect(host.show.drumroll).to_be_visible()
    expect(host.show.other_places).to_have_count(0)            # vietas netiek atklātas pirms čempiona
    host.shot('s_fin_drum')
    expect(host.show.champions).to_have_text(['Brieži'])
    expect(host.show.other_places).to_have_count(1)
    expect(game.phone('Rūķi').text('2. vieta')).to_be_visible()
    expect(game.phone('Brieži').text('Jūs esat čempioni')).to_be_visible()
    host.shot('s_fin_champ')

    host.show.close_finale()
    expect(host.show.finale).to_have_count(0)


def test_awards_appear_one_by_one_with_explanations(game):
    host = game.host
    _play_briezi_win(game)
    host.set_timing(awardsDelayMs=500, awardStepMs=1500)

    game.remote.show_results()

    expect(host.show.awards).to_have_count(1)                  # pirmais – viens pats
    host.shot('s_award1')
    expect(game.remote.page.get_by_text('Apbalvojumi')).to_be_visible()
    game.remote.page.wait_for_function(
        "() => { const m = document.body.innerText.match(/Apbalvojumi (\\d+)\\/(\\d+)/); return m && m[1] === m[2]; }",
        timeout=20_000)
    count = host.show.awards.count()
    assert count >= 2
    expect(host.show.award_descriptions).to_have_count(count)   # katram – viena teikuma paskaidrojums
    expect(game.phone('Brieži').page.locator('.myawards')).to_be_visible()
    host.shot('s_awards')
    game.phone('Brieži').shot('p_awards')
    game.remote.shot('r_awards')


@pytest.mark.skipif(not TEST_SONG, reason='TEST_SONG nav norādīts')
def test_victory_song_plays_for_the_champion(host, join_party):
    host.setup.set_song(TEST_SONG, '0:02')
    game = join_party(host)
    game.start()
    game.skip_draw_prize()
    game.play(('Brieži', True))

    game.remote.show_results()

    expect(host.show.champions).to_have_text(['Brieži'])
    expect(game.remote.text('⏸ Mūzika')).to_be_visible()
