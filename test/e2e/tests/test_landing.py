"""Sākumlapa un instrukcija: telefons bez QR koda neredz jautājumus."""
from playwright.sync_api import expect

from pages.landing import LandingPage

ANSWER_FROM_SAMPLES = 'Bluķi'   # piemēra jautājumu atbilde – nekur publiski nedrīkst parādīties


def test_plain_address_shows_only_landing_page(devices):
    landing = LandingPage(devices.open('phone', phone=True)).open()

    expect(landing.body).not_to_contain_text(ANSWER_FROM_SAMPLES)
    expect(landing.body).not_to_contain_text('Iestatījumi')
    landing.shot('p_landing')


def test_help_page_has_all_sections_and_no_answers(devices):
    help_page = LandingPage(devices.open('phone', phone=True)).open().open_help()

    expect(help_page.sections).to_have_count(13)   # + „Raundi”
    expect(help_page.body).not_to_contain_text(ANSWER_FROM_SAMPLES)
    help_page.shot('p_help')
