// Both stations describe the minute in progress. Leap-second notices are omitted.
const dayMs = 86_400_000;
const marker = 2;

function writeDigit(bits, start, digit, width = 4) {
  for (let i = 0; i < width; i++) {
    bits[start + i] = (digit >> (width - 1 - i)) & 1;
  }
}

function timeBits(time) {
  if (!Number.isFinite(time.getTime())) throw new RangeError('Invalid frame date');
  const day = Math.floor((time.getTime() - Date.UTC(time.getUTCFullYear(), 0, 1)) / dayMs) + 1;
  const bits = Array(60).fill(0);
  for (const second of [0, 9, 19, 29, 39, 49, 59]) bits[second] = marker;
  writeDigit(bits, 1, Math.floor(time.getUTCMinutes() / 10), 3);
  writeDigit(bits, 5, time.getUTCMinutes() % 10);
  writeDigit(bits, 12, Math.floor(time.getUTCHours() / 10), 2);
  writeDigit(bits, 15, time.getUTCHours() % 10);
  writeDigit(bits, 22, Math.floor(day / 100), 2);
  writeDigit(bits, 25, Math.floor(day / 10) % 10);
  writeDigit(bits, 30, day % 10);
  return bits;
}

const easternHour = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23'
});

// At UTC midnight, US Eastern time is 20:00 in daylight time.
const daylight = midnight => Number(easternHour.format(midnight) === '20');
const reduced = 10 ** (-17 / 20);

// NIST SP 250-67 §2, legacy AM only. Use a fixed DUT1 of +0.0 seconds.
export function encodeWWVB(date) {
  const bits = timeBits(date);
  const year = date.getUTCFullYear();
  bits[36] = bits[38] = 1;
  writeDigit(bits, 45, Math.floor(year / 10) % 10);
  writeDigit(bits, 50, year % 10);
  bits[55] = Number(new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1);
  const midnight = Math.floor(date.getTime() / dayMs) * dayMs;
  bits[57] = daylight(midnight + dayMs);
  bits[58] = daylight(midnight);
  const widths = [0.2, 0.5, 0.8];
  return bits.map(bit => [[0, reduced], [widths[bit], 1]]);
}

// https://jjy.nict.go.jp/jjy/trans/index-e.html
// Use ordinary JST frames even at :15 and :45, omitting station ID and outage notices.
export function encodeJJY(date) {
  const jst = new Date(date.getTime() + 9 * 3_600_000);
  const bits = timeBits(jst);
  const year = jst.getUTCFullYear();
  bits[36] = bits.slice(12, 19).reduce((a, b) => a ^ b);
  bits[37] = bits.slice(1, 9).reduce((a, b) => a ^ b);
  writeDigit(bits, 41, Math.floor(year / 10) % 10);
  writeDigit(bits, 45, year % 10);
  writeDigit(bits, 50, jst.getUTCDay(), 3);
  const widths = [0.8, 0.5, 0.2];
  return bits.map(bit => [[0, 1], [widths[bit], 0.1]]);
}
