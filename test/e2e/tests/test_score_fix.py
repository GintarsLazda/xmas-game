"""Pults „✏️ Labot punktus”: vadītājs telefonā izlabo komandas punktus (± solis). „Atsaukt” labojumu neatceļ;
izlozē, starpekrānā, izšķirošajā un rezultātos labošanas nav (vietas jau aprēķinātas)."""
import pytest
from playwright.sync_api import expect

from pages.fake_phone import FakePhone
from pages.remote import RemotePage
from waits import wait_until


def test_remote_fixes_scores_with_chosen_step(game):
    host, remote = game.host, game.remote
    remote.open_fix()
    remote.add_points('Rūķi')                              # noklusējuma solis 100
    wait_until(lambda: host.scores == [100, 0], 'Rūķi +100')
    remote.set_step(50)
    remote.subtract_points('Brieži')
    wait_until(lambda: host.scores == [100, -50], 'Brieži −50')
    expect(host.board.team_scores).to_have_text(['100', '-50'])   # TV punktu josla
    expect(remote.fix_row('Brieži')).to_contain_text('-50')
    remote.close_fix()
    expect(remote.fix_panel).to_have_count(0)
    expect(remote.fix_button).to_be_visible()


def test_undo_keeps_the_score_fix(game):
    host, remote = game.host, game.remote
    game.play(('Rūķi', True))                               # +100
    wait_until(lambda: host.scores == [100, 0], '✓ dod 100')
    remote.open_fix()
    remote.set_step(500)
    remote.add_points('Rūķi')
    wait_until(lambda: host.scores == [600, 0], 'labojums +500')
    remote.undo()                                          # atsauc ✓, ne labojumu
    wait_until(lambda: host.scores == [500, 0], 'atsaukts tikai ✓')
    game.phone('Rūķi').expect_answering()
    remote.wrong()                                         # mīnuss ieslēgts
    wait_until(lambda: host.scores == [400, 0], '✗ atņem 100')


def test_score_fix_only_between_questions(game):
    """BUG-32 / K-11: jautājuma laikā labošanas nav (panelis aizveras, ✓ / ✗ nenobīdās); pēc atbildes parādīšanas – atkal ir."""
    host, remote = game.host, game.remote
    expect(remote.scores_row).to_be_visible()
    remote.open_fix()
    expect(remote.scores_row).to_have_count(0)             # K-11: punkti redzami tikai panelī
    host.board.open_next_unused()
    expect(remote.fix_panel).to_have_count(0)
    expect(remote.fix_button).to_have_count(0)
    expect(remote.scores_row).to_be_visible()
    remote.reveal()
    expect(remote.fix_button).to_be_visible()


def test_cancel_after_undo_does_not_refund_a_fixed_penalty(game):
    """BUG-32: ✗ sods izlabots ar roku, tad „Atsaukt” un „Atcelt” – sodu neatdod otrreiz."""
    host, remote = game.host, game.remote
    host.board.open_next_unused()                          # 100
    host.board.open_buzzers()
    game.phone('Rūķi').buzz_in()
    remote.wrong()                                         # Rūķi −100 (mīnuss ieslēgts)
    game.phone('Brieži').buzz_in()
    remote.correct()
    remote.to_board()
    wait_until(lambda: host.scores == [-100, 100], '✗ un ✓')
    remote.open_fix()
    remote.add_points('Rūķi')                              # vadītājs izlabo ✗ ar roku
    wait_until(lambda: host.scores == [0, 100], 'labojums')
    remote.undo()                                          # atsauc Brieži ✓
    wait_until(lambda: host.scores == [0, 0], 'atsaukts ✓')
    remote.cancel()                                        # jautājums atcelts
    expect(host.board.grid).to_be_visible()
    host.page.wait_for_timeout(300)
    assert host.scores == [0, 0], 'Rūķu sods jau izlabots – otrreiz to neatdod'


def test_score_fix_closes_for_results_and_comes_back(game):
    host, remote = game.host, game.remote
    host.set_state(scores=[100, 0])                        # bez neizšķirta
    remote.open_fix()
    remote.show_results()
    expect(host.show.finale).to_be_visible()
    expect(remote.fix_panel).to_have_count(0)              # rezultātos vietas jau aprēķinātas
    expect(remote.fix_button).to_have_count(0)
    host.show.close_finale()
    expect(remote.fix_button).to_be_visible()              # atkal pieejams, bet aizvērts
    expect(remote.fix_panel).to_have_count(0)


def test_score_fix_not_offered_in_round_break(game):
    host, remote = game.host, game.remote
    cats = host.stored()['cats']
    cats[1]['round'] = 1                                   # 2 raundi
    host.set_state(cats=cats)
    remote.open_fix()
    remote.next_round()                                    # apstiprinājumu pults pieņem pati
    expect(host.show.round_break).to_be_visible()
    expect(remote.fix_panel).to_have_count(0)
    expect(remote.fix_button).to_have_count(0)


def test_invalid_score_messages_are_ignored(game, devices):
    host = game.host
    fake = FakePhone(devices.open('fake', phone=True)).open(host.peer_id)
    fake.send({'t': 'ctl', 'a': 'score', 'i': 0, 'n': 'Rūķi', 'd': 100})           # bez pults koda
    fake.send({'t': 'remote', 'k': host.remote_key})
    wait_until(lambda: fake.received('host'), 'pults stāvoklis')
    fake.send({'t': 'ctl', 'a': 'score', 'i': 0, 'n': 'Rūķi', 'd': 12345},         # nav atļauts solis
              {'t': 'ctl', 'a': 'score', 'i': 0, 'n': 'Brieži', 'd': 100},         # cits nosaukums šajā vietā
              {'t': 'ctl', 'a': 'score', 'i': 9, 'n': 'Rūķi', 'd': 100},           # nav tādas komandas
              {'t': 'ctl', 'a': 'score', 'i': 0, 'n': 'Rūķi', 'd': 'x'})
    host.page.wait_for_timeout(500)
    assert host.scores == [0, 0]
    fake.send({'t': 'ctl', 'a': 'score', 'i': 0, 'n': 'Rūķi', 'd': -10})           # derīgs
    wait_until(lambda: host.scores == [-10, 0], 'derīgs labojums')


@pytest.mark.parametrize('size', [(320, 568), (360, 640)])
def test_score_fix_fits_a_phone_with_eight_teams(game, devices, size):
    host = game.host
    names = ['Rūķi', 'Brieži', 'Ļoti garš komandas nosaukums', 'Pūces', 'Lāči', 'Ezīši', 'Vilki', 'Zaķi']
    emoji = ['🦊', '🐻', '🦉', '🐼', '🦔', '🐺', '🐰', '🐸']
    teams = host.stored()['teams'] + [{'id': f'x{i}', 'name': n, 'color': '#3a8', 'emoji': emoji[i], 'sound': 'horn'} for i, n in enumerate(names) if i >= 2]
    host.set_state(teams=teams, scores=[-1500, 12000, 100, 0, 0, 0, 0, 0])
    remote = RemotePage(devices.open('remote2', phone=True, viewport={'width': size[0], 'height': size[1]})).open(host.peer_id, host.remote_key)
    remote.set_language('ru')
    remote.open_fix()
    remote.set_step(500)
    expect(remote.fix_panel.locator('.srow')).to_have_count(8)
    assert all(remote.fix_rows_fit()), 'rindā kaut kas iziet ārpus vai pārklājas'
    assert remote.horizontal_overflow() == 0
    remote.shot(f'remote_score_fix_{size[0]}')
