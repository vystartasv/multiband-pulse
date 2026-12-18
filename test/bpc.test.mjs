import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeBPC } from '../bpc.mjs';

function bits(seconds) {
  return seconds.map(([[, gain], [offset, restored]]) => {
    assert.equal(gain, Math.sqrt(0.1));
    assert.equal(restored, 1);
    return (offset * 10 - 1).toString(2).padStart(2, '0');
  }).join('');
}

// Solntse332's Jinan off-air capture, 10 January 2026.
// https://commons.wikimedia.org/wiki/File:10-Jan-2026,_16h34m39s_-_16h35m21s,_BPC_68.5kHz,_Received_in_Jinan,_Shandong,_China.oga
test('BPC matches three recorded frames across a minute boundary', () => {
  const first = encodeBPC(new Date('2026-01-10T08:34:40Z'));
  const next = encodeBPC(new Date('2026-01-10T08:35:00Z'));
  assert.equal(first.length, 60);
  for (const start of [0, 20, 40]) assert.deepEqual(first[start], [[0, 1]]);
  assert.ok(first.every(events => events[0][0] === 0));
  assert.equal(bits(first.slice(41)), '10000100100010011010001010000101101000');
  assert.equal(bits(next.slice(1, 20)), '00000100100011011010001010000101101000');
  assert.equal(bits(next.slice(21, 40)), '01000100100011011011001010000101101000');
});

test('BPC Sunday midnight and noon differ only in PM flag', () => {
  const midnight = encodeBPC(new Date('2026-01-10T16:00:00Z'));
  const noon = encodeBPC(new Date('2026-01-11T04:00:00Z'));
  assert.equal(bits(midnight.slice(3, 11)), '0000000000011101');
  assert.equal(bits(noon.slice(3, 11)), '0000000000011111');
});

test('BPC splits year 64 and excludes its upper bit from calendar parity', () => {
  const minute = encodeBPC(new Date('2063-12-31T16:00:00Z'));
  assert.equal(bits(minute.slice(11, 20)), '000001000100000010');
});

test('BPC rejects invalid dates', () => {
  assert.throws(() => encodeBPC(new Date(NaN)), RangeError);
});
