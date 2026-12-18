import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeDCF77Frame, getBerlinParts, schedulePulse } from '../signal.mjs';

const frame = utc => encodeDCF77Frame(new Date(utc));

function decode(bits) {
  const weights = [1, 2, 4, 8, 10, 20, 40, 80];
  const read = (start, end) => bits.slice(start, end)
    .reduce((sum, bit, i) => sum + bit * weights[i], 0);
  return [read(50, 58), read(45, 50), read(36, 42), read(42, 45), read(29, 35), read(21, 28)];
}

test('11:41 UTC announces Friday 18 December 2026, 12:42 CET', () => {
  const bits = frame('2026-12-18T11:41Z');
  assert.equal(bits.length, 60);
  assert.equal(bits.slice(0, 21).join(''), '000000000000000000101');
  assert.equal(bits.slice(21, 28).join(''), '0100001');
  assert.deepEqual(decode(bits), [26, 12, 18, 5, 12, 42]);
  assert.equal(bits[59], -1);
});

test('minute, hour and calendar groups each have even parity', () => {
  for (let minute = 0; minute < 1440; minute++) {
    const bits = encodeDCF77Frame(new Date(Date.UTC(2026, 11, 18, 0, minute)));
    for (const [start, end] of [[21, 28], [29, 35], [36, 58]]) {
      assert.equal(bits.slice(start, end + 1).reduce((a, b) => a ^ b), 0);
    }
  }
});

test('Berlin midnight, leap day and year rollover', () => {
  assert.deepEqual(getBerlinParts(new Date('2026-06-21T22:00:05Z')), {
    year: 2026, month: 6, day: 22, weekday: 1, hour: 0, minute: 0, second: 5, isDST: true
  });
  assert.deepEqual(decode(frame('2024-02-28T22:59Z')), [24, 2, 29, 4, 0, 0]);
  assert.deepEqual(decode(frame('2026-12-31T22:59:59Z')), [27, 1, 1, 5, 0, 0]);
});

for (const [day, before, after, hour] of [
  ['2026-03-29', [0, 1], [1, 0], 3],
  ['2026-10-25', [1, 0], [0, 1], 2]
]) {
  test(day + ' announces the transition for exactly one hour', () => {
    const midnight = Date.parse(day + 'T00:00Z');
    for (let minute = -1; minute <= 60; minute++) {
      const bits = encodeDCF77Frame(new Date(midnight + minute * 60_000));
      assert.equal(bits[16], Number(minute >= 0 && minute < 60));
      assert.deepEqual(bits.slice(17, 19), minute < 59 ? before : after);
      if (minute === 59) assert.deepEqual(decode(bits).slice(-2), [hour, 0]);
    }
  });
}

test('audio clock gets 100 and 200 ms pulses and no minute-marker drop', () => {
  const events = [];
  const gain = { setValueAtTime: (...args) => events.push(args) };
  schedulePulse(gain, 1, 0);
  schedulePulse(gain, 2, 1);
  schedulePulse(gain, 3, -1);
  assert.deepEqual(events, [[0.15, 1], [1, 1.1], [0.15, 2], [1, 2.2]]);
});
