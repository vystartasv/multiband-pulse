const berlin = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  weekday: 'short'
});
const weekdayMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function getBerlinParts(date) {
  const parts = Object.fromEntries(berlin.formatToParts(date).map(p => [p.type, p.value]));
  const hour = Number(parts.hour);
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekday: weekdayMap[parts.weekday],
    // Berlin is UTC+2 in summer, including when the local date has rolled over.
    isDST: (hour - date.getUTCHours() + 24) % 24 === 2
  };
}

function writeBCD(bits, start, value, len) {
  let v = (Math.floor(value / 10) << 4) | (value % 10);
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

export function encodeDCF77Frame(targetUtcDate) {
  const nextMin = new Date(targetUtcDate.getTime() + 60_000);
  const t = getBerlinParts(nextMin);
  const bits = new Array(60).fill(0);
  // A1 covers the hour before the change. Z1/Z2 describe the following minute.
  const inOneHour = new Date(targetUtcDate.getTime() + 3_600_000);
  bits[16] = Number(getBerlinParts(targetUtcDate).isDST !== getBerlinParts(inOneHour).isDST);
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

export function schedulePulse(param, start, bit) {
  if (bit === -1) return; // No attenuation during the minute marker.
  param.setValueAtTime(0.15, start);
  param.setValueAtTime(1, start + (bit ? 0.2 : 0.1));
}
