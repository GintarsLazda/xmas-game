"""E2E testu iestatījumi: adreses, ierīču izmēri, gaidīšanas laiki."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]          # projekta sakne
SCREENS = ROOT / 'test' / 'screens'                 # ekrānšāviņi (gitignore)
FAILURES = SCREENS / 'failures'                     # ekrānšāviņi no visām ierīcēm, ja tests krīt

HTTP_PORT = int(os.environ.get('TEST_HTTP_PORT') or 8080)   # cits ports, ja 8080 aizņem cita kopija (citādi testi ielādētu tās kodu)
PEER_PORT = 9000
BASE_URL = f'http://127.0.0.1:{HTTP_PORT}/index.html'
PEER_PARAM = f'ps=127.0.0.1:{PEER_PORT}'            # lokāls PeerJS serveris, nevis mākonis

CHROME_PATH = os.environ.get('CHROME_PATH') or None  # instalētais Chrome; citādi Playwright Chromium
TEST_SONG = os.environ.get('TEST_SONG') or None      # audio fails uzvaras dziesmas testam (citādi izlaiž)

LOCALE = 'lv-LV'
TV = {'width': 1280, 'height': 720}
PHONE = {'width': 390, 'height': 800}

TIMEOUT_MS = 10_000          # noklusējums darbībām un expect()
CONNECT_MS = 20_000          # PeerJS savienojums (telefons / pults pievienojas)
TEAMS = ('Rūķi', 'Brieži')   # komandas, ar kurām spēlē testi
TEAM_EMOJI = {'Rūķi': '🦊', 'Brieži': '🐻'}   # to emocijzīmes (uz TV „🦊 Rūķi”)
