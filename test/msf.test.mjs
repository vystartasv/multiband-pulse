import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeMSF } from '../msf.mjs';

function readSlots(date) {
  const frame = encodeMSF(new Date(date));
  const slot = time => frame.map(events => Number(events.filter(([at]) => at <= time).at(-1)[1] === 0));
  return { a: slot(0.15), b: slot(0.25) };
}

test('MSF marks the minute and encodes Friday 18 December 2026 at 11:42 GMT', () => {
  const date = '2026-12-18T11:41:59Z';
  const frame = encodeMSF(new Date(date));
  assert.equal(frame.length, 60);
  assert.deepEqual(frame[0], [[0, 0], [0.5, 1]]);
  for (const events of frame.slice(1, 17)) assert.deepEqual(events, [[0, 0], [0.1, 1]]);
  assert.deepEqual(frame[53], [[0, 0], [0.2, 1]]);
  const { a, b } = readSlots(date);
  assert.equal(a.slice(17).join(''), '00100110' + '10010' + '011000' + '101' + '010001' + '1000010' + '01111110');
  assert.equal(b.slice(1, 54).join(''), '0'.repeat(53));
  assert.deepEqual(b.slice(54), [0, 1, 1, 1, 0, 0]);
  assert.deepEqual(frame[55], [[0, 0], [0.3, 1]]);
});

test('MSF uses UK calendar dates at summer midnight and New Year', () => {
  const { a, b } = readSlots('2026-06-20T22:59Z');
  assert.equal(a.slice(25, 52).join(''), '00110' + '100001' + '000' + '000000' + '0000000');
  assert.equal(b[58], 1);
  assert.equal(readSlots('2026-12-31T23:59Z').a.slice(17, 36).join(''), '00100111' + '00001' + '000001');
});

for (const [day, bst] of [['2026-03-29', 1], ['2026-10-25', 0]]) {
  test(day + ' gives 61 minutes of MSF warning and announces the new UK hour', () => {
    const change = Date.parse(day + 'T01:00Z');
    for (let minute = -62; minute <= 0; minute++) {
      const { a, b } = readSlots(change + minute * 60_000);
      assert.equal(b[53], Number(minute >= -61 && minute < 0));
      assert.equal(b[58], minute < -1 ? 1 - bst : bst);
      if (minute === -1) assert.equal(a.slice(39, 52).join(''), bst ? '0000100000000' : '0000010000000');
      for (const [start, end, parity] of [[17, 24, 54], [25, 35, 55], [36, 38, 56], [39, 51, 57]]) {
        assert.equal(a.slice(start, end + 1).reduce((sum, bit) => sum + bit, b[parity]) % 2, 1);
      }
    }
  });
}
