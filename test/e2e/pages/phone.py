"""Komandas telefons (?join=<peerId>): pieteikšanās un poga."""
from playwright.sync_api import expect

from pages.base import BasePage
from settings import CONNECT_MS


class PhonePage(BasePage):
    def open(self, peer_id: str) -> 'PhonePage':
        self.page.goto(self.url(f'join={peer_id}'))
        expect(self.name_input).to_be_visible(timeout=CONNECT_MS)
        return self

    # pieteikšanās
    @property
    def name_input(self):
        return self.page.locator('.joinform input')

    @property
    def team_title(self):
        """Gaidīšanas ekrānā – komandas nosaukums ar emocijzīmi."""
        return self.page.locator('h1')

    def open_on_blocked_network(self, peer_id: str) -> 'PhonePage':
        """Kā telefons uz mobilajiem datiem: spēles datoru atrod, bet tiešs savienojums (WebRTC) neizdodas."""
        self.page.add_init_script("""(() => { const O = window.RTCPeerConnection;
            window.RTCPeerConnection = function(cfg, ...a){ return new O({...(cfg || {}), iceServers: [], iceTransportPolicy: 'relay'}, ...a); };
            window.RTCPeerConnection.prototype = O.prototype; })()""")
        self.page.goto(self.url(f'join={peer_id}'))
        return self

    def open_without_game(self, peer_id: str) -> 'PhonePage':
        """Spēles dators nav atvērts (šāda ID nav)."""
        self.page.goto(self.url(f'join={peer_id}'))
        return self

    def set_timing(self, **values) -> None:
        self.page.evaluate("v => import('./js/config.js').then(m => Object.assign(m.TIMING, v))", values)

    @property
    def wifi_tip(self):
        """📶 padoms: pieslēgties tam pašam Wi-Fi, kur dators."""
        return self.page.locator('.wifitip')

    def form_title_fit(self) -> dict:
        """Pieteikšanās formas virsraksts: vai teksts nav nogriezts un vai ievades lauks to neaizsedz."""
        return self.page.evaluate("""() => { const m = document.querySelector('.joinph .msg'), f = document.querySelector('.joinform');
            return {cut: m.scrollHeight > m.clientHeight + 1, covered: m.getBoundingClientRect().bottom > f.getBoundingClientRect().top + 1}; }""")

    # emocijzīme
    @property
    def emoji_buttons(self):
        return self.page.locator('.emogrid button.emo')

    def emoji_button(self, emoji: str):
        return self.emoji_buttons.filter(has_text=emoji)

    @property
    def chosen_emoji(self):
        return self.page.locator('.emogrid button.emo.sel')

    def choose_emoji(self, emoji: str) -> None:
        self.emoji_button(emoji).click()

    def start_change(self) -> None:
        """Gaidīšanas ekrānā „Mainīt nosaukumu vai emocijzīmi”."""
        self.page.get_by_text('Mainīt nosaukumu vai emocijzīmi').click()

    def submit_name(self, name: str) -> None:
        self.name_input.fill(name)
        self.page.get_by_text('Gatavi!').click()

    def join(self, name: str, emoji: str = None) -> 'PhonePage':
        if emoji:
            self.choose_emoji(emoji)
        self.submit_name(name)
        expect(self.text('Jūs esat pieteikušies')).to_be_visible()
        self.name = name
        return self

    # poga
    @property
    def button(self):
        return self.page.locator('.buzz')

    @property
    def message(self):
        return self.page.locator('.msg')

    def press(self) -> None:
        self.button.dispatch_event('pointerdown')

    def expect_can_press(self, timeout: int = 8000) -> None:
        expect(self.page.locator('.buzz.go')).to_be_visible(timeout=timeout)

    def expect_cannot_press(self) -> None:
        """Pogas vēl bloķētas (jautājums tikko atvērts)."""
        expect(self.page.locator('.buzz')).to_be_visible()
        expect(self.page.locator('.buzz.go')).to_have_count(0)

    def expect_answering(self) -> None:
        expect(self.page.locator('.buzz.win')).to_be_visible()

    def expect_not_answering(self) -> None:
        expect(self.page.locator('.buzz.win')).to_have_count(0)

    def button_in_view(self) -> bool:
        """Poga ir visa redzama ekrānā (nav jāritina)."""
        return self.page.evaluate("""() => { const b = document.querySelector('.buzz'); if (!b) return true;
            const r = b.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }""")

    def can_press(self) -> bool:
        return self.page.locator('.buzz.go').count() > 0

    def buzz_in(self) -> None:
        """Gaida, kad poga atveras, nospiež un kļūst par atbildētāju."""
        self.expect_can_press()
        self.press()
        self.expect_answering()
