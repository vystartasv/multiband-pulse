# DCF77 PULSE — Static PWA (GitHub Pages)

[Open DCF77 Pulse](https://vystartasv.github.io/dcf77-pulse/)

The experimental Web Audio transmitter uses your device clock. Check that automatic time is enabled and keep the app in the foreground. Speaker hardware and watch placement affect reception. Verify success on the watch. The TX indicator only shows audio output.

All display presets send the same DCF77 time. The encoder announces the following Berlin minute using binary-coded decimal, parity and the CET/CEST change announcement. Custom offsets show whole hours from UTC−12 to UTC+14. Leap seconds and weather data are unsupported.

Run `node --test` with Node 22 to check the frames and pulse durations. Bump the cache version in `sw.js` when changing offline assets.

## Deploy to GitHub Pages
1. Push this folder to a GitHub repo (`main` branch).
2. Open **Settings → Pages → Source** and choose **GitHub Actions** (the included `.github/workflows/pages.yml` deploys automatically).
3. Open `https://vystartasv.github.io/dcf77-pulse/` on your phone and tap **Add to Home Screen**.

## Watch Setup (Istanbul)
- Home City: **`ATH`**, DST: **`ON`** (UTC+3 year-round with DCF77 enabled)
- Hold **D** (bottom-right) for 2s until `RCVD` flashes, then hold the watch's **12 o'clock** side near the speaker.
