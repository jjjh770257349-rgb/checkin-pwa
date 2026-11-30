"""生成 PWA 图标：零依赖（仅 stdlib），运行一次即可。"""
import struct, zlib, os

BG = (255, 107, 53)    # #FF6B35
FG = (255, 255, 255)

def chunk(t, d):
    return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)

def write_png(path, size, maskable=False):
    inner = int(size * 0.8) if maskable else size
    off = (size - inner) // 2
    radius = int(inner * 0.22) if not maskable else 0
    line_w = max(2, int(inner * 0.09))

    # 对勾两条线段
    segs = [
        ((off + inner * 0.27, off + inner * 0.52), (off + inner * 0.44, off + inner * 0.69)),
        ((off + inner * 0.44, off + inner * 0.69), (off + inner * 0.74, off + inner * 0.33)),
    ]

    def in_rounded_rect(x, y):
        if radius == 0:
            return True
        cx = min(max(x, radius), inner - radius)
        cy = min(max(y, radius), inner - radius)
        return (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius

    def dist_seg(px, py, a, b):
        ax, ay = a; bx, by = b
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
        return ((px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2) ** 0.5

    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filter: None
        for x in range(size):
            if not in_rounded_rect(x, y):
                raw += b'\x00\x00\x00\x00'
            elif min(dist_seg(x + 0.5, y + 0.5, a, b) for a, b in segs) <= line_w:
                raw += bytes(FG) + b'\xff'
            else:
                raw += bytes(BG) + b'\xff'

    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(bytes(raw), 9))
           + chunk(b'IEND', b''))
    with open(path, 'wb') as f:
        f.write(png)
    print(f'{path}  {size}x{size}  {os.path.getsize(path)} bytes')

out = os.path.join(os.path.dirname(__file__), '..', 'icons')
for name, size, maskable in [
    ('icon-192.png', 192, False),
    ('icon-512.png', 512, False),
    ('icon-180.png', 180, False),
    ('maskable-512.png', 512, True),
]:
    write_png(os.path.join(out, name), size, maskable)
