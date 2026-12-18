// NPL, MSF 60 kHz Time and Date Code
// https://www.npl.co.uk/getattachment/2afd4c3b-fc8d-486c-b2b9-fc9a5a66394c/msf-time-date-code-2019.pdf
const londonHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23'
});

function isBST(date) {
  return Number(londonHour.format(date)) !== date.getUTCHours();
}

function writeBCD(bits, start, length, value) {
  const bcd = (Math.floor(value / 10) << 4) | (value % 10);
  for (let i = 0; i < length; i++) {
    bits[start + i] = (bcd >> (length - 1 - i)) & 1;
  }
}

// Ordinary 60-second minutes only. DUT1 is fixed at zero.
// Each second lists [offset in seconds, carrier gain] changes.
export function encodeMSF(date) {
  const next = new Date(date.getTime() + 60_000);
  const bst = isBST(next);
  const local = new Date(next.getTime() + (bst ? 3_600_000 : 0));
  const a = Array(60).fill(0);
  const b = Array(60).fill(0);

  writeBCD(a, 17, 8, local.getUTCFullYear() % 100);
  writeBCD(a, 25, 5, local.getUTCMonth() + 1);
  writeBCD(a, 30, 6, local.getUTCDate());
  writeBCD(a, 36, 3, local.getUTCDay());
  writeBCD(a, 39, 6, local.getUTCHours());
  writeBCD(a, 45, 7, local.getUTCMinutes());
  a.fill(1, 53, 59);

  // NPL specifies 61 warning minutes, ending with the frame announcing the change.
  b[53] = Number(isBST(date) !== isBST(new Date(date.getTime() + 61 * 60_000)));
  const oddParity = (start, end) => a.slice(start, end + 1).reduce((p, bit) => p ^ bit, 1);
  b[54] = oddParity(17, 24);
  b[55] = oddParity(25, 35);
  b[56] = oddParity(36, 38);
  b[57] = oddParity(39, 51);
  b[58] = Number(bst);

  return a.map((bit, second) => {
    if (second === 0) return [[0, 0], [0.5, 1]];
    // A and B each suppress one successive 100 ms slot after the second marker.
    // With DUT1 zero, all possible B pulses coincide with the fixed A ones.
    return [[0, 0], [b[second] ? 0.3 : bit ? 0.2 : 0.1, 1]];
  });
}
