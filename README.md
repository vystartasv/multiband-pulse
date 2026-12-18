# DCF77 PULSE — Static PWA (GitHub Pages)

**Experimental.** The current encoder writes binary values instead of binary-coded decimal, so the transmitted time and date can be incorrect.

Zero-backend, zero-build-step static PWA that emulates **DCF77 (77.5 kHz)** via Web Audio API sub-harmonics for **Casio G-Shock GW-M5610U (Module 3495)**.

## Deploy to GitHub Pages
1. Push this folder to a GitHub repo (`main` branch).
2. Open **Settings → Pages → Source** and choose **GitHub Actions** (the included `.github/workflows/pages.yml` deploys automatically).
3. Open `https://vystartasv.github.io/dcf77-pulse/` on your phone and tap **Add to Home Screen**.

## Watch Setup (Istanbul)
- Home City: **`ATH`**, DST: **`ON`** (UTC+3 year-round with DCF77 enabled)
- Hold **D** (bottom-right) for 2s until `RCVD` flashes, then hold the watch's **12 o'clock** side near the speaker.
