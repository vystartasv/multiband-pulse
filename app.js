import { encodeDCF77Frame, getBerlinParts, schedulePulse } from './signal.mjs';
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
  let frameMinute = -1;
  let nextPulse;
  const error = document.getElementById('error');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
      tz = 'UTC';
      const hrs = customOffset.validity.valid ? customOffset.valueAsNumber : 0;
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

    const minute = Math.floor(now.getTime() / 60000);
    if (minute !== frameMinute) {
      frameMinute = minute;
      currentFrame = encodeDCF77Frame(now);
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
      const h = transmitting && !reducedMotion.matches
        ? 4 + Math.round((Math.sin(now.getTime() / 160 + i * 0.7) * 0.5 + 0.5) * (10 - d * 0.8))
        : 3 + Math.max(0, 6 - Math.round(d));
      specBars[i].style.height = `${h}px`;
      specBars[i].className = `spec-bar ${transmitting ? 'live' : (d < 3.5 ? 'on' : '')}`;
    }

  }

  function tickTx() {
    if (!transmitting) return;
    const now = Date.now();
    // Queue ahead on the audio clock. Never replay a late pulse mid-second.
    if (nextPulse < now || nextPulse > now + 2600) {
      gain.gain.cancelScheduledValues(audioCtx.currentTime);
      gain.gain.setValueAtTime(1, audioCtx.currentTime);
      nextPulse = Math.ceil((now + 50) / 1000) * 1000;
    }
    while (nextPulse <= now + 1500) {
      const bit = encodeDCF77Frame(new Date(nextPulse))[nextPulse / 1000 % 60];
      schedulePulse(gain.gain, audioCtx.currentTime + (nextPulse - now) / 1000, bit);
      nextPulse += 1000;
    }
    txTimer = setTimeout(tickTx, 250);
  }

  async function requestScreen() {
    const ctx = audioCtx;
    if (!navigator.wakeLock || wakeLock || !transmitting) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (ctx !== audioCtx || wakeLock) return await lock.release();
      wakeLock = lock;
      lock.onrelease = () => { if (wakeLock === lock) wakeLock = null; };
    } catch {
      // Audio can continue without a screen lock.
    }
  }

  function audioFailed() {
    stopTx();
    error.textContent = 'Audio unavailable or interrupted. Check browser audio permissions and try again.';
  }

  async function startTx() {
    error.textContent = '';
    toggleBtn.disabled = true;
    btnText.textContent = 'STARTING…';
    let ctx;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      ctx = new Audio();
      audioCtx = ctx;
      // Some browsers leave resume pending when playback is blocked.
      const timeout = setTimeout(() => {
        if (ctx === audioCtx && !transmitting) audioFailed();
      }, 5000);
      try {
        await ctx.resume();
      } finally {
        clearTimeout(timeout);
      }
      if (ctx !== audioCtx) return;
      if (ctx.state !== 'running') return audioFailed();
      ctx.onstatechange = () => {
        if (ctx === audioCtx && ctx.state !== 'running') audioFailed();
      };
      osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = audibleToggle.checked ? 775 : selectedFreq;
      gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      transmitting = true;
      nextPulse = 0;
      tickTx();
      requestScreen();
      txBadge.className = audibleToggle.checked ? 'status-pill preview' : 'status-pill live';
      badgeText.textContent = audibleToggle.checked ? 'TEST' : 'SYNCING';
      casioPod.classList.add('live');
      rcvdFlag.classList.add('rcvd-live');
      toggleBtn.classList.add('active');
      btnText.textContent = 'STOP SYNC';
      toggleBtn.disabled = false;
    } catch {
      if (!ctx || ctx === audioCtx) audioFailed();
    }
  }

  function stopTx() {
    transmitting = false;
    clearTimeout(txTimer);
    if (osc) { try { osc.stop(); } catch (_) {} osc.disconnect(); osc = null; }
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    txBadge.className = 'status-pill';
    badgeText.textContent = 'READY';
    casioPod.classList.remove('live');
    rcvdFlag.classList.remove('rcvd-live');
    toggleBtn.classList.remove('active');
    btnText.textContent = 'START SYNC';
    updateOffset();
  }

  toggleBtn.addEventListener('click', () => (transmitting ? stopTx() : startTx()));
  function updateOffset() {
    const custom = presetSelect.value === 'custom';
    customOffsetWrap.hidden = !custom;
    customOffset.disabled = !custom;
    const invalid = custom && !customOffset.validity.valid;
    customOffset.setAttribute('aria-invalid', String(invalid));
    document.getElementById('offsetError').hidden = !invalid;
    toggleBtn.disabled = !transmitting && (invalid || !!audioCtx);
    updateUI();
  }
  presetSelect.addEventListener('change', updateOffset);
  customOffset.addEventListener('input', updateOffset);
  window.addEventListener('pagehide', stopTx);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) requestScreen();
  });
  carrierSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-freq]');
    if (!btn) return;
    selectedFreq = Number(btn.dataset.freq);
    selectedLabel = btn.dataset.label || 'STANDARD';
    carrierSeg.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('selected', b === btn);
      b.setAttribute('aria-pressed', String(b === btn));
    });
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
  updateOffset();
  setInterval(updateUI, 150);
})();
