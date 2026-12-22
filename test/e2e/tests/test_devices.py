"""Izskats un valodas starp ierīcēm: izskatu nosaka TV, valodu – katra ierīce pati."""
import datetime

from playwright.sync_api import expect


def test_theme_from_tv_reaches_phones_and_remote(party):
    theme = 'xmas' if datetime.date.today() <= datetime.date(2027, 1, 7) else 'studio'
    party.host.join.back()                           # QR logs → iestatījumi (pirms izlozes)

    party.host.setup.pick_theme(theme)

    party.host.expect_theme(theme)
    for device in (*party.phones, party.remote):
        device.expect_theme(theme)


def test_each_device_keeps_its_own_language(party):
    host, phone = party.host, party.phones[1]
    host.join.back()

    phone.switch_language('EN')
    expect(phone.text('Change name')).to_be_visible()
    expect(host.text('Noteikumi')).to_be_visible()             # TV paliek latviski

    host.switch_language('RU')
    expect(host.text('Правила')).to_be_visible()
    expect(phone.text('Change name')).to_be_visible()          # telefons paliek angliski
    host.shot('s_lang_ru')
    phone.shot('p1_lang_en')
