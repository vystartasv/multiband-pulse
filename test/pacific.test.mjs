import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeJJY, encodeWWVB } from '../pacific.mjs';

function symbols(encoder, utc) {
  const frame = encoder(new Date(utc));
  assert.equal(frame.length, 60);
  const jjy = encoder === encodeJJY;
  const codes = jjy ? { 0.2: 'M', 0.5: '1', 0.8: '0' } : { 0.2: '0', 0.5: '1', 0.8: 'M' };
  return frame.map(events => {
    const width = events[1][0];
    assert.deepEqual(events, jjy ? [[0, 1], [width, 0.1]] : [[0, 10 ** (-17 / 20)], [width, 1]]);
    assert.ok(codes[width]);
    return codes[width];
  }).join('');
}

test('WWVB transmits current UTC minute on leap year day 366', () => {
  assert.equal(symbols(encodeWWVB, '2024-12-31T23:59:59Z'),
    'M10101001M' + '001000011M' + '001100110M' + '011000101M' + '000000010M' + '010001000M');
});

test('WWVB changes one DST bit at each UTC midnight around US transitions', () => {
  for (const [date, expected] of [
    ['2026-03-07', '00'], ['2026-03-08', '10'], ['2026-03-09', '11'],
    ['2026-10-31', '11'], ['2026-11-01', '01'], ['2026-11-02', '00']
  ]) {
    for (const time of ['00:00', '23:59']) {
      assert.equal(symbols(encodeWWVB, date + 'T' + time + 'Z').slice(57, 59), expected);
    }
  }
});

test('NICT example for Thursday 1 April 2004, 17:25 JST, day 92', () => {
  assert.equal(symbols(encodeJJY, '2004-04-01T08:25Z'),
    'M01000101M' + '000100111M' + '000001001M' + '001000010M' + '000000100M' + '100000000M');
});

test('JJY rolls over at JST midnight and encodes Sunday as zero', () => {
  const bits = symbols(encodeJJY, '2022-12-31T15:00Z');
  assert.equal(bits.slice(20, 34), '000000000M0001');
  assert.equal(bits.slice(41, 53), '00100011M000');
  assert.equal(symbols(encodeJJY, '2022-12-31T16:00Z').slice(36, 38), '10');
});

test('invalid frame dates are rejected', () => {
  for (const encode of [encodeWWVB, encodeJJY]) assert.throws(() => encode(new Date(NaN)), RangeError);
});
