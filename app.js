import { cities, stations, audioFrequencies, frame, schedule } from './bands.mjs';
import { labels } from './lang.mjs';

const $ = id => document.getElementById(id);
const set = (id, value) => {
  if ($(id).textContent !== value) $(id).textContent = value;
};
import { extra } from './extra.mjs';
import { languages, models, cityFor, languageFor } from './preferences.mjs';
const strings = {...labels, ...extra};
const t = key => strings[key][$('lang').selectedIndex];
const deviceCity = cityFor(Intl.DateTimeFormat().resolvedOptions().timeZone, cities);
let minutes = 3;
const durations = [...$('minutes').children];
const watch = $('watch');
const city = $('city'), station = $('station'), trim = $('trim'), offset = $('offset');
const tones = [...$('tones').children];
const band = () => station.value || cities[city.value][1];
const frequency = () => audioFrequencies(band())[tone] + Number(trim.value);
const pad = n => String(n).padStart(2, '0');
const storageKey = 'multiband-pulse-v1';
let tone = 1, session, finished = false, storageError = false;
let data = { profiles: [], history: [], language: null };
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
for (const [tag,name] of Object.entries(languages)) $('lang').add(new Option(name,tag));
for (const name of Object.keys(models)) $('model').add(new Option(name,name));
$('lang').value = Object.hasOwn(languages,data.language) ? data.language : languageFor(navigator.languages);
function restore(p) {
  city.value = Object.hasOwn(cities,p.city) ? p.city : deviceCity;
  station.value = Object.hasOwn(stations,p.station) ? p.station : '';
  $('face').value = ['classic','negative','tactical'].includes(p.face) ? p.face : 'classic';
  $('model').value = Object.hasOwn(models,p.model) ? p.model : 'GW-M5610U';
  minutes = [3,5,10].includes(p.minutes) ? p.minutes : 3;
  tone = [0,1,2].includes(p.tone) ? p.tone : 1;
  trim.value = p.trim ?? 0;
  offset.value = p.offset ?? 0;
}
function settings() {
  return {city:city.value, station:station.value, face:$('face').value, model:$('model').value,
    minutes, tone, trim:trim.value, offset:offset.value};
}
restore(data.settings || {});
$('eco').checked = !!data.eco;

const cells = Array.from({length: 60}, (_, i) => {
  if (i % 30 === 0) $('bitStrip').append(document.createElement('div'));
  const row = $('bitStrip').lastChild;
  row.className = 'bit-row';
  const cell = document.createElement('span');
  row.append(cell);
  return cell;
});
let formatter, displayFrame, minute, today;
function configure() {
  today = new Date().toDateString();
  offset.disabled = city.value !== 'UTC' || !!session;
  $('offsetWrap').hidden = city.value !== 'UTC';
  formatter = new Intl.DateTimeFormat('en-GB', {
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
  set('presetChip', stations[band()][0] / 1000 + ' kHz');
  set('stationName', stations[band()][2] + ' · ' + band());
  const moduleId = models[$('model').value];
  set('module', $('model').value + ' · ' + moduleId + ' ↗');
  $('module').href = 'https://www.casio.com/content/dam/casio/global/support/manuals/watches/pdf/' +
    moduleId.slice(0,2) + '/' + moduleId + '/qw' + moduleId + '_EN.pdf';
  watch.dataset.model = $('model').value;
  watch.dataset.face = $('face').value;
  $('rcvdFlag').classList.toggle('on', data.history.some(h => h.received && h.model === $('model').value &&
    h.city === city.value && h.station === band() && new Date(h.at).toDateString() === new Date().toDateString()));
  durations.forEach(el => el.setAttribute('aria-pressed', Number(el.textContent) === minutes));
  $('detect').textContent = t('detect') + ' · ' + deviceCity;
  const zone = cities[city.value][0];
  const year = new Date().getFullYear();
  const utcOffset = ms => {
    const p = Object.fromEntries(formatter.formatToParts(ms).map(x => [x.type,x.value]));
    return Number(p.timeZoneName.replace('GMT','').split(':')[0]);
  };
  $('dstFlag').classList.toggle('on',zone === 'Europe/Istanbul' || utcOffset(Date.now()) >
    Math.min(utcOffset(Date.UTC(year,0,1)), utcOffset(Date.UTC(year,6,1))));
  set('freqReadout', ($('audible').checked && session?.mode !== 'probe' ? 775 : Math.round(frequency())) + ' Hz');
  set('badgeText', t(!session ? 'ready' : session.mode === 'sync' ? 'live' : 'testing'));
  $('txBadge').className = 'status-pill ' + (!session ? '' : session.mode === 'sync' ? 'live' : 'preview');
  $('toggleBtn').classList.toggle('active', !!session);
  set('btnText', t(session ? 'stop' : $('audible').checked ? 'play' : 'start'));
  set('guide', t(session ? session.mode === 'sync' ? 'active' : 'testing' : finished ? 'ended' : 'idle'));
  for (const el of [city,station,trim,...tones,...durations,$('detect'),$('model'),$('audible'),$('lang'),$('name'),...$('profiles').querySelectorAll('button')]) el.disabled = !!session;
  render();
}

function render() {
  if (new Date().toDateString() !== today) return configure();
  const now = Date.now();
  const custom = city.value === 'UTC';
  const hours = custom && offset.validity.valid ? Number(offset.value) : 0;
  const parts = Object.fromEntries(formatter.formatToParts(now + hours * 3600000).map(p => [p.type,p.value]));
  set('dayStr', parts.weekday.slice(0,2).toUpperCase());
  set('dateStr', parts.month + '-' + parts.day);
  set('timeHMS', parts.hour + ':' + parts.minute);
  set('timeSec', parts.second);
  watch.querySelector('svg').setAttribute('aria-label',
    ['G-SHOCK',watch.dataset.model,city.value,parts.day + '/' + parts.month,parts.hour + ':' + parts.minute + ':' + parts.second,
      $('rcvdFlag').classList.contains('on') ? 'RCVD' : ''].join(' '));
  set('cityCode', city.value.slice(0,3));
  set('secNum', parts.second);
  const sec = Number(parts.second);
  if (watch.dataset.model === 'GW-6900') {
    set('roundDay', parts.weekday.toUpperCase());
    $('hourDial').setAttribute('stroke-dasharray', (Number(parts.hour) % 12) * 5 + ' 60');
    $('minuteDial').setAttribute('stroke-dasharray', parts.minute + ' 60');
    $('secondDial').setAttribute('stroke-dasharray', sec + ' 60');
  }
  if (minute !== Math.floor(now / 60000)) {
    minute = Math.floor(now / 60000);
    displayFrame = frame(band(), now);
  }
  const remaining = session?.end ? Math.max(0, Math.ceil((session.end - performance.now()) / 1000)) : 0;
  set('secProgressLabel', session ? pad(Math.floor(remaining / 60)) + ':' + pad(remaining % 60) : $('audible').checked ? '00:05' : pad(minutes) + ':00');
  watch.style.setProperty('--progress', session?.end ? 1 - remaining / session.seconds : 0);
  const duration = events => Math.round((events[1]?.[0] || 0) * 1000);
  set('bitLabel', session?.mode === 'sync' ? duration(displayFrame[sec]) + ' ms' : t(session ? 'testing' : 'wait'));
  cells.forEach((cell,i) => {
    const ms = duration(displayFrame[i]);
    cell.className = ['bit-cell', !ms ? 'marker' : ms >= 200 ? 'one' : '', i === sec ? 'active' : i < sec ? session ? 'live-done' : 'done' : ''].join(' ');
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
    data.history.unshift({ at:s.at, ...settings(), name:$('name').value.trim(), station:band(), hz:Math.round(frequency()), complete });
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
    const seconds = s.seconds = mode === 'sync' ? minutes * 60 : mode === 'test' ? 5 : 2;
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
      restore(p);
      remember();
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
    li.textContent = [new Date(h.at).toLocaleString(document.documentElement.lang), h.name, h.model, h.station, h.hz + ' Hz', t(h.complete ? 'completed' : 'stopped')].filter(Boolean).join(' · ');
    const confirm = button(t(h.received ? 'received' : 'confirm'), () => {
      h.received = !h.received;
      persist();
      lists();
      configure();
    });
    confirm.setAttribute('aria-pressed', !!h.received);
    li.append(confirm);
    $('history').append(li);
  }
  $('clear').disabled = !data.history.length;
}

$('save').onclick = () => {
  const name = $('name').value.trim() || city.value + ' · ' + band();
  data.profiles = data.profiles.filter(p => p.name !== name);
  data.profiles.unshift({ name, ...settings() });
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
  set('locale', $('lang').value.split('-')[0].toUpperCase());
  for (const [id,key] of [['gear','settings'],['lang','language'],['minutes','minutes']]) $(id).setAttribute('aria-label', t(key));
  for (const el of watch.querySelectorAll('[data-action]')) {
    el.setAttribute('aria-label',t(el.dataset.action));
    el.title = t(el.dataset.action);
  }
  set('shortcuts', ['adjust','mode','light','receive'].map((a,i) => a.toUpperCase() + ' → ' +
    t(['settings','face','light','start'][i])).join(' · '));
  set('capability','');
  set('accuracy','');
  lists();
  configure();
}
$('lang').onchange = () => { data.language = $('lang').value; persist(); translate(); };
function remember() {
  if (trim.validity.valid && offset.validity.valid) {
    data.settings = settings();
    data.eco = $('eco').checked;
    persist();
  }
}
function changed() {
  finished = false;
  configure();
  remember();
}
for (const el of [city,station,trim,offset,$('audible'),$('face'),$('model'),$('eco')]) el.oninput = changed;
for (const el of durations) el.onclick = () => { minutes = Number(el.textContent); changed(); };
$('detect').onclick = () => {
  city.value = deviceCity;
  station.value = '';
  offset.value = 0;
  changed();
  city.focus();
};
$('gear').onclick = () => {
  $('settings').open = true;
  $('face').focus();
};
let lightTimer;
const actions = {
  adjust: $('gear').onclick,
  mode() {
    $('face').selectedIndex = ($('face').selectedIndex + 1) % 3;
    changed();
  },
  light() {
    clearTimeout(lightTimer);
    watch.classList.add('lit');
    lightTimer = setTimeout(() => watch.classList.remove('lit'), 2000);
  },
  receive() { $('toggleBtn').click(); }
};
for (const el of watch.querySelectorAll('[data-action]')) el.onclick = actions[el.dataset.action];
tones.forEach((el,i) => el.onclick = () => { tone = i; changed(); });
$('toggleBtn').onclick = () => session ? stop() : start($('audible').checked ? 'test' : 'sync');
$('probe').onclick = () => start('probe');
window.addEventListener('pagehide', () => stop());
document.addEventListener('visibilitychange', () => { if (session?.mode === 'sync') screenLock(session); });
translate();
function refresh() {
  if (!document.hidden) render();
  setTimeout(refresh, $('eco').checked ? 1005 - Date.now() % 1000 : 250);
}
refresh();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
