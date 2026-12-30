"""Sākumlapa (adrese bez parametriem) un Instrukcija (?help)."""
import json

from playwright.sync_api import expect

from pages.base import BasePage


class LandingPage(BasePage):
    def open(self) -> 'LandingPage':
        self.page.goto(self.url())
        expect(self.host_button).to_be_visible()
        return self

    @property
    def host_button(self):
        return self.page.get_by_role('button', name='Sākt spēli')

    # telefonā: „Sākt spēli” → izvēle → kamera
    def start(self) -> None:
        self.host_button.click()

    @property
    def player_choice(self):
        return self.page.get_by_role('button', name='Esmu dalībnieks')

    @property
    def remote_choice(self):
        return self.page.get_by_role('button', name='Esmu vadītājs, spēle ir datorā')

    def choose_remote(self) -> None:
        self.start()
        self.remote_choice.click()

    @property
    def scan_hint(self):
        return self.page.locator('.scanhint')

    def choose_player(self) -> None:
        self.start()
        self.player_choice.click()

    @property
    def camera(self):
        return self.page.locator('.scanvideo')

    @property
    def scan_status(self):
        return self.page.locator('.scanstatus')

    def fake_camera(self, qr_text: str) -> 'LandingPage':
        """Kamera bez īstas ierīces: getUserMedia atdod attēlu ar QR kodu (zīmēts ar lapas qrcode bibliotēku).
        Jāizsauc pirms open()."""
        self.page.context.grant_permissions(['camera'])
        self.page.add_init_script(_FAKE_CAMERA % json.dumps(qr_text))
        return self

    def join_link(self, qr_text: str):
        """Ko skeneris darītu ar šo QR tekstu: spēles saite vai None (cits kods)."""
        return self.page.evaluate("t => import('./js/scan.js').then(m => m.joinLink(t))", qr_text)

    def deny_camera(self) -> 'LandingPage':
        self.page.add_init_script(_NO_CAMERA)
        return self

    def open_help(self) -> 'HelpPage':
        self.page.get_by_text('📖 Instrukcija').click()
        return HelpPage(self.page).wait()


_FAKE_CAMERA = '''(() => {
  const TEXT = %s, SIZE = 480;
  navigator.mediaDevices.getUserMedia = async () => {
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const x = c.getContext('2d');
    const q = window.qrcode(0, 'M'); q.addData(TEXT); q.make();
    const n = q.getModuleCount(), cell = Math.floor(SIZE / (n + 8)), off = Math.floor((SIZE - n * cell) / 2);
    const paint = () => {
      x.fillStyle = '#fff'; x.fillRect(0, 0, SIZE, SIZE); x.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(off + k * cell, off + r * cell, cell, cell);
    };
    paint(); setInterval(paint, 100);
    return c.captureStream(10);
  };
})();'''

_NO_CAMERA = '''navigator.mediaDevices.getUserMedia = async () => {
  throw new DOMException('Permission denied', 'NotAllowedError');
};'''


class HelpPage(BasePage):
    def wait(self) -> 'HelpPage':
        expect(self.page.locator('h1', has_text='Instrukcija')).to_be_visible()
        return self

    @property
    def sections(self):
        return self.page.locator('.help section')
