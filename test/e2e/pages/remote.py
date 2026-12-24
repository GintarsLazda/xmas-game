"""Vadītāja pults telefonā (?join=<peerId>&k=<key>): redz atbildes un vada spēli."""
import re

from playwright.sync_api import expect

from pages.base import BasePage
from settings import CONNECT_MS


class RemotePage(BasePage):
    def open(self, peer_id: str, key: str) -> 'RemotePage':
        self.page.on('dialog', lambda d: d.accept())      # „Beigt spēli un rādīt rezultātus?”
        self.page.goto(self.url(f'join={peer_id}&k={key}'))
        expect(self.grid_buttons.first).to_be_visible(timeout=CONNECT_MS)
        return self

    @property
    def error(self):
        return self.page.locator('.rm .err')

    @property
    def grid_buttons(self):
        return self.page.locator('.rgrid button')

    @property
    def all_awards_shown(self):
        """„Apbalvojumi n/n” – visi apbalvojumi parādīti."""
        return self.page.get_by_text(re.compile(r'Apbalvojumi (\d+)/\1(?!\d)'))

    def topic_title_fit(self) -> list:
        """Tēmu virsraksti režģī: {text, px, hyphens, broken} (kā HostPage.board.topic_title_fit)."""
        return self.page.locator('.rgrid .h span').evaluate_all("""els => els.map(s => ({text: s.textContent.replaceAll('\\u00AD', ''),
            hyphens: s.textContent.includes('\\u00AD'), px: parseFloat(getComputedStyle(s).fontSize),
            broken: s.classList.contains('squeeze') || s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1}))""")

    @property
    def double_buttons(self):
        return self.page.locator('.rgrid button.dbl')

    def open_question(self, index: int) -> None:
        self.grid_buttons.nth(index).click()

    @property
    def unused_buttons(self):
        return self.page.locator('.rgrid button:not([disabled])')

    def open_next_unused(self) -> None:
        self.unused_buttons.first.click()

    def _click(self, label: str) -> None:
        self.page.get_by_text(label).click()

    def correct(self):         self._click('✓ Pareizi')
    def wrong(self):           self._click('✗ Nepareizi')
    def undo(self):            self._click('↶ Atsaukt')
    def cancel(self):          self._click('Atcelt jautājumu')
    def to_board(self):        self._click('Uz tabulu →')
    def next(self):            self._click('Tālāk →')
    def start_question(self):  self._click('Sākt jautājumu →')
    def start_round(self):     self._click('Sākt raundu →')
    def next_round(self):      self._click('⏭ Nākamais raunds')
    def show_results(self):    self._click('🏆 Rādīt rezultātus')
    def replay_tune(self):     self._click('🔁 Melodija vēlreiz')
    def reveal(self):          self._click('Rādīt atbildi')
