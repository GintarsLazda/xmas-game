"""Kopīgais visām lapām: adrese, ekrānšāviņš, izskats, valodas pārslēgs."""
from playwright.sync_api import Page, expect

from settings import BASE_URL, PEER_PARAM, SCREENS


class BasePage:
    def __init__(self, page: Page):
        self.page = page

    @staticmethod
    def url(query: str = '') -> str:
        return f'{BASE_URL}?{query}&{PEER_PARAM}' if query else f'{BASE_URL}?{PEER_PARAM}'

    def text(self, value: str):
        """Elements, kas satur tekstu (daļēja sakritība)."""
        return self.page.get_by_text(value)

    @property
    def body(self):
        return self.page.locator('body')

    def shot(self, name: str) -> None:
        SCREENS.mkdir(parents=True, exist_ok=True)
        self.page.screenshot(path=str(SCREENS / f'{name}.png'))

    # izskats un valoda ir katrai ierīcei
    def expect_theme(self, theme: str) -> None:
        expect(self.page.locator('html')).to_have_attribute('data-theme', theme)

    def switch_language(self, code: str) -> None:
        self.page.locator('.langsw').get_by_text(code, exact=True).click()
