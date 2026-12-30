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
    expect(host.show.champions).to_have_text(['🐻 Brieži'])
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
    expect(game.remote.all_awards_shown).to_be_visible(timeout=20_000)
    count = host.show.awards.count()
    assert count >= 2
    expect(host.show.award_descriptions).to_have_count(count)   # katram – viena teikuma paskaidrojums
    expect(game.phone('Brieži').page.locator('.myawards')).to_be_visible()
    host.shot('s_awards')
    game.phone('Brieži').shot('p_awards')
    game.remote.shot('r_awards')


@pytest.mark.parametrize('size, theme', [((1280, 720), 'neon'), ((1920, 1080), 'neon'), ((1920, 1080), 'xmas')])
def test_long_team_names_stay_inside_award_cards(game, size, theme):
    host = game.host
    host.page.set_viewport_size({'width': size[0], 'height': size[1]})
    _play_briezi_win(game)
    host.rename_teams('ApenesZemJostasVietasXYZ', 'MMMMMMMMMMMMMMMMMMMMMMMM')   # garākie iespējamie (24 zīmes), bez atstarpēm
    host.use_theme(theme)
    game.remote.page.set_viewport_size({'width': 320, 'height': 568})               # BUG-34: pults šaurākajā telefonā
    expect(game.remote.text('MMMMMMMMMMMMMMMMMMMMMMMM').first).to_be_visible()
    assert game.remote.sticking_out(320) == []                                     # punkti augšā
    host.set_timing(awardsDelayMs=300, awardStepMs=300)

    game.remote.show_results()

    expect(host.show.champions).to_have_count(1)
    assert host.show.names_sticking_out() == []                # čempions un pārējās vietas
    expect(game.remote.all_awards_shown).to_be_visible(timeout=20_000)
    host.page.wait_for_timeout(800)                            # pēdējās kartītes animācija
    host.shot(f's_awards_long_{size[0]}_{theme}')
    assert host.show.names_sticking_out() == []
    game.remote.shot(f'r_awards_long_320_{theme}')
    game.remote.page.evaluate('scrollTo(0, 0)')
    assert game.remote.sticking_out(320) == []                                     # „Čempioni”, vietas, apbalvojumi


@pytest.mark.skipif(not TEST_SONG, reason='TEST_SONG nav norādīts')
def test_victory_song_plays_for_the_champion(host, join_party):
    host.setup.set_song(TEST_SONG, '0:02')
    game = join_party(host)
    game.start()
    game.skip_draw_prize()
    game.play(('Brieži', True))

    game.remote.show_results()

    expect(host.show.champions).to_have_text(['🐻 Brieži'])
    expect(game.remote.text('⏸ Mūzika')).to_be_visible()
