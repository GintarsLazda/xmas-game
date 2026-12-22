"""Drošība: viltots telefons nevar sabojāt spēli (nederīgas ziņas, cita komanda, vadība bez pults koda, ziņu plūdi);
pults kods mainās jaunai spēlei un ar pogu iestatījumos. (Drošības pārskats 22.12.2026: SEC-01, SEC-02.)"""
import pytest
from playwright.sync_api import expect

from pages.fake_phone import FakePhone
from waits import wait_until

JOINS_PER_10S = 5           # RATE.joinsPer10s (js/config.js)


@pytest.fixture
def fake(game, devices) -> FakePhone:
    return FakePhone(devices.open('fake', phone=True)).open(game.host.peer_id)


def snapshot(host):
    s = host.stored()
    return [t['name'] for t in s['teams']], s['scores'], s['used']


def tv_still_works(game):
    """Pēc uzbrukuma TV joprojām klausa īsto pulti."""
    game.remote.open_question(0)
    expect(game.host.board.status).to_be_visible()


def test_invalid_messages_change_nothing(game, fake):
    before = snapshot(game.host)

    fake.send('teksts', 123, [], {}, {'t': 5}, {'t': 'nezināms'},
              {'t': 'join'}, {'t': 'join', 'id': '../../x', 'name': 'A'}, {'t': 'join', 'id': {'x': 1}, 'name': ['A']},
              {'t': 'buzz'}, {'t': 'remote'}, {'t': 'remote', 'k': {'$ne': ''}},
              {'t': 'ctl', 'a': 'final'}, {'t': 'ctl', 'a': 'open', 'c': 0, 'r': 0})

    game.host.page.wait_for_timeout(500)
    assert snapshot(game.host) == before
    expect(game.host.board.grid).to_be_visible()      # neviens jautājums nav atvērts
    tv_still_works(game)


def test_null_message_does_not_break_the_tv(game, fake, devices):
    """`null` nokrīt PeerJS bibliotēkā (js/vendor – nelabojam): tiek pārtraukta tikai šīs ziņas apstrāde, spēle strādā tālāk."""
    before = snapshot(game.host)

    fake.send(None)

    game.host.page.wait_for_timeout(1000)            # Playwright saņem lapas kļūdas tikai savu darbību laikā, ne time.sleep
    assert devices.errors, 'PeerJS kļūda uz TV'
    assert all('__peerData' in e for e in devices.errors), devices.errors
    devices.errors.clear()
    assert snapshot(game.host) == before
    tv_still_works(game)


def test_phone_cannot_take_another_teams_name(game, fake):
    fake.send({'t': 'join', 'id': 'viltotais1234', 'name': 'rūķi'})

    wait_until(lambda: fake.received('err'), 'kļūdas ziņa viltotajam telefonam')
    assert fake.received('err')[0]['msg'] == 'Šāds nosaukums jau ir – izvēlieties citu'
    assert snapshot(game.host)[0] == ['Rūķi', 'Brieži']


def test_control_without_remote_key_is_ignored(game, fake):
    fake.send({'t': 'remote', 'k': 'nepareizs'}, {'t': 'ctl', 'a': 'open', 'c': 0, 'r': 0})

    wait_until(lambda: fake.received('err'), 'atteikums pultij ar nepareizu kodu')
    assert not fake.received('host')                  # pults stāvokli (ar atbildēm) nesaņem
    game.host.page.wait_for_timeout(500)
    expect(game.host.board.grid).to_be_visible()


def test_message_flood_is_limited(game, fake):
    fake.flood({'t': 'join', 'id': 'spams{i}aaaaaa', 'name': 'Spams {i}'}, 300)
    fake.flood({'t': 'buzz'}, 2000)

    game.host.page.wait_for_timeout(1500)
    teams = snapshot(game.host)[0]
    assert len(teams) <= 2 + JOINS_PER_10S, teams
    tv_still_works(game)


def test_changing_remote_key_disconnects_old_remote(game):
    host, old_key = game.host, game.host.remote_key
    host.open_settings()

    host.setup.change_remote_key()

    wait_until(lambda: host.remote_key != old_key, 'jauns pults kods')
    expect(game.remote.error).to_contain_text('Pults kods ir mainīts')


def test_new_game_gets_new_remote_key(game):
    host, old_key = game.host, game.host.remote_key
    game.play(('Rūķi', True))
    host.reload()

    host.setup.new_game_same_teams()

    wait_until(lambda: host.remote_key != old_key, 'jauns pults kods jaunai spēlei')
    expect(game.remote.error).to_contain_text('Pults kods ir mainīts')
