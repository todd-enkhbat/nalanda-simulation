"""Original stereo score and procedural foley. Run in Blender or Python with NumPy."""

import wave
from pathlib import Path

import numpy as np

out = Path(__file__).resolve().parents[3] / "assets/dist/film"
out.mkdir(parents=True, exist_ok=True)
rate = 48000
rng = np.random.default_rng(413)
mix = np.zeros((30 * rate, 2))
tau = 2 * np.pi


def time(seconds):
    return np.arange(round(rate * seconds)) / rate


def fade(t, attack, release):
    return (1 - np.exp(-t / attack)) * np.exp(-t / release) * np.clip((t[-1] - t) * 5, 0, 1)


def place(start, signal, pan=0):
    i = round(start * rate)
    end = min(len(mix), i + len(signal))
    mix[i:end] += signal[: end - i, None] * np.sqrt([0.5 - pan / 2, 0.5 + pan / 2])


def ripple(t, lo, hi):
    # Reproducible band-limited noise. FFT bins are in Hz.
    freq = np.fft.rfftfreq(len(t), 1 / rate)
    spec = np.fft.rfft(rng.standard_normal(len(t)))
    filtered = np.fft.irfft(spec * np.exp(-((freq / hi) ** 2)) * (1 - np.exp(-((freq / lo) ** 2))), n=len(t))
    return filtered / filtered.std()


def chime(start, hz, power, duration, pan):
    t = time(duration)
    for ratio, amp, decay in [
        (1, 1, 3),
        (2.001, 0.53, 2.2),
        (3.012, 0.272, 1.06),
        (4.12, 0.136, 0.73),
        (6.14, 0.12, 0.38),
    ]:
        y = np.sin(tau * hz * ratio * t + 0.16 * np.sin(t * 3)) * fade(t, 0.008, decay)
        place(start, power * amp * y, pan)


# Water beside the bank, then wind. Recede to near silence for the lesson.
t = time(30)
bed = np.interp(
    t,
    [0, 2, 4, 8, 12, 15, 18, 20, 22, 24, 28, 30],
    [0.2, 0.5, 1, 0.9, 0.7, 0.31, 0.27, 0.11, 0.08, 0.59, 1, 0],
)
for p in (-0.83, 0.83):
    place(
        0,
        bed
        * (0.018 * ripple(t, 130, 880) + 0.006 * ripple(t, 2100, 7500))
        * (0.83 + 0.17 * np.sin(3 * t + p)),
        p,
    )
    place(0, 0.008 * ripple(t, 65, 280) * bed, p)
for start in [1.53, 1.61, 2.83, 4.47, 5.1, 7.39, 8.25]:
    t = time(0.28)
    hz = rng.uniform(430, 830)
    y = np.sin(tau * hz * t * (0.66 + 0.78 * t)) * fade(t, 0.002, 0.045)
    y += 0.33 * ripple(t, 600, 4700) * fade(t, 0.003, 0.029)
    place(start, y * (0.154 if start == 1.53 else 0.033), rng.uniform(-0.55, 0.55))
for start in [0.52, 3.9, 5.7, 7.3, 10.32, 13.24, 16.5, 24.8, 26.1]:
    f = rng.uniform(1350, 2300)
    for k in range(rng.integers(2, 5)):
        t = time(0.25)
        tone = f * (0.85 + rng.random() * 0.34)
        y = np.sin(tau * (tone * t - 1050 * t * t + 1.1 * np.sin(t * 39))) * np.sin(np.pi * t / 0.25) ** 3
        place(start + k * 0.21, y * rng.uniform(0.006, 0.024), np.sin(4 * start))
for step in range(10):
    t = time(0.5)
    start = 9.12 + step * 0.526
    y = ripple(t, 67, 185) * fade(t, 0.009, 0.061) + 0.13 * ripple(t, 1640, 4650) * fade(t, 0.02, 0.076)
    place(start, rng.uniform(0.040, 0.063) * y, (-1) ** step * 0.23)
    place(start - 0.09, 0.006 * ripple(t, 570, 2480) * np.sin(t * np.pi / 0.5) ** 2, (-1) ** step * 0.48)

# An imagined signal, then bowed fifths and plucked harmonics. No sampled performances.
chime(1.67, 293.665, 0.115, 9, -0.26)
chime(1.69, 294.28, 0.078, 8, 0.37)
for start, note in [
    (4.02, 440),
    (6.1, 587.33),
    (7.61, 659.26),
    (11.1, 329.63),
    (13.8, 392),
    (15.43, 293.665),
    (17.17, 220),
    (19.93, 440),
    (23, 146.832),
    (24.1, 220),
    (25.37, 329.63),
    (26.01, 440),
    (27.46, 587.33),
]:
    chime(start, note, 0.051 if start != 19.93 else 0.024, 5.8, rng.uniform(-0.45, 0.45))
for start, end, notes, amp in [
    (0, 11, [73.416, 110, 146.832], 0.045),
    (6, 18, [65.406, 98, 146.832], 0.039),
    (13, 20, [55, 110, 164.81], 0.042),
    (21, 31, [73.416, 110, 146.832, 220, 293.665], 0.074),
]:
    t = time(end - start)
    for j, hz in enumerate(notes):
        for p in (-0.6, 0.6):
            phase = tau * (hz + 0.15 * p) * t + 0.21 * np.sin(4.7 * t + j)
            voice = (
                np.sin(phase)
                + 0.24 * np.sin(2 * phase)
                + 0.13 * np.sin(3 * phase)
                + 0.044 * np.sin(5 * phase)
            )
            place(start, voice * np.sin(t * np.pi / (end - start)) ** 1.7 * amp / (1 + j * 0.45), p)

# The courtyard and crane moves have two different distances to travel.
# Let a low skin resonance arrive just behind each camera move.
for start, power in [(3.98, 0.08), (14.06, 0.12), (23.03, 0.23), (25.98, 0.09), (27.54, 0.15)]:
    t = time(4.0)
    pitch = tau * (49.0 * t + 1.42 * (1 - np.exp(-25 * t)))
    skin = np.sin(pitch) + 0.52 * np.sin(pitch * 1.51) + 0.23 * np.sin(pitch * 2.17)
    place(start, power * skin * fade(t, 0.011, 0.60), -0.02)
    for pan in (-0.72, 0.72):
        place(start, power * 0.43 * ripple(t, 39, 137) * fade(t, 0.014, 0.41), pan)
        place(start - 1.74, power * 0.11 * ripple(t, 145, 680) * np.sin(np.pi * t / 4) ** 5, pan)


# Bowed string overtones. Detune individual players, vary bow speed, and
# let the wood reinforce partials near the same frequencies on each note.
def strings(start, end, hz, power, pan):
    t = time(end - start)
    env = np.sin(t * np.pi / (end - start)) ** 1.1
    bow = 1 + 0.12 * np.sin(tau * t * rng.uniform(0.6, 1.4))
    vib = 0.002 * np.sin(tau * t * rng.uniform(4.2, 5.7) + pan) / 5
    angle = tau * hz * (1 + rng.uniform(-0.004, 0.004)) * t + hz * vib
    voice = np.zeros_like(t)
    for n in range(1, min(24, int(3800 / hz))):
        body = 0.62 + 0.81 * np.exp(-(((n * hz - 540) / 175) ** 2))
        amp = body * np.exp(-n * hz / 3100) / n**0.91
        voice += amp * np.sin(angle * n + rng.uniform(0, tau)) * (0.86 + 0.14 * np.sin(1.7 * t + n))
    place(start, power * env * bow * (voice + 0.037 * ripple(t, 1050, 4800)), pan)


for start, end, hz, level in [
    (0, 8, 220, 0.018),
    (3.2, 9.6, 293.665, 0.024),
    (5.3, 11.2, 329.63, 0.016),
    (8.1, 14.7, 261.63, 0.026),
    (11.8, 17.1, 196, 0.024),
    (13.2, 19.2, 220, 0.031),
    (17.2, 21.2, 146.832, 0.015),
    (20.9, 30.3, 146.832, 0.049),
    (21.7, 30.1, 220, 0.056),
    (22.0, 29.3, 293.665, 0.052),
    (23.7, 27.5, 349.23, 0.035),
    (25.4, 29.6, 392, 0.028),
    (26.1, 30.0, 440, 0.04),
    (26.7, 30.0, 587.33, 0.024),
]:
    for pan in (-0.82, 0.74):
        strings(start + rng.uniform(0, 0.1), end, hz, level, pan)

# A suspended plucked motif answers the water, footsteps and turning leaf.
for start, hz, pan in [(4.43,293.665,-.25),(5.91,440,.2),(8.77,392,-.1),
                       (11.25,329.63,.16),(13.51,293.665,-.29),(15.19,220,.3),
                       (16.28,293.665,.24),(17.8,440,-.25),(21.87,220,-.22),
                       (23.15,293.665,.14),(25.51,587.33,.33),(27.41,440,-.18)]:
    t = time(3)
    for i in range(1,8):
        tone = np.sin(tau*t*hz*i*(1+.00018*i*i))
        place(start, tone*.037*fade(t,.004,.92/i**.44)/i**1.34,pan)
for start in [14.48,15.04,16.82,18.3,19.02]:
    t = time(.38)
    place(start, .011*ripple(t,740,5200)*fade(t,.032,.097),-.15)
dry = mix.copy()
for i in range(34):
    delay = int(rate * (0.031 + 0.029 * i + rng.uniform(-0.009, 0.01)))
    mix[delay:] += dry[:-delay, ::-1] * rng.uniform(-0.052, 0.087) * np.exp(-i / 15)
mix *= np.clip((30 - time(30))[:, None] / 1.33, 0, 1)
mix = np.tanh(mix * 1.73)
with wave.open(str(out / "Morning.wav"), "wb") as f:
    f.setparams((2, 2, rate, 0, "NONE", "not compressed"))
    f.writeframes(np.round(mix * 29000).astype("<i2").tobytes())
