"""Gaidīšana uz nosacījumu, kas nav DOM (piemēram, saglabātie punkti). DOM pārbaudēm lieto expect()."""
import time


def wait_until(check, what: str, timeout_s: float = 5) -> None:
    end = time.monotonic() + timeout_s
    while time.monotonic() < end:
        if check():
            return
        time.sleep(0.1)
    raise AssertionError(f'Nesagaidīja: {what}')
