import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stations, cities, frame, schedule, audioFrequencies } from '../bands.mjs';

test('every city maps to a time zone and supported station', () => {
  for (const [timeZone,key] of Object.values(cities)) {
    new Intl.DateTimeFormat('en',{timeZone});
    assert.ok(stations[key]);
  }
});
for (const key of Object.keys(stations)) {
  test(key + ' schedules a minute of ordered audio events', () => {
    const events = [];
    const gain = {setValueAtTime: (level, time) => events.push({level,time})};
    const minute = frame(key, Date.UTC(2026,11,31,23,59,59));
    assert.equal(minute.length,60);
    minute.forEach((pulse,i) => schedule(gain,pulse,i));
    assert.ok(events.every(({time,level},i) => time < 60 && (!i || time > events[i-1].time) && level >= 0 && level <= 1));
    assert.ok(audioFrequencies(key).every(n => n > 0 && n < 22050));
  });
}
