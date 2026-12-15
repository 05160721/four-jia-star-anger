"""Generate the original 40-second synth soundtrack for the promo video.

Run from the promo-video folder:
    python generate_music.py
Output: public/promo-music.wav
"""
from pathlib import Path
import wave
import numpy as np

SR = 44100
DURATION = 40.0
BPM = 120
BEAT = 60.0 / BPM
BAR = BEAT * 4
TOTAL_SAMPLES = int(DURATION * SR)
rng = np.random.default_rng(20261215)


def midi(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def env_adsr(length, attack, decay, sustain, release):
    t = np.arange(length) / SR
    env = np.ones(length) * sustain
    if attack > 0:
        env[t < attack] = t[t < attack] / attack
    if decay > 0:
        mask = (t >= attack) & (t < attack + decay)
        env[mask] = 1 - (1 - sustain) * ((t[mask] - attack) / decay)
    if release > 0:
        release_start = max(0.0, length / SR - release)
        mask = t >= release_start
        env[mask] *= np.maximum(0.0, 1 - (t[mask] - release_start) / release)
    return env


def add_note(output, start, sound, gain=1.0, pan=0.0):
    i = int(round(start * SR))
    if i >= len(output):
        return
    n = min(len(sound), len(output) - i)
    if n <= 0:
        return
    left = np.sqrt((1 - pan) * 0.5)
    right = np.sqrt((1 + pan) * 0.5)
    output[i:i + n, 0] += sound[:n] * gain * left
    output[i:i + n, 1] += sound[:n] * gain * right


def pluck(freq, duration=0.55, bright=0.5):
    n = int(duration * SR)
    t = np.arange(n) / SR
    env = np.exp(-t * 8.5) * (1 - np.exp(-t * 90))
    body = (
        np.sin(2 * np.pi * freq * t)
        + 0.34 * bright * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t * 5)
        + 0.18 * bright * np.sin(2 * np.pi * freq * 3 * t) * np.exp(-t * 7)
    )
    return body * env


def soft_pad(freqs, duration, gain=1.0):
    n = int((duration + 0.6) * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for freq in freqs:
        for detune, weight in ((0.996, 0.36), (1.0, 0.48), (1.006, 0.34)):
            f = freq * detune
            out += weight * (
                np.sin(2 * np.pi * f * t)
                + 0.18 * np.sin(2 * np.pi * f * 2 * t)
                + 0.07 * np.sin(2 * np.pi * f * 3 * t)
            )
    env = env_adsr(n, 0.55, 0.7, 0.78, 1.1)
    tremolo = 0.88 + 0.12 * np.sin(2 * np.pi * 0.13 * t)
    return out * env * tremolo * gain / max(1, len(freqs))


def sub_bass(freq, duration=0.42, gain=1.0):
    n = int(duration * SR)
    t = np.arange(n) / SR
    env = np.exp(-t * 3.2) * (1 - np.exp(-t * 100))
    out = (
        np.sin(2 * np.pi * freq * t)
        + 0.26 * np.sin(2 * np.pi * freq * 2 * t)
        + 0.10 * np.sin(2 * np.pi * freq * 3 * t)
    )
    return out * env * gain


def kick():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    freq = 45 + 115 * np.exp(-t * 28)
    phase = 2 * np.pi * np.cumsum(freq) / SR
    body = np.sin(phase) * np.exp(-t * 10.5)
    click = rng.standard_normal(n) * np.exp(-t * 80) * 0.05
    return (body + click) * (1 - np.exp(-t * 300))


def snare(side=1.0):
    n = int(0.28 * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    noise = noise - np.convolve(noise, np.ones(72) / 72, mode="same")
    body = np.sin(2 * np.pi * (172 - side * 18) * t) * np.exp(-t * 22) * 0.55
    return (noise * np.exp(-t * 18) * 0.46 + body)


def hat(open_hat=False):
    n = int((0.22 if open_hat else 0.07) * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    noise = noise - np.convolve(noise, np.ones(5) / 5, mode="same")
    return noise * np.exp(-t * (25 if open_hat else 80)) * 0.22


def impact():
    n = int(1.4 * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * 39 * t) * np.exp(-t * 4.5)
    noise = rng.standard_normal(n) * np.exp(-t * 14) * 0.3
    noise = noise - np.convolve(noise, np.ones(32) / 32, mode="same")
    return (body + noise) * (1 - np.exp(-t * 200))


def riser(duration=1.6):
    n = int(duration * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    noise = noise - np.convolve(noise, np.ones(8) / 8, mode="same")
    sweep = np.sin(2 * np.pi * (120 + 1600 * (t / duration) ** 2) * t)
    envelope = (t / duration) ** 2.2
    return (noise * 0.13 + sweep * 0.035) * envelope


def make_drums(out, bar_from=3, bar_to=18):
    for bar in range(bar_from, bar_to + 1):
        bar_start = bar * BAR
        full = bar >= 6
        late = bar >= 10
        # Kick: sparse early, four-on-floor from the second section.
        kicks = [0.0, 2.0] if not full else [0.0, 1.0, 2.0, 3.0]
        for beat in kicks:
            if bar < 3:
                continue
            add_note(out, bar_start + beat * BEAT, kick(), 0.72 if full else 0.54)
        # Snare/clap on 2 and 4 once the groove arrives.
        if full:
            for beat in (1.0, 3.0):
                add_note(out, bar_start + beat * BEAT, snare(1 if beat < 2 else -1), 0.5)
        # Hats: 8ths then 16ths.
        step = 0.25 if (full and late) else 0.5
        for i in range(int(4 / step)):
            pos = bar_start + i * step * BEAT
            is_offbeat = i % 2 == 1
            gain = 0.27 if is_offbeat else 0.17
            if bar < 3:
                continue
            add_note(out, pos, hat(False), gain, pan=(-0.16 if i % 2 else 0.16))
            if full and i % 4 == 2 and bar >= 10:
                add_note(out, pos, hat(True), 0.09, pan=-0.14)


def build_track():
    out = np.zeros((TOTAL_SAMPLES, 2), dtype=np.float64)
    # D minor -> Bb -> F -> C, one bar each.
    chords = [
        (midi(50), [midi(62), midi(65), midi(69)]),
        (midi(46), [midi(58), midi(62), midi(65)]),
        (midi(53), [midi(65), midi(69), midi(72)]),
        (midi(48), [midi(60), midi(64), midi(67)]),
    ]
    arps = [
        [62, 65, 69, 74, 65, 69, 74, 65],
        [58, 62, 65, 70, 62, 65, 70, 62],
        [65, 69, 72, 77, 69, 72, 77, 69],
        [60, 64, 67, 72, 64, 67, 72, 64],
    ]

    # Pad and bass beds.
    for bar in range(20):
        root, chord = chords[bar % 4]
        add_note(out, bar * BAR, soft_pad(chord, BAR, 1.0), 0.16, pan=-0.1 if bar % 2 else 0.1)
        if bar >= 3:
            for step in range(8):
                add_note(out, bar * BAR + step * BEAT / 2, sub_bass(root, 0.31), 0.21 if step % 2 == 0 else 0.14)

    # Arp layer: enters at bar 1, becomes 16ths later.
    for bar in range(20):
        if bar >= 18:
            continue
        notes = arps[bar % 4]
        step = 0.25 if bar >= 6 else 0.5
        if bar < 1:
            continue
        for i in range(int(4 / step)):
            note = notes[i % len(notes)]
            pos = bar * BAR + i * step * BEAT
            gain = 0.12 if bar < 6 else 0.19
            if bar >= 10 and i % 4 == 3:
                gain *= 0.6
            add_note(out, pos, pluck(midi(note), 0.48, bright=0.75), gain, pan=-0.3 if i % 2 else 0.3)

    # A sparse high motif in the ranking section.
    for bar in range(14, 18):
        root_notes = [74, 77, 81, 72, 74, 77, 84, 72][bar - 14]
        motif = [74, 77, 81, 84, 81, 77, 74, 72]
        for i in range(8):
            pos = bar * BAR + i * 0.25
            add_note(out, pos, pluck(midi(motif[(i + bar) % len(motif)]), 0.7, 1.0), 0.08, pan=0.25)
        add_note(out, bar * BAR, pluck(midi(root_notes), 1.4, 0.4), 0.1, pan=-0.2)

    # Low-end drive.
    for bar in range(6, 18):
        root, _ = chords[bar % 4]
        note = root * 0.5
        add_note(out, bar * BAR, sub_bass(note, 0.5), 0.18)
        add_note(out, bar * BAR + 2 * BEAT, sub_bass(note, 0.5), 0.13)

    make_drums(out)

    # Section transitions and final accent.
    for at, strength in ((12.0, 0.8), (20.0, 0.72), (28.0, 0.78), (34.0, 0.95)):
        add_note(out, at - 1.4, riser(1.35), 0.42 * strength)
        add_note(out, at, impact(), 0.58 * strength)
    add_note(out, 0.0, impact(), 0.34)
    add_note(out, 39.1, pluck(midi(74), 0.9, 0.35), 0.12)

    # Gentle stereo delay on the arp bed (keeps it in the background).
    delayed = np.zeros_like(out)
    delay_samples = int(0.28 * SR)
    delayed[delay_samples:] = out[:-delay_samples] * 0.18
    out = out + delayed[:, ::-1]

    # Auto-ish pump under the kick section.
    t = np.arange(TOTAL_SAMPLES) / SR
    pump = np.ones(TOTAL_SAMPLES)
    for bar in range(6, 18):
        for beat in (0.0, 1.0, 2.0, 3.0):
            start = bar * BAR + beat * BEAT
            i0 = int(start * SR)
            i1 = min(TOTAL_SAMPLES, i0 + int(0.38 * SR))
            if i0 >= TOTAL_SAMPLES:
                continue
            local = np.arange(i1 - i0) / SR
            pump[i0:i1] = np.minimum(pump[i0:i1], 1 - 0.28 * np.exp(-local * 12))
    out *= pump[:, None]

    # Fade edges and normalize gently.
    fade_in = np.minimum(1, np.arange(TOTAL_SAMPLES) / (0.35 * SR))
    fade_out_start = int((DURATION - 2.1) * SR)
    fade_out = np.ones(TOTAL_SAMPLES)
    fade_out[fade_out_start:] = np.linspace(1, 0, TOTAL_SAMPLES - fade_out_start) ** 1.4
    out *= (fade_in * fade_out)[:, None]
    peak = np.max(np.abs(out))
    if peak > 0:
        out *= 0.86 / peak
    return out


def write_wav(path, samples):
    pcm = np.clip(samples, -1, 1)
    pcm16 = (pcm * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())


if __name__ == "__main__":
    out_path = Path(__file__).resolve().parent / "public" / "promo-music.wav"
    audio = build_track()
    write_wav(out_path, audio)
    rms = float(np.sqrt(np.mean(audio ** 2)))
    print(f"wrote {out_path} | {DURATION:.1f}s | rms={rms:.4f} | peak={float(np.max(np.abs(audio))):.3f}")
