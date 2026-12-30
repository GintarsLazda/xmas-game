"""Sākumlapa un instrukcija: telefons bez QR koda neredz jautājumus."""
import re

from playwright.sync_api import expect

from pages.landing import LandingPage
from pages.phone import PhonePage
from pages.remote import RemotePage
from settings import CONNECT_MS

ANSWER_FROM_SAMPLES = 'Bluķi'   # piemēra jautājumu atbilde – nekur publiski nedrīkst parādīties


def test_page_has_its_own_icon(devices):
    """Pārlūka cilnē un telefona sākuma ekrānā – spēles ikoniņa (nevis pelēkā pasaules ikona)."""
    page = LandingPage(devices.open('tv')).open()

    icons = page.icons()

    assert {i['rel'] for i in icons} == {'icon', 'apple-touch-icon'}, icons
    assert all(i['ok'] and i['type'].startswith('image/') for i in icons), icons


def test_plain_address_shows_only_landing_page(devices):
    landing = LandingPage(devices.open('phone', phone=True)).open()

    expect(landing.body).not_to_contain_text(ANSWER_FROM_SAMPLES)
    expect(landing.body).not_to_contain_text('Iestatījumi')
    expect(landing.body).not_to_contain_text('Noskenē QR kodu')     # telefonā to dara „Sākt spēli” → „Esmu dalībnieks”
    landing.shot('p_landing')


def test_host_button_opens_the_game_on_a_new_computer(devices):
    page = devices.open('tv')
    landing = LandingPage(page).open()
    landing.shot('tv_landing')

    landing.host_button.click()

    expect(page).to_have_url(re.compile(r'\?host'))
    expect(landing.text('Gaida komandas')).to_be_visible(timeout=15_000)
    landing.shot('tv_landing_to_host')


def test_phone_start_asks_player_or_host_with_remote(devices):
    """Telefonā tikai 2 izvēles: dalībnieks vai vadītājs ar pulti (spēle ir datorā). Vadīt bez datora sākumlapa nepiedāvā."""
    page = devices.open('phone', phone=True, viewport={'width': 320, 'height': 568})
    landing = LandingPage(page).open()

    landing.start()

    expect(landing.player_choice).to_be_visible()
    expect(landing.remote_choice).to_be_in_viewport(ratio=1)
    expect(page.locator('.choice button')).to_have_count(2)
    landing.shot('p_choose')


def test_phone_that_hosted_once_still_gets_landing_page(devices):
    """Telefons, kurā reiz atvērts ?host, pēc atkārtotas atvēršanas atkal redz sākumlapu, nevis vadītāja lapu."""
    page = devices.open('phone', phone=True)
    landing = LandingPage(page)
    page.goto(landing.url('host'))
    expect(landing.text('Gaida komandas')).to_be_visible(timeout=15_000)

    landing.open()

    expect(landing.host_button).to_be_visible()
    expect(landing.body).not_to_contain_text(ANSWER_FROM_SAMPLES)


def test_computer_that_hosted_opens_the_game_straight_away(devices):
    page = devices.open('tv')
    landing = LandingPage(page).open()
    landing.start()
    expect(landing.text('Gaida komandas')).to_be_visible(timeout=15_000)

    page.goto(landing.url())

    expect(landing.text('Gaida komandas')).to_be_visible(timeout=15_000)


def test_player_scans_qr_with_camera_and_joins(host, devices):
    host.setup.go_to_game()
    host.join.expect_visible()
    landing = LandingPage(devices.open('phone', phone=True))
    landing.fake_camera(PhonePage.url(f'join={host.peer_id}')).open()

    landing.choose_player()

    phone = PhonePage(landing.page)
    expect(phone.name_input).to_be_visible(timeout=CONNECT_MS)
    phone.join('Rūķi')
    host.join.expect_ready('Rūķi')


def test_host_scans_remote_qr_in_the_page_and_gets_the_remote(game, devices):
    """Spēle uz datora, vadītājs telefonā: „Esmu vadītājs, spēle ir datorā” → kamera lapā → pults (bez kameras lietotnes)."""
    host = game.host
    landing = LandingPage(devices.open('remote', phone=True))
    landing.fake_camera(PhonePage.url(f'join={host.peer_id}&k={host.remote_key}')).open()

    landing.choose_remote()

    remote = RemotePage(landing.page)
    expect(remote.grid_buttons.first).to_be_visible(timeout=CONNECT_MS)
    landing.shot('p_remote_scanned')


def test_remote_scan_explains_where_the_remote_code_is_and_ignores_team_code(host, devices):
    """Pults skenēšanā komandu QR neatver (citādi vadītājs kļūtu par komandu), bet pasaka, kur atrast pults kodu."""
    landing = LandingPage(devices.open('phone', phone=True, viewport={'width': 320, 'height': 568}))
    landing.fake_camera(PhonePage.url(f'join={host.peer_id}')).open()

    landing.choose_remote()

    expect(landing.scan_hint).to_contain_text('Vadītāja pults')
    expect(landing.scan_status).to_contain_text('komandu QR kods')
    expect(landing.camera).to_be_visible()
    assert 'join=' not in landing.page.url
    landing.shot('p_remote_team_code')


def test_qr_from_same_site_with_or_without_index_html_is_accepted(devices):
    """BUG-15: „/” un „/index.html” ir tā pati spēle; cita lapa vai cits domēns – nē."""
    landing = LandingPage(devices.open('phone', phone=True)).open()

    assert landing.join_link('/?join=lvxmas-12345678')
    assert landing.join_link('/index.html?join=lvxmas-12345678')
    assert not landing.join_link('/other.html?join=lvxmas-12345678')
    assert not landing.join_link('https://example.com/index.html?join=lvxmas-12345678')


def test_foreign_qr_code_is_not_opened(devices):
    landing = LandingPage(devices.open('phone', phone=True))
    landing.fake_camera('https://example.com/?join=lvxmas-12345678').open()

    landing.choose_player()

    expect(landing.scan_status).to_contain_text('nav no spēles')
    expect(landing.camera).to_be_visible()
    landing.shot('p_scan_foreign')


def test_camera_denied_shows_help(devices):
    landing = LandingPage(devices.open('phone', phone=True)).deny_camera().open()

    landing.choose_player()

    expect(landing.scan_status).to_contain_text('Nav atļaujas izmantot kameru')
    landing.shot('p_scan_denied')


def test_help_page_has_all_sections_and_no_answers(devices):
    help_page = LandingPage(devices.open('phone', phone=True)).open().open_help()

    expect(help_page.sections).to_have_count(13)   # + „Raundi”
    expect(help_page.body).not_to_contain_text(ANSWER_FROM_SAMPLES)
    help_page.shot('p_help')
