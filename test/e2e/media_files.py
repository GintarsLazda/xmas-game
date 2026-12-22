"""Testa faili bez ārējām bibliotēkām: krāsains PNG attēls un WAV melodija (sinusa toņi)."""
import math
import struct
import wave
import zlib
from pathlib import Path


def make_png(path: Path, width: int = 320, height: int = 200) -> str:
    rows = b''.join(b'\x00' + b''.join(bytes((x * 255 // width, y * 255 // height, 160)) for x in range(width))
                    for y in range(height))   # katra rinda: filtrs 0 + RGB pikseļi (krāsu pāreja)

    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff)

    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 2, 0, 0, 0)) \
        + chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b'')
    path.write_bytes(png)
    return str(path)


def make_wav(path: Path, seconds: int = 30, rate: int = 22050) -> str:
    notes = [262, 294, 330, 349, 392, 440, 494, 523]
    frames = bytearray()
    for i in range(seconds * rate):
        f = notes[(i // (rate // 2)) % len(notes)]
        frames += struct.pack('<h', int(6000 * math.sin(2 * math.pi * f * i / rate)))
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(bytes(frames))
    return str(path)
