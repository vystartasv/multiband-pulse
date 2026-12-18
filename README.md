# MultiBand Pulse 2.0

[Open MultiBand Pulse](https://vystartasv.github.io/multiband-pulse/) on a phone or desktop. This experimental, installable web app plays audio pulses for radio-controlled watches. The language menu supports English, Turkish, German, Japanese, Simplified and Traditional Chinese, French, Spanish, Italian, Korean, Polish, Dutch, Portuguese, Lithuanian, Ukrainian, Romanian and Czech. The browser language and time zone provide initial suggestions. Unsupported zones default to UTC.

Independent simulator. Not affiliated with or endorsed by Casio. CASIO and G-SHOCK are trademarks of Casio Computer Co., Ltd.

## Watch controls

Settings → Watch model switches the case and dial. The GW-M5610U has a red-trimmed square face, the GW-5000U has a muted square face, and the GW-6900 has a round case with three indicators for hours, minutes and seconds. Its front G button activates the backlight. Profiles store the model and color theme together. ADJUST opens settings, MODE cycles Classic, Negative and Tactical, LIGHT illuminates the LCD for two seconds, and RECEIVE toggles playback. These shortcuts control the app. See Setup & troubleshooting for placement and the Casio manual for the selected GW-M5610U, GW-5000U or GW-6900.

Choose 3, 5 or 10 minutes. The bezel tracks elapsed playback. Battery saver reduces screen updates while audio scheduling continues. Confirm a session manually in history after checking the physical watch. RCVD reflects those confirmations for the selected model, city and station on the current device date.

## Try a sync

1. Enable automatic device time. The optional clock check compares the device with the HTTP Date header from GitHub Pages. This is a rough network estimate and never adjusts the time.
2. Match your watch's home city or select a station manually. The Istanbul preset assumes ATH with DST on. UTC offsets change the display only.
3. Use a speaker at low volume, away from ears. Disconnect headphones. The five-second audible test checks playback only. The two-second calibration test plays the selected audio frequency.
4. Start manual reception on the watch. For the GW-M5610U hold D for two seconds. Place the 12 o'clock edge near the speaker, start sync and leave the page open for the selected duration.
5. Check RCVD on the watch. If needed, try another frequency or position. Save a working combination under a watch name. Saving the same name updates that profile.

The app uses Web Audio at a fraction of the station frequency. Coupling depends on the device and speaker. A browser sample rate check cannot verify a magnetic signal or reception. The timer cannot detect reception. Profiles, language and the last 20 sessions are local to the browser.

## Signal coverage

| Station | Carrier | Simulation |
| --- | --- | --- |
| [DCF77](https://www.ptb.de/cms/fileadmin/internet/fachabteilungen/abteilung_4/4.4_zeit_und_frequenz/pdf/dcf77.pdf) | 77.5 kHz | German civil time, parity and change announcement |
| [MSF](https://www.npl.co.uk/getattachment/2afd4c3b-fc8d-486c-b2b9-fc9a5a66394c/msf-time-date-code-2019.pdf) | 60 kHz | UK civil time and clock change warning |
| [WWVB](https://www.nist.gov/pml/time-and-frequency-division/time-distribution/radio-station-wwvb) | 60 kHz | US legacy AM time code |
| [JJY](https://jjy.nict.go.jp/jjy/trans/index-e.html) | 40 and 60 kHz | Japanese time, ordinary frames during station ID minutes |
| [BPC](https://en.wikipedia.org/wiki/BPC_(time_signal)) | 68.5 kHz | Experimental Chinese time code, three 20-second frames |

Ordinary 60-second minutes only. DUT1 is zero where applicable. No weather data, outage notices or leap-second announcements. Automatic station selection uses preset mappings and can be overridden. See the [Casio module 3495 guide](https://support.casio.com/global/en/wat/manual/3495_en/UQIDSYuhrtplhk.html).

## Development

Use Node 22 and run `node --test`. Serve the directory over localhost or HTTPS. No build step is required. Update the cache version in `sw.js` when changing offline assets. Pushes to main run tests and deploy the static files through GitHub Actions.
