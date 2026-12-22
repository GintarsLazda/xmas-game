"""Viltots telefons drošības testiem: savienojas ar TV caur PeerJS un sūta jebko (nederīgas ziņas, citas komandas datus, ziņu plūdus)."""
from pages.base import BasePage
from settings import CONNECT_MS, PEER_PORT

_CONNECT = """async ([hostId, port]) => {
  window.__got = [];
  const peer = new window.Peer({host: '127.0.0.1', port, path: '/', secure: false, debug: 0});
  await new Promise((ok, bad) => { peer.on('open', ok); peer.on('error', bad); });
  const conn = peer.connect(hostId, {reliable: true});
  await new Promise((ok, bad) => { conn.on('open', ok); conn.on('error', bad); });
  conn.on('data', d => window.__got.push(d));
  window.__conn = conn;
}"""


class FakePhone(BasePage):
    def open(self, peer_id: str) -> 'FakePhone':
        self.page.goto(self.url())                                   # sākumlapa: tikai PeerJS bibliotēka
        self.page.wait_for_function('() => !!window.Peer')
        self.page.evaluate(_CONNECT, [peer_id, PEER_PORT])
        self.page.wait_for_function('() => window.__got.length > 0', timeout=CONNECT_MS)   # TV atsūta stāvokli
        return self

    def send(self, *messages) -> None:
        self.page.evaluate('ms => ms.forEach(m => window.__conn.send(m))', list(messages))

    def flood(self, message: dict, times: int) -> None:
        """Daudz ziņu uzreiz (`{i}` vietā – kārtas numurs)."""
        self.page.evaluate("""([m, n]) => { const s = JSON.stringify(m);
          for (let i = 0; i < n; i++) window.__conn.send(JSON.parse(s.replaceAll('{i}', String(i)))); }""", [message, times])

    def received(self, kind: str) -> list:
        return self.page.evaluate('k => window.__got.filter(d => d && d.t === k)', kind)
