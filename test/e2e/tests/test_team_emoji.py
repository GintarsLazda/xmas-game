"""Komandas emocijzīme: izvēlas telefonā, redz uz TV; divām komandām vienādas nav; TV pieņem tikai savējās."""
import pytest
from playwright.sync_api import expect

from pages.fake_phone import FakePhone
from pages.phone import PhonePage
from waits import wait_until

EMOJI = ['🦊','🐻','🐼','🐸','🦁','🐯','🐨','🐵','🦄','🐙','🐧','🦉','🐝','🐢','🦖','🐳','🍕','🚀','⭐','🔥','🎸','👑','🍀','🎩']


def emojis(host) -> dict:
    return {tm['name']: tm.get('emoji') for tm in host.stored()['teams']}


def test_team_picks_emoji_and_tv_shows_it(host, devices):
    host.setup.go_to_game()
    first = PhonePage(devices.open('phone0', phone=True)).open(host.peer_id)
    expect(first.emoji_buttons).to_have_count(len(EMOJI))
    expect(first.chosen_emoji).to_have_count(1)                  # viena jau izvēlēta (nejauši)
    first.join('Rūķi', '🐼')

    second = PhonePage(devices.open('phone1', phone=True)).open(host.peer_id)
    expect(second.emoji_button('🐼')).to_be_disabled()            # jau aizņemta
    expect(second.chosen_emoji).not_to_have_text('🐼')
    second.shot('p1_emoji_form')
    second.join('Brieži', '🦊')

    host.join.expect_ready('🐼 Rūķi', '🦊 Brieži')
    expect(first.team_title).to_have_text('🐼 Rūķi')              # telefonā arī
    assert emojis(host) == {'Rūķi': '🐼', 'Brieži': '🦊'}
    host.shot('s_join_emoji')


def test_team_changes_emoji_later(party):
    phone = party.phones[0]
    phone.start_change()
    expect(phone.chosen_emoji).to_have_count(1)
    phone.choose_emoji('🚀')
    phone.page.get_by_text('Gatavi!').click()

    expect(phone.team_title).to_have_text('🚀 Rūķi')
    wait_until(lambda: emojis(party.host)['Rūķi'] == '🚀', 'emocijzīme nomainīta')


def test_emoji_shown_on_board_and_in_answer(game):
    host = game.host
    rk = emojis(host)['Rūķi']
    expect(host.board.team_names.first).to_have_text(f'{rk} Rūķi')
    host.shot('s_board_emoji')


def test_tv_refuses_taken_or_unknown_emoji(game, devices):
    fake = FakePhone(devices.open('fake', phone=True)).open(game.host.peer_id)
    taken = emojis(game.host)['Rūķi']

    fake.send({'t': 'join', 'id': 'fakefake01', 'name': 'Viltus', 'emoji': taken})
    wait_until(lambda: fake.received('err'), 'kļūda par aizņemtu emocijzīmi')
    assert 'Viltus' not in emojis(game.host)

    fake.send({'t': 'join', 'id': 'fakefake01', 'name': 'Viltus', 'emoji': '<b>x</b>'})
    wait_until(lambda: 'Viltus' in emojis(game.host), 'pievienojās')
    got = emojis(game.host)
    assert got['Viltus'] in EMOJI and len(set(got.values())) == len(got)   # nederīgā vietā – brīva no saraksta


def test_teams_from_older_version_get_an_emoji(host):
    host.set_state(teams=[{'id': 'aaaaaaaa01', 'name': 'Vecie', 'color': '#e53935'},
                          {'id': 'aaaaaaaa02', 'name': 'Jaunie', 'color': '#1e88e5'}], scores=[0, 0])
    host.reload()

    got = emojis(host)
    assert set(got) == {'Vecie', 'Jaunie'} and all(e in EMOJI for e in got.values()) and len(set(got.values())) == 2
