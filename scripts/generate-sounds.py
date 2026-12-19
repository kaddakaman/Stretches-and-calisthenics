"""Synthesises the app's sound effects (original, so no licensing questions).

    python3 scripts/generate-sounds.py            # writes to assets/sounds

chime   - two-note rising bell (completion)
fanfare - bright four-note arpeggio with sparkle (day complete / milestone)
tick    - soft wooden tick (switch sides / next step)
"""
import math, os, struct, sys, wave

RATE = 44100

def bell(freq, t, decay=3.2):
    # Inharmonic partials give a bell / glockenspiel character.
    partials = [(1.0, 1.0), (2.0, 0.45), (3.01, 0.22), (4.2, 0.12), (5.43, 0.06)]
    v = 0.0
    for mult, amp in partials:
        v += amp * math.sin(2 * math.pi * freq * mult * t) * math.exp(-t * decay * (1 + (mult - 1) * 0.6))
    attack = min(1.0, t / 0.004)
    return v * attack

def render(notes, length, gain):
    n = int(RATE * length)
    buf = [0.0] * n
    for start, freq, amp, decay in notes:
        s0 = int(start * RATE)
        for i in range(s0, n):
            t = (i - s0) / RATE
            buf[i] += amp * bell(freq, t, decay)
    peak = max(abs(x) for x in buf) or 1.0
    fade = int(RATE * 0.05)
    out = []
    for i, x in enumerate(buf):
        y = x / peak * gain
        if i > n - fade:
            y *= (n - i) / fade
        out.append(y)
    return out

def tick():
    n = int(RATE * 0.12)
    out = []
    for i in range(n):
        t = i / RATE
        v = math.sin(2 * math.pi * 1250 * t) * math.exp(-t * 60) + 0.5 * math.sin(2 * math.pi * 2600 * t) * math.exp(-t * 90)
        out.append(v * min(1.0, t / 0.001))
    peak = max(abs(x) for x in out)
    return [x / peak * 0.5 for x in out]

def write(path, samples):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s)) * 32767)) for s in samples))

out_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sounds')
# E6 -> A6: a friendly rising fourth.
write(f'{out_dir}/chime.wav', render([(0.0, 1318.5, 0.8, 3.0), (0.11, 1760.0, 1.0, 2.6)], 1.3, 0.62))
# C6 E6 G6 C7 arpeggio with a soft high sparkle.
write(f'{out_dir}/fanfare.wav', render([
    (0.00, 1046.5, 0.8, 2.8), (0.09, 1318.5, 0.85, 2.6), (0.18, 1568.0, 0.9, 2.4),
    (0.27, 2093.0, 1.0, 2.0), (0.27, 1046.5, 0.35, 1.6), (0.40, 3136.0, 0.25, 3.5),
], 1.9, 0.66))
write(f'{out_dir}/tick.wav', tick())
print('ok')
