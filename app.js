import { cities, stations, audioFrequencies, frame, schedule } from './bands.mjs';
import { labels } from './lang.mjs';

const $ = id => document.getElementById(id);
const set = (id, value) => {
  if ($(id).textContent !== value) $(id).textContent = value;
};
const t = key => labels[key][$('lang').value === 'tr' ? 1 : 0];
const city = $('city'), station = $('station'), trim = $('trim'), offset = $('offset');
const tones = [...$('tones').children];
const band = () => station.value || cities[city.value][1];
const frequency = () => audioFrequencies(band())[tone] + Number(trim.value);
const pad = n => String(n).padStart(2, '0');
const storageKey = 'multiband-pulse-v1';
let tone = 1, session, finished = false, storageError = false;
let data = { profiles: [], history: [], language: 'en' };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved?.profiles) && Array.isArray(saved.history)) data = saved;
} catch { storageError = true; }
function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(data)); }
  catch { storageError = true; set('error', t('storage')); }
}

for (const [code, [zone]] of Object.entries(cities)) {
  city.add(new Option(code.includes('·') || code === 'UTC' ? code : code + ' · ' + zone.split('/').pop().replaceAll('_',' '), code));
}
for (const [key, [hz,, country]] of Object.entries(stations)) station.add(new Option(key + ' · ' + country, key));
$('lang').value = data.language === 'tr' ? 'tr' : 'en';

const cells = Array.from({length: 60}, (_, i) => {
  if (i % 30 === 0) $('bitStrip').append(document.createElement('div'));
  const row = $('bitStrip').lastChild;
  row.className = 'bit-row';
  const cell = document.createElement('span');
  row.append(cell);
  return cell;
});
const bars = Array.from({length: 12}, () => $('spectrum').appendChild(document.createElement('span')));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let formatter, displayFrame, minute;
function configure() {
  offset.disabled = city.value !== 'UTC' || !!session;
  $('offsetWrap').hidden = city.value !== 'UTC';
  formatter = new Intl.DateTimeFormat($('lang').value === 'tr' ? 'tr-TR' : 'en-GB', {
    timeZone: cities[city.value][0], hourCycle: 'h23', hour:'2-digit', minute:'2-digit',
    second:'2-digit', weekday:'short', month:'2-digit', day:'2-digit', timeZoneName:'shortOffset'
  });
  minute = null;
  const invalid = !trim.validity.valid || !offset.validity.valid;
  $('toggleBtn').disabled = !session && invalid;
  $('save').disabled = $('probe').disabled = !!session || invalid;
  set('error', invalid ? t('bad') : storageError ? t('storage') : '');
  audioFrequencies(band()).forEach((hz, i) => {
    tones[i].textContent = Math.round(hz) + ' Hz';
    tones[i].classList.toggle('selected', i === tone);
    tones[i].setAttribute('aria-pressed', i === tone);
  });
  set('presetChip', band() + ' · ' + stations[band()][0] / 1000 + ' kHz');
  set('clockChip', city.value.includes('·') ? t('ath') : city.value);
  set('stationName', stations[band()][2] + ' · ' + band());
  set('dstFlag', station.value ? t('manual') : 'AUTO');
  set('freqReadout', ($('audible').checked && session?.mode !== 'probe' ? 775 : Math.round(frequency())) + ' Hz');
  set('badgeText', t(!session ? 'ready' : session.mode === 'sync' ? 'live' : 'testing'));
  $('txBadge').className = 'status-pill ' + (!session ? '' : session.mode === 'sync' ? 'live' : 'preview');
  $('toggleBtn').classList.toggle('active', !!session);
  $('rcvdFlag').classList.toggle('rcvd-live', !!session);
  document.querySelector('.casio-pod').classList.toggle('live', !!session);
  set('btnText', t(session ? 'stop' : $('audible').checked ? 'play' : 'start'));
  set('guide', t(session ? session.mode === 'sync' ? 'active' : 'testing' : finished ? 'ended' : 'idle'));
  for (const el of [city,station,trim,...tones,$('audible'),$('lang'),$('name'),...$('profiles').querySelectorAll('button')]) el.disabled = !!session;
  render();
}

function render() {
  const now = Date.now();
  const custom = city.value === 'UTC';
  const hours = custom && offset.validity.valid ? Number(offset.value) : 0;
  const parts = Object.fromEntries(formatter.formatToParts(now + hours * 3600000).map(p => [p.type,p.value]));
  set('dayStr', parts.weekday.toUpperCase());
  set('dateStr', parts.month + '-' + parts.day);
  set('timeHMS', parts.hour + ':' + parts.minute);
  set('timeSec', parts.second);
  set('cityCode', custom ? 'UTC' + (hours >= 0 ? '+' : '') + hours : parts.timeZoneName);
  set('secNum', parts.second);
  const sec = Number(parts.second);
  if (minute !== Math.floor(now / 60000)) {
    minute = Math.floor(now / 60000);
    displayFrame = frame(band(), now);
  }
  const remaining = session?.end ? Math.max(0, Math.ceil((session.end - performance.now()) / 1000)) : 0;
  set('secProgressLabel', session ? pad(Math.floor(remaining / 60)) + ':' + pad(remaining % 60) : parts.second + ' / 59');
  const duration = events => Math.round((events[1]?.[0] || 0) * 1000);
  set('bitLabel', session?.mode === 'sync' ? duration(displayFrame[sec]) + ' ms' : t(session ? 'testing' : 'wait'));
  cells.forEach((cell,i) => {
    const ms = duration(displayFrame[i]);
    cell.className = ['bit-cell', !ms ? 'marker' : ms >= 200 ? 'one' : '', i === sec ? 'active' : i < sec ? session ? 'live-done' : 'done' : ''].join(' ');
  });
  bars.forEach((bar,i) => {
    bar.className = 'spec-bar ' + (session ? 'live' : 'on');
    bar.style.height = (session && !reduced.matches ? 8 + 5*Math.sin(now/160+i*.7) : 9-Math.abs(i-5.5)) + 'px';
  });
}

function tick(s) {
  if (s !== session) return;
  if (performance.now() >= s.end) return stop(true);
  const now = Date.now();
  if (s.next < now || s.next > now + 2600) {
    s.param.cancelScheduledValues(s.ctx.currentTime);
    s.param.setValueAtTime(1, s.ctx.currentTime);
    s.next = Math.ceil((now + 50) / 1000) * 1000;
  }
  while (s.next <= now + 1500) {
    const events = frame(band(), s.next)[s.next / 1000 % 60];
    schedule(s.param, events, s.ctx.currentTime + (s.next - now) / 1000);
    s.next += 1000;
  }
  s.timer = setTimeout(() => tick(s), 250);
}

async function screenLock(s) {
  if (!s || s.lock || !navigator.wakeLock || document.hidden) return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (session !== s || s.lock) return await lock.release();
    s.lock = lock;
    lock.onrelease = () => { if (s.lock === lock) s.lock = null; };
  } catch { /* Screen locks are optional. */ }
}

function stop(complete = false, problem) {
  const s = session;
  if (!s) return;
  session = null;
  clearTimeout(s.timer);
  s.lock?.release().catch(() => {});
  s.ctx?.close().catch(() => {});
  finished = complete && s.mode === 'sync';
  if (s.mode === 'sync' && s.end) {
    data.history.unshift({ at:s.at, name:$('name').value.trim(), station:band(), hz:Math.round(frequency()), complete });
    data.history.length = Math.min(20, data.history.length);
    persist();
    lists();
  }
  configure();
  if (problem) set('error', t(problem));
}

async function start(mode) {
  if (session || !trim.validity.valid || !offset.validity.valid) return;
  const s = session = { mode, next:0 };
  finished = false;
  configure();
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    const ctx = s.ctx = new Audio();
    s.timer = setTimeout(() => stop(false, 'failure'), 5000);
    await ctx.resume();
    if (s !== session) return;
    clearTimeout(s.timer);
    if (ctx.state !== 'running') return stop(false, 'failure');
    ctx.onstatechange = () => {
      if (s === session && ctx.state !== 'running') stop(false, 'failure');
    };
    const hz = mode === 'test' ? 775 : frequency();
    set('capability', t('output') + ' · ' + ctx.sampleRate + ' Hz / ' + Math.round(hz) + ' Hz');
    if (hz >= ctx.sampleRate / 2) return stop(false, 'unsupported');
    const osc = ctx.createOscillator();
    osc.type = mode === 'test' ? 'sine' : 'square';
    osc.frequency.value = hz;
    const gain = ctx.createGain();
    s.param = gain.gain;
    s.param.value = mode === 'test' ? .05 : mode === 'probe' ? .15 : 1;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const seconds = mode === 'sync' ? 180 : mode === 'test' ? 5 : 2;
    s.at = Date.now();
    s.end = performance.now() + seconds * 1000;
    osc.onended = () => { if (s === session) stop(true); };
    osc.start();
    osc.stop(ctx.currentTime + seconds);
    if (mode === 'sync') {
      tick(s);
      screenLock(s);
    }
    render();
  } catch { if (session === s) stop(false, 'failure'); }
}

function button(text, click) {
  const el = document.createElement('button');
  el.textContent = text;
  el.onclick = click;
  return el;
}
function lists() {
  $('profiles').replaceChildren();
  data.profiles.forEach((p,i) => {
    const row = document.createElement('div');
    row.append(button(p.name, () => {
      city.value = p.city;
      station.value = p.station;
      offset.value = p.offset;
      trim.value = p.trim;
      tone = p.tone;
      $('name').value = p.name;
      $('audible').checked = false;
      finished = false;
      configure();
      city.focus();
    }), button(t('remove'), () => {
      data.profiles.splice(i,1);
      persist();
      lists();
    }));
    $('profiles').append(row);
  });
  $('history').replaceChildren();
  for (const h of data.history) {
    const li = document.createElement('li');
    li.textContent = [new Date(h.at).toLocaleString(document.documentElement.lang), h.name, h.station, h.hz + ' Hz', t(h.complete ? 'completed' : 'stopped')].filter(Boolean).join(' · ');
    $('history').append(li);
  }
  $('clear').disabled = !data.history.length;
}

$('save').onclick = () => {
  const name = $('name').value.trim() || city.value + ' · ' + band();
  data.profiles = data.profiles.filter(p => p.name !== name);
  data.profiles.unshift({ name, city:city.value, station:station.value, tone, trim:trim.value, offset:offset.value });
  $('name').value = name;
  persist();
  lists();
};
$('clear').onclick = () => { data.history = []; persist(); lists(); configure(); };
$('check').onclick = async () => {
  $('check').disabled = true;
  set('accuracy','…');
  try {
    const start = Date.now();
    const response = await fetch('./?clock=' + start, {method:'HEAD', cache:'no-store', signal:AbortSignal.timeout(6000)});
    const end = Date.now();
    const server = Date.parse(response.headers.get('Date'));
    if (!response.ok || !Number.isFinite(server)) throw Error();
    const diff = ((start + end)/2 - server - 500)/1000;
    set('accuracy', t('accuracy') + ' ' + diff.toFixed(1) + ' s (±' + ((end-start)/2000 + .5).toFixed(1) + ' s)');
  } catch { set('accuracy', t('offline')); }
  finally { $('check').disabled = false; }
};
function translate() {
  document.documentElement.lang = $('lang').value;
  document.querySelectorAll('[data-t]').forEach(el => el.textContent = t(el.dataset.t));
  set('capability','');
  set('accuracy','');
  lists();
  configure();
}
$('lang').onchange = () => { data.language = $('lang').value; persist(); translate(); };
for (const el of [city,station,trim,offset,$('audible')]) el.oninput = () => { finished = false; configure(); };
tones.forEach((el,i) => el.onclick = () => { tone = i; configure(); });
$('toggleBtn').onclick = () => session ? stop() : start($('audible').checked ? 'test' : 'sync');
$('probe').onclick = () => start('probe');
window.addEventListener('pagehide', () => stop());
document.addEventListener('visibilitychange', () => { if (session?.mode === 'sync') screenLock(session); });
translate();
setInterval(render, 250);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
