"""Komandu pieteikšanās, pogu pārbaude, atkārtota pievienošanās pēc pārlādes, jauna spēle."""
from playwright.sync_api import expect

from pages.phone import PhonePage
from settings import TEAMS


def test_teams_join_with_unique_names_and_wait_for_start(host, devices):
    host.setup.go_to_game()
    host.join.expect_visible()
    host.shot('s_join')
    first = PhonePage(devices.open('phone0', phone=True)).open(host.peer_id).join('Rūķi')
    second = PhonePage(devices.open('phone1', phone=True)).open(host.peer_id)

    second.submit_name('rūķi')                                   # tāds pats nosaukums (citi burti)
    expect(second.text('Šāds nosaukums jau ir')).to_be_visible()
    second.join('Brieži')

    host.join.expect_ready('Rūķi', 'Brieži')
    host.shot('s_join2')
    first.shot('p0_waiting')


def test_button_test_lights_up_every_team(party):
    party.host.setup.start_button_test()

    for phone in party.phones:
        expect(phone.text('nospiediet pogu')).to_be_visible()
        phone.press()
        expect(phone.text('Poga strādā')).to_be_visible()
    expect(party.host.text('Nospiedušas: 2/2')).to_be_visible()
    party.host.shot('s_btntest')


def test_phone_reload_rejoins_as_same_team(game):
    game.phones[0].page.reload()

    game.host.board.expect_online(2, 2)
    assert [t['name'] for t in game.host.stored()['teams']] == list(TEAMS)


def test_host_reload_offers_to_resume_and_phones_reconnect(game):
    game.host.set_state(scores=[100, 0])

    game.host.reload()
    expect(game.host.setup.resume_prompt).to_be_visible()
    game.host.shot('s_resume')
    game.host.setup.resume()

    expect(game.host.text('Komandas tiešsaistē: 2/2')).to_be_visible(timeout=40_000)
    expect(game.host.body).not_to_contain_text('[object')
    assert game.host.setup.team_names == list(TEAMS)
    game.host.shot('s_setup_teams')


def test_new_game_with_same_teams_resets_scores(game):
    game.host.set_state(scores=[100, 200], used={'0-0': True})
    game.host.reload()
    game.host.setup.resume()

    game.host.setup.new_game_same_teams()

    stored = game.host.stored()
    assert stored['scores'] == [0, 0]
    assert stored['used'] == {}
    assert not stored['drawn']
    assert [t['name'] for t in stored['teams']] == list(TEAMS)
    game.host.reload()
    expect(game.host.setup.teams_panel).to_be_visible()
    expect(game.host.setup.resume_prompt).to_have_count(0)      # nekas nav jāturpina


def test_phone_that_cannot_connect_suggests_same_wifi(host, devices):
    host.setup.go_to_game()
    phone = PhonePage(devices.open('phone0', phone=True)).open_on_blocked_network(host.peer_id)
    expect(phone.text('Savienojas…')).to_be_visible()
    expect(phone.wifi_tip).to_be_hidden()                  # uzreiz vēl ne
    expect(phone.wifi_tip).to_contain_text('tam pašam Wi-Fi', timeout=15_000)
    expect(phone.wifi_tip).to_contain_text('Pārlādē lapu. Ja nelīdz')   # K-15: vispirms pārlādēt (mobilie dati strādā caur TURN)
    phone.shot('p_wifi_tip')


def test_phone_waiting_for_closed_game_does_not_suggest_wifi(devices):
    phone = PhonePage(devices.open('phone0', phone=True)).open_without_game('lvxmas-navtadas')
    expect(phone.text('Gaida spēles datoru…')).to_be_visible(timeout=15_000)
    phone.set_timing(wifiHintMs=0)
    phone.page.wait_for_timeout(3000)                      # vairākas savienojuma pārbaudes (ik 2,5 s)
    expect(phone.wifi_tip).to_be_hidden()                  # te vaina nav tīklā – spēle nav atvērta
