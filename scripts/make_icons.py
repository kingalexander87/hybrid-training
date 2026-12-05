#!/usr/bin/env python3
"""Draw the home-screen icons with the standard library only."""

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"
BG = (28, 25, 22, 255)
INK = (240, 138, 69, 255)


def pixel(size: int, x: int, y: int, pad: int) -> tuple[int, int, int, int]:
    if x < 0 or y < 0 or x >= size or y >= size:
        return BG
    inner = size - pad * 2
    nx = (x - pad) / inner
    ny = (y - pad) / inner
    # Rounded square of the mark, then an H.
    radius = 0.18
    if not (0 <= nx <= 1 and 0 <= ny <= 1):
        return BG
    dx = min(nx, 1 - nx)
    dy = min(ny, 1 - ny)
    if dx < radius and dy < radius:
        if (radius - dx) ** 2 + (radius - dy) ** 2 > radius ** 2:
            return BG
    bar = 0.14
    left = 0.22 <= nx <= 0.22 + bar and 0.18 <= ny <= 0.82
    right = 0.64 <= nx <= 0.64 + bar and 0.18 <= ny <= 0.82
    mid = 0.22 <= nx <= 0.78 and 0.46 <= ny <= 0.46 + bar
    if left or right or mid:
        return INK
    return BG


def png(size: int, pad_ratio: float) -> bytes:
    pad = int(size * pad_ratio)
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            raw.extend(pixel(size, x, y, pad))
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


def main() -> None:
    ROOT.mkdir(parents=True, exist_ok=True)
    files = {
        "favicon-32.png": (32, 0.08),
        "apple-touch-icon.png": (180, 0.12),
        "pwa-192.png": (192, 0.1),
        "pwa-512.png": (512, 0.1),
        "pwa-512-maskable.png": (512, 0.22),
    }
    for name, (size, pad) in files.items():
        (ROOT / name).write_bytes(png(size, pad))
        print(name, size)


if __name__ == "__main__":
    main()
