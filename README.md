# MyERAS Photo Formatter (375×525 px · 150 DPI JFIF · ≤150 KB)

**Live Browser Tool (100% Offline, Zero Upload):** https://xmasdong.github.io/myeras-photo-formatter/

A zero-dependency, 100% client-side browser utility that crops, stamps exact **150 × 150 DPI** binary JFIF headers, and compresses residency application portraits to the official **AAMC MyERAS** specification — with zero server uploads.

## Official AAMC MyERAS Photograph Specifications

Every portrait uploaded to the Electronic Residency Application Service (MyERAS) must meet all five technical limits:

| Requirement | AAMC MyERAS Limit | Output of This Tool |
| :--- | :--- | :--- |
| **Dimensions** | `2.5 × 3.5 inches` (head & upper shoulders) | `2.5 × 3.5 in` (`375 × 525 px`) |
| **Resolution** | `150 DPI` | Binary `APP0 JFIF` header stamped to `150 × 150 DPI` (`0x0096`) |
| **Maximum File Size** | `≤ 150 KB` | Auto-stepped quality safely `≤ 148 KB` (or optional `≤ 98 KB`) |
| **File Format** | `.jpg` / `.jpeg` | Baseline JPEG (`.jpg`) |
| **Color Mode** | `24-bit RGB` full color | HTML5 Canvas `24-bit sRGB` |

## Why Standard Exports Fail the 150 DPI Check

When you export or crop a JPEG in standard web tools (or call `HTMLCanvasElement.toDataURL('image/jpeg')`), browsers hardcode `96 DPI` (`0x0060`) into bytes `13..17` of the JPEG `APP0 JFIF` segment, while macOS screenshots/Preview often default to `72 DPI`.

`formatter.js` patches the 18-byte `APP0 JFIF` density header directly inside a `Uint8Array` in browser memory:

```js
copy[13] = 1;                  // Density units: 1 = dots per inch (DPI)
copy[14] = (150 >> 8) & 0xff;  // Xdensity high byte (0x00)
copy[15] = 150 & 0xff;         // Xdensity low byte  (0x96 = 150)
copy[16] = (150 >> 8) & 0xff;  // Ydensity high byte (0x00)
copy[17] = 150 & 0xff;         // Ydensity low byte  (0x96 = 150)
```

It then parses the final JPEG byte array back on screen so applicants can verify dimensions, DPI metadata, and byte count before downloading.

## Run Locally or Host on GitHub Pages

No build step, bundler, or `npm install` is required:

1. Open `index.html` directly in any desktop or mobile browser (works offline over `file://`), or
2. Push this folder to a public GitHub repository and enable **Settings → Pages → Deploy from branch (`main` / root)**.

### One-Command GitHub Publish (via GitHub CLI)

```bash
cd myeras-photo-formatter
git init
git add .
git commit -m "Initial release: offline MyERAS 375x525 150-DPI JPEG formatter"
gh repo create myeras-photo-formatter --public --source=. --remote=origin --push
```

## Need a Residency Headshot First?

If you already have a studio portrait, use this free formatter directly. If you only have a phone selfie between clinical rotations, we built this utility as part of **[Lapelly](https://lapelly.com/)**:

- **[ERAS & Medical Residency Headshots](https://lapelly.com/headshot-set/eras/)** — Generate 20 studio-lit residency portraits in dark interview suits and clinical white coats from one phone selfie (preview 4 free samples first with no sign-up; one-time unlock, zero subscriptions).
- **[Physician, Clinician & Therapist Headshots](https://lapelly.com/headshot-set/doctor/)** — Hospital directory, Zocdoc, and private-practice portraits.
- **[LinkedIn Headshot Circular Crop Previewer](https://lapelly.com/linkedin-headshots/)** — Free browser-local tester for 160 px / 64 px / 32 px circular masks across Light and Dark cards.

## License

MIT License — Copyright (c) 2026 Jindong Chen ([Lapelly](https://lapelly.com/)).
