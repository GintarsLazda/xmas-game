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

    def set_language(self, code: str) -> None:
        """Valoda bez pārslēga (arī ekrānos, kur tā nav): lv / en / ru; ekrāns pārzīmējas."""
        self.page.evaluate("c => import('./js/lib/i18n.js').then(m => m.setLang(c))", code)

    def icons(self) -> list:
        """Lapas ikoniņas (<link rel=icon / apple-touch-icon>): {rel, sizes, ok, type} – vai fails ielādējas un ir attēls."""
        return self.page.evaluate("""() => Promise.all([...document.querySelectorAll('link[rel=icon], link[rel=apple-touch-icon]')].map(l =>
            fetch(l.href).then(r => ({rel: l.rel, sizes: l.sizes.value, ok: r.ok, type: r.headers.get('content-type') || ''}))))""")

    def horizontal_overflow(self) -> int:
        """Par cik pikseļiem lapa ir platāka par ekrānu (0 – nekas neiziet ārpus)."""
        return self.page.evaluate('document.documentElement.scrollWidth - innerWidth')

    def sticking_out(self, width: int) -> list:
        """Teksti, kas sniedzas pāri ekrāna platumam width (telefona emulācijā lapa var pati paplašināties, tāpēc mēra pret doto platumu)."""
        return self.page.evaluate("""w => [...document.querySelectorAll('#app *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
            && e.getBoundingClientRect().right > w + 1).map(e => e.textContent.trim().slice(0, 40))""", width)

    def track_overflow(self) -> None:
        """Sāk mērīt katrā kadrā, par cik lapa ir platāka par ekrānu (arī īslaicīgi – animāciju laikā)."""
        self.page.evaluate("""() => { window.__maxOver = 0; const f = () => { window.__maxOver = Math.max(window.__maxOver,
            document.documentElement.scrollWidth - innerWidth); requestAnimationFrame(f); }; f(); }""")

    def max_overflow(self) -> int:
        return self.page.evaluate('window.__maxOver')

    def switch_language(self, code: str) -> None:
        self.page.locator('.langsw').get_by_text(code, exact=True).click()
