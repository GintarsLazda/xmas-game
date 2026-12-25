"""Fiksatori: serveri, pārlūks, ierīces (TV, telefoni, pults), gatava spēle.
Katrs tests sāk ar tīru pārlūku (jauni konteksti = tukšs localStorage)."""
import socket
import subprocess
import sys
import time

import pytest
from playwright.sync_api import expect, sync_playwright

from pages.host import HostPage
from pages.phone import PhonePage
from pages.remote import RemotePage
from media_files import make_png, make_wav
from party import Party
from settings import (CHROME_PATH, CONNECT_MS, FAILURES, HTTP_PORT, LOCALE, PEER_PORT, PHONE, ROOT, TEAM_EMOJI, TEAMS, TIMEOUT_MS, TV)

expect.set_options(timeout=TIMEOUT_MS)


# ---------- serveri ----------
def _port_open(port: int) -> bool:
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(('127.0.0.1', port)) == 0


def _wait_port(port: int, proc, name: str) -> None:
    for _ in range(100):
        if _port_open(port):
            return
        if proc.poll() is not None:
            raise RuntimeError(f'{name} neizdevās palaist (kods {proc.returncode})')
        time.sleep(0.1)
    raise RuntimeError(f'{name} neatbild uz porta {port}')


@pytest.fixture(scope='session', autouse=True)
def servers():
    """Palaiž PeerJS serveri (9000) un HTTP serveri (8080), ja tie jau nedarbojas."""
    started = []
    for port, cmd, name in [
        (PEER_PORT, ['node', 'test/peer-server.js'], 'PeerJS serveris (vai palaists npm install?)'),
        (HTTP_PORT, [sys.executable, 'test/serve.py', str(HTTP_PORT)], 'HTTP serveris'),
    ]:
        if _port_open(port):
            continue
        proc = subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        started.append(proc)
        _wait_port(port, proc, name)
    yield
    for proc in started:
        proc.terminate()
        proc.wait(timeout=5)


# ---------- pārlūks un ierīces ----------
@pytest.fixture(scope='session')
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME_PATH, args=['--no-proxy-server', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])
        yield b
        b.close()


class Devices:
    """Atver ierīces (katra – savs pārlūka konteksts) un pieraksta JS kļūdas lapās."""

    def __init__(self, browser):
        self.browser = browser
        self.pages = {}     # nosaukums -> Page
        self.errors = []
        self._contexts = []

    def open(self, label: str, phone: bool = False, viewport: dict = None):
        opts = dict(locale=LOCALE, viewport=viewport or (PHONE if phone else TV))
        if phone:
            opts.update(is_mobile=True, has_touch=True)
        ctx = self.browser.new_context(**opts)
        ctx.set_default_timeout(TIMEOUT_MS)
        self._contexts.append(ctx)
        page = ctx.new_page()
        page.on('pageerror', lambda e: self.errors.append(f'{label}: {e}'))
        self.pages[label] = page
        return page

    def close(self):
        for ctx in self._contexts:
            ctx.close()


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    outcome = yield
    rep = outcome.get_result()
    setattr(item, f'rep_{rep.when}', rep)


@pytest.fixture
def devices(browser, request):
    d = Devices(browser)
    yield d
    failed = getattr(request.node, 'rep_call', None) and request.node.rep_call.failed
    if failed:      # ekrānšāviņi no visām ierīcēm – lai redz, kas bija uz ekrāniem
        FAILURES.mkdir(parents=True, exist_ok=True)
        for label, page in d.pages.items():
            try:
                page.screenshot(path=str(FAILURES / f'{request.node.name}__{label}.png'))
            except Exception:
                pass
    d.close()
    assert not d.errors, f'JS kļūdas lapās: {d.errors}'


# ---------- testa faili (attēls, melodija) ----------
@pytest.fixture(scope='session')
def media_files(tmp_path_factory):
    """Mazs PNG attēls, 30 s WAV melodija un 3 s melodija (īsāka par fragmentu) jautājumiem."""
    folder = tmp_path_factory.mktemp('media')
    return {'image': make_png(folder / 'bilde.png'), 'tune': make_wav(folder / 'melodija.wav', seconds=30),
            'short_tune': make_wav(folder / 'isa.wav', seconds=3)}


# ---------- lapas ----------
@pytest.fixture
def host(devices) -> HostPage:
    """TV ar tīru spēli – iestatījumu lapa."""
    return HostPage(devices.open('tv')).open()


@pytest.fixture
def join_party(devices):
    """Atver QR logu, komandu telefoni piesakās, vadītāja pults pievienojas. Spēle vēl nav sākta."""
    def make(host: HostPage, teams=TEAMS, remote: bool = True) -> Party:
        host.setup.go_to_game()
        if host.setup.preflight_items.count():      # piem., jautājumi mainīti, bet nav saglabāti failā
            host.setup.start_anyway()
        host.join.expect_visible()
        party = Party(host)
        for i, name in enumerate(teams):
            party.phones.append(PhonePage(devices.open(f'phone{i}', phone=True)).open(host.peer_id).join(name, TEAM_EMOJI.get(name)))
        if remote:
            party.remote = RemotePage(devices.open('remote', phone=True)).open(host.peer_id, host.remote_key)
        host.join.expect_ready(*teams)
        return party
    return make


@pytest.fixture
def party(host, join_party) -> Party:
    return join_party(host)


@pytest.fixture
def game(party) -> Party:
    """Sākta spēle uz tabulas, pirmais jautājums bez izlozes balvas."""
    party.start()
    party.skip_draw_prize()
    return party
