"""Vadītāja kļūdu labošana un drošība: „↶ Atsaukt”, taustiņi, iestatījumu robežas (QA atskaite 22.12.2026)."""
from playwright.sync_api import expect

from waits import wait_until


def test_undo_is_cleared_when_a_team_is_removed(game):
    """BUG-01: pēc komandas noņemšanas „Atsaukt” nedrīkst atjaunot punktus pēc veciem komandu indeksiem."""
    host = game.host
    game.play(('Brieži', True))
    host.answer_next_dialog(accept=True)              # „Noņemt komandu "Rūķi"?”
    host.open_settings()

    host.setup.remove_team(0)
    wait_until(lambda: [t['name'] for t in host.stored()['teams']] == ['Brieži'], 'Rūķi noņemti')
    host.setup.go_to_game()
    host.press('u')

    wait_until(lambda: host.scores == [100], 'punkti nemainās')
    expect(host.page.locator('.team .s')).to_have_text(['100'])


def test_enter_does_not_reopen_the_cancelled_results_dialog(game):
    """BUG-02: pēc atceltā „🏆 Rezultāti” Enter nedrīkst atkal nospiest pogu, kas palikusi fokusā."""
    host = game.host
    dialogs = host.answer_next_dialog(accept=False)

    host.click_results()
    wait_until(lambda: len(dialogs) == 1, 'apstiprinājuma logs')
    host.press('Enter')
    host.press('Enter')

    host.page.wait_for_timeout(300)
    assert len(dialogs) == 1, dialogs
    expect(host.show.finale).to_have_count(0)


def test_last_question_mistake_can_be_undone_after_results(game):
    """BUG-03: pēdējā jautājumā kļūdaini nospiestu ✓ var atsaukt, atgriežoties no rezultātiem uz tabulu."""
    host = game.host
    cats = host.stored()['cats']
    keys = [f'{c}-{r}' for c, cat in enumerate(cats) for r in range(len(cat['qs']))]
    host.set_state(used={k: True for k in keys[:-1]})   # atlicis tikai pēdējais jautājums

    game.play(('Brieži', True))                       # → rezultāti sākas paši
    expect(host.show.finale).to_be_visible()
    host.show.close_finale()
    host.press('u')

    expect(host.board.correct_button).to_have_count(1)   # Brieži atkal atbild
    wait_until(lambda: host.scores == [0, 0], 'punkti atpakaļ')
    assert keys[-1] not in host.stored()['used']


def test_button_lock_time_is_limited_to_20_seconds(host):
    """BUG-05: bloķēšanas laiks 0–20 s."""
    host.setup.set_delay(999)

    assert host.stored()['delay'] == 20
