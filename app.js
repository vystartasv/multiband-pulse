// DCF77 PULSE — Pure Static PWA (GitHub Pages ready, zero backend required)
(() => {
  'use strict';

  const txBadge = document.getElementById('txBadge');
  const badgeText = document.getElementById('badgeText');
  const presetChip = document.getElementById('presetChip');
  const clockChip = document.getElementById('clockChip');
  const freqReadout = document.getElementById('freqReadout');
  const casioPod = document.querySelector('.casio-pod');
  const dstFlag = document.getElementById('dstFlag');
  const rcvdFlag = document.getElementById('rcvdFlag');
  const dayStr = document.getElementById('dayStr');
  const dateStr = document.getElementById('dateStr');
  const cityCode = document.getElementById('cityCode');
  const timeHMS = document.getElementById('timeHMS');
  const timeSec = document.getElementById('timeSec');
  const secProgressLabel = document.getElementById('secProgressLabel');
  const spectrum = document.getElementById('spectrum');
  const secNum = document.getElementById('secNum');
  const bitLabel = document.getElementById('bitLabel');
  const bitStrip = document.getElementById('bitStrip');
  const toggleBtn = document.getElementById('toggleBtn');
  const btnText = document.getElementById('btnText');
  const presetSelect = document.getElementById('presetSelect');
  const customOffsetWrap = document.getElementById('customOffsetWrap');
  const customOffset = document.getElementById('customOffset');
  const carrierSeg = document.getElementById('carrierSeg');
  const audibleToggle = document.getElementById('audibleToggle');

  let selectedFreq = 15500;
  let selectedLabel = 'STANDARD';
  let transmitting = false;
  let audioCtx = null;
  let osc = null;
  let gain = null;
  let wakeLock = null;
  let txTimer = null;
  let lastSecond = -1;
  let currentFrame = [];

  const specBars = [];
  for (let i = 0; i < 12; i++) {
    const b = document.createElement('span');
    b.className = 'spec-bar';
    spectrum.appendChild(b);
    specBars.push(b);
  }

  const bitCells = [];
  for (let r = 0; r < 2; r++) {
    const row = document.createElement('div');
    row.className = 'bit-row';
    for (let c = 0; c < 30; c++) {
      const idx = r * 30 + c;
      const cell = document.createElement('span');
      cell.className = 'bit-cell';
      cell.title = `Second ${idx}`;
      row.appendChild(cell);
      bitCells.push(cell);
    }
    bitStrip.appendChild(row);
  }

  function getBerlinParts(date) {
    const dtf = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
      hour12: false,
      timeZoneName: 'shortOffset'
    });
    const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
    const weekdayMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    return {
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour: Number(parts.hour === '24' ? 0 : parts.hour),
      minute: Number(parts.minute),
      second: Number(parts.second),
      weekday: weekdayMap[parts.weekday] || 1,
      isDST: parts.timeZoneName === 'GMT+2'
    };
  }

  function getTargetDate(utcNow) {
    if (presetSelect.value === 'custom') {
      return new Date(utcNow.getTime() + Number(customOffset.value || 0) * 3600_000);
    }
    return utcNow;
  }

  function writeBCD(bits, start, value, len) {
    let v = value;
    for (let i = 0; i < len; i++) {
      bits[start + i] = v & 1;
      v >>= 1;
    }
  }

  function evenParity(bits, start, end) {
    let ones = 0;
    for (let i = start; i <= end; i++) ones += bits[i] ? 1 : 0;
    return ones % 2;
  }

  function encodeDCF77Frame(targetUtcDate) {
    const nextMin = new Date(targetUtcDate.getTime() + 60_000);
    const t = getBerlinParts(nextMin);
    const bits = new Array(60).fill(0);
    bits[0] = 0;
    bits[17] = t.isDST ? 1 : 0;
    bits[18] = t.isDST ? 0 : 1;
    bits[20] = 1;
    writeBCD(bits, 21, t.minute, 7);
    bits[28] = evenParity(bits, 21, 27);
    writeBCD(bits, 29, t.hour, 6);
    bits[35] = evenParity(bits, 29, 34);
    writeBCD(bits, 36, t.day, 6);
    writeBCD(bits, 42, t.weekday, 3);
    writeBCD(bits, 45, t.month, 5);
    writeBCD(bits, 50, t.year % 100, 8);
    bits[58] = evenParity(bits, 36, 57);
    bits[59] = -1;
    return bits;
  }

  function updateModeLabel() {
    freqReadout.textContent = audibleToggle.checked ? 'TEST SOUND' : selectedLabel;
  }

  function updateUI() {
    const now = new Date();
    const mode = presetSelect.value;
    let displayDate = now;
    let tz = 'Europe/Berlin';
    if (mode === 'istanbul') {
      tz = 'Europe/Istanbul';
      presetChip.textContent = 'ATH · DST ON';
      clockChip.textContent = 'UTC+3 · AUTO';
      cityCode.textContent = 'ATH · +03:00';
      dstFlag.classList.add('on');
    } else if (mode === 'berlin') {
      tz = 'Europe/Berlin';
      presetChip.textContent = 'BER · AUTO';
      clockChip.textContent = 'CET/CEST · AUTO';
      cityCode.textContent = 'BER · CET/CEST';
      dstFlag.classList.toggle('on', getBerlinParts(now).isDST);
    } else {
      const hrs = Number(customOffset.value || 0);
      displayDate = new Date(now.getTime() + hrs * 3600_000);
      presetChip.textContent = `OFFSET ${hrs >= 0 ? '+' : ''}${hrs}H`;
      clockChip.textContent = 'CUSTOM';
      cityCode.textContent = `UTC ${hrs >= 0 ? '+' : ''}${hrs}H`;
      dstFlag.classList.remove('on');
    }

    const dtf = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    const p = Object.fromEntries(dtf.formatToParts(displayDate).map((x) => [x.type, x.value]));
    const sec = Number(p.second);
    dayStr.textContent = p.weekday.toUpperCase();
    dateStr.textContent = `${p.month}-${p.day}`;
    timeHMS.textContent = `${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
    timeSec.textContent = p.second;
    secProgressLabel.textContent = `SYNC ${p.second} / 59s`;

    if (currentFrame.length === 0 || (sec === 0 && lastSecond !== 0)) {
      currentFrame = encodeDCF77Frame(getTargetDate(now));
    }

    secNum.textContent = p.second;
    const b = currentFrame[sec];
    bitLabel.textContent = !transmitting
      ? 'WAITING'
      : b === -1
        ? 'SYNC MARK'
        : b === 1 ? 'PULSE · LONG' : 'PULSE · SHORT';

    for (let i = 0; i < 60; i++) {
      const cell = bitCells[i];
      cell.className = 'bit-cell';
      if (currentFrame[i] === -1) cell.classList.add('marker');
      else if (currentFrame[i] === 1) cell.classList.add('one');
      if (i < sec) cell.classList.add(transmitting ? 'live-done' : 'done');
      if (i === sec) cell.classList.add('active');
    }

    for (let i = 0; i < specBars.length; i++) {
      const d = Math.abs(i - 5.5);
      const h = transmitting
        ? 4 + Math.round((Math.sin(now.getTime() / 160 + i * 0.7) * 0.5 + 0.5) * (10 - d * 0.8))
        : 3 + Math.max(0, 6 - Math.round(d));
      specBars[i].style.height = `${h}px`;
      specBars[i].className = `spec-bar ${transmitting ? 'live' : (d < 3.5 ? 'on' : '')}`;
    }

    lastSecond = sec;
  }

  function schedulePulse(bitValue) {
    if (!transmitting || !audioCtx || !gain) return;
    const t0 = audioCtx.currentTime;
    gain.gain.cancelScheduledValues(t0);
    if (bitValue === -1) {
      gain.gain.setValueAtTime(1.0, t0);
      return;
    }
    gain.gain.setValueAtTime(0.15, t0);
    gain.gain.setValueAtTime(1.0, t0 + (bitValue === 1 ? 0.2 : 0.1));
  }

  function tickTx() {
    if (!transmitting) return;
    const now = new Date();
    const sec = now.getSeconds();
    if (sec === 0 || currentFrame.length === 0) currentFrame = encodeDCF77Frame(getTargetDate(now));
    schedulePulse(currentFrame[sec]);
    txTimer = setTimeout(tickTx, Math.max(50, 1000 - now.getMilliseconds() + 2));
  }

  async function startTx() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
    await audioCtx.resume();
    osc = audioCtx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = audibleToggle.checked ? 775 : selectedFreq;
    gain = audioCtx.createGain();
    gain.gain.value = 1.0;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    transmitting = true;
    try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (_) {}
    const cls = audibleToggle.checked ? 'preview' : 'live';
    txBadge.className = `status-pill ${cls}`;
    badgeText.textContent = audibleToggle.checked ? 'TEST' : 'SYNCING';
    casioPod.classList.add('live');
    rcvdFlag.classList.add('rcvd-live');
    toggleBtn.classList.add('active');
    btnText.textContent = 'STOP SYNC';
    tickTx();
  }

  function stopTx() {
    transmitting = false;
    clearTimeout(txTimer);
    if (osc) { try { osc.stop(); } catch (_) {} osc.disconnect(); osc = null; }
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
    if (wakeLock) { try { wakeLock.release(); } catch (_) {} wakeLock = null; }
    txBadge.className = 'status-pill';
    badgeText.textContent = 'READY';
    casioPod.classList.remove('live');
    rcvdFlag.classList.remove('rcvd-live');
    toggleBtn.classList.remove('active');
    btnText.textContent = 'START SYNC';
  }

  toggleBtn.addEventListener('click', () => (transmitting ? stopTx() : startTx()));
  presetSelect.addEventListener('change', () => {
    customOffsetWrap.hidden = presetSelect.value !== 'custom';
    currentFrame = encodeDCF77Frame(getTargetDate(new Date()));
    updateUI();
  });
  customOffset.addEventListener('input', () => {
    currentFrame = encodeDCF77Frame(getTargetDate(new Date()));
    updateUI();
  });
  carrierSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-freq]');
    if (!btn) return;
    selectedFreq = Number(btn.dataset.freq);
    selectedLabel = btn.dataset.label || 'STANDARD';
    carrierSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('selected', b === btn));
    if (osc && !audibleToggle.checked) osc.frequency.value = selectedFreq;
    updateModeLabel();
  });
  audibleToggle.addEventListener('change', () => {
    if (osc) osc.frequency.value = audibleToggle.checked ? 775 : selectedFreq;
    updateModeLabel();
    if (transmitting) {
      const cls = audibleToggle.checked ? 'preview' : 'live';
      txBadge.className = `status-pill ${cls}`;
      badgeText.textContent = audibleToggle.checked ? 'TEST' : 'SYNCING';
    }
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  updateModeLabel();
  updateUI();
  setInterval(updateUI, 150);
})();
