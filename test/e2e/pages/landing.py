"""Sākumlapa (adrese bez parametriem) un Instrukcija (?help)."""
from playwright.sync_api import expect

from pages.base import BasePage


class LandingPage(BasePage):
    def open(self) -> 'LandingPage':
        self.page.goto(self.url())
        expect(self.text('noskenē QR kodu')).to_be_visible()
        return self

    def open_help(self) -> 'HelpPage':
        self.page.get_by_text('📖 Instrukcija').click()
        return HelpPage(self.page).wait()


class HelpPage(BasePage):
    def wait(self) -> 'HelpPage':
        expect(self.page.locator('h1', has_text='Instrukcija')).to_be_visible()
        return self

    @property
    def sections(self):
        return self.page.locator('.help section')
