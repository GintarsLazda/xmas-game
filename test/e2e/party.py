"""Spēles dalībnieki kopā (TV + komandu telefoni + vadītāja pults) un biežākās darbības ar tiem."""
from dataclasses import dataclass, field
from typing import Optional

from playwright.sync_api import expect

from pages.host import HostPage
from pages.phone import PhonePage
from pages.remote import RemotePage


@dataclass
class Party:
    host: HostPage
    phones: list = field(default_factory=list)
    remote: Optional[RemotePage] = None

    def phone(self, name: str) -> PhonePage:
        return next(p for p in self.phones if p.name == name)

    def start(self) -> str:
        """QR logā „Aiziet!” → izloze → uzvarētājs; aizver izlozi. Atgriež izlozes uzvarētāju."""
        self.host.join.start()
        winner = self.host.show.wait_draw_winner()
        self.host.show.close_draw()
        for phone in self.phones:
            expect(phone.button).to_be_visible()
        return winner

    def skip_draw_prize(self) -> None:
        """Pirmais jautājums kā parasti (bez izlozes balvas) – lai testi nav atkarīgi no nejaušas izlozes."""
        self.host.set_state(firstAnswer=None)

    def play(self, *answers: tuple) -> None:
        """Atver nākamo neizspēlēto jautājumu un izspēlē: answers = (('Brieži', True), …); beigās – uz tabulu."""
        self.host.board.open_next_unused()
        self.host.board.open_buzzers()
        for name, ok in answers:
            self.phone(name).buzz_in()
            self.remote.correct() if ok else self.remote.wrong()
        self.remote.to_board()
        expect(self.host.board.grid).to_be_visible()
