"""Katrai komandai sava pogas skaņa (piešķir automātiski): skan no TV, kad komanda nospiež pogu."""
from waits import wait_until

SOUNDS = ['bell', 'horn', 'laser', 'duck', 'drum', 'xylo', 'siren', 'boing']


def sounds(host) -> dict:
    return {tm['name']: tm.get('sound') for tm in host.stored()['teams']}


def test_each_team_gets_its_own_sound(party):
    got = sounds(party.host)

    assert all(s in SOUNDS for s in got.values()), got
    assert len(set(got.values())) == len(got), got


def test_buzz_plays_the_pressing_teams_sound(game):
    host, briezi = game.host, game.phone('Brieži')
    expected = sounds(host)['Brieži']
    assert expected in SOUNDS and expected != sounds(host)['Rūķi']
    host.board.open_next_unused()
    host.board.open_buzzers()

    briezi.buzz_in()

    wait_until(lambda: host.last_team_sound() == expected, f'Briežu skaņa ({expected})')


def test_every_team_sound_plays(host):
    assert host.play_every_team_sound() == SOUNDS                # neviena nemet kļūdu (JS kļūda → tests krīt)


def test_teams_from_older_version_get_a_sound(host):
    host.set_state(teams=[{'id': 'aaaaaaaa01', 'name': 'Vecie', 'color': '#e53935', 'emoji': '🦊'},
                          {'id': 'aaaaaaaa02', 'name': 'Jaunie', 'color': '#1e88e5', 'emoji': '🐻'}], scores=[0, 0])
    host.reload()

    got = sounds(host)
    assert all(s in SOUNDS for s in got.values()) and len(set(got.values())) == 2, got
