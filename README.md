# VEXIL // 97

A 2D/2.5D web-based arcade shoot-'em-up rendered at native **PSX 320×240** resolution through a custom **WebGL bulging CRT & analog noise shader**, housed inside a realistic **vintage walnut wood-grain CRT television cabinet**.

Zero build steps. Zero external assets or CDN dependencies.

## Features

- **PSX Software Render Style**: 320×240 framebuffer, ordered Bayer 4×4 dithering, 15-bit quantized color feel, subtle GTE-style vertex jitter, flat-shaded low-poly 2.5D ships/enemies, and built-in arcade bitmap pixel font.
- **WebGL CRT & Signal Shader**: Curved barrel distortion glass, dynamic phosphor scanlines with beam bloom, Trinitron-style RGB aperture grille, phosphor halation, radial chromatic aberration, animated RF snow, rolling hum bar, hit/EMP sync tearing, and CRT power-on warmup expansion.
- **Authentic Vintage TV Cabinet**: Walnut wood-grain cabinet, telescoping chrome rabbit-ears antenna, recessed black ABS bezel, backlit `CH 03` RF window, knurled rotary `VHF` (degauss/reboot) and `VOL` (audio mute) dials, horizontal speaker grille, red push-button power switch, and brushed-brass nameplate.
- **Procedural Web Audio Synth**: Built-in arcade laser, explosion, graze, pickup, EMP, warning siren, and adaptive bass/arp loop generated entirely with the Web Audio API.
- **Arcade Gameplay**: 3 sectors with escalating waves, graze/combo multipliers, 3 weapon upgrade tiers with homing micro-missiles, EMP overload bomb (cancels bullets into score chips), and the multi-part **AEGIS-04** Dreadnought boss.

## Controls

| Action | Input |
| --- | --- |
| Move | `WASD` / Arrow keys / Mouse or Touch drag |
| Fire | Auto-fire ON (`F` to toggle) / `Space` / `Z` |
| Focus (slow precision) | `Shift` / `C` |
| EMP Overload | `X` / `E` / Right-Click |
| Mute Audio | `M` / click `VOL` dial |
| Pause | `P` / `Esc` |
| Degauss / Reboot CRT | Click red `POWER` button or `VHF` dial |

## Run Locally

Open `index.html` directly in a modern browser, or serve it with Python:

```bash
python -m http.server 4173 --bind 127.0.0.1
```

Then visit `http://127.0.0.1:4173`.

## Copyright & License

© 2026 [AayJayZee](https://github.com/aayjayzee). Released under the [MIT License](LICENSE).
