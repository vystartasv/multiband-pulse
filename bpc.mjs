// BPC AM frame layout and -10 dB carrier reduction:
// https://en.wikipedia.org/wiki/BPC_(time_signal)#Time_code
// https://nacldragon.top/2025/BPC/index.html
// Ordinary 60-second minutes only. Reserved bits are zero.
const reducedGain = Math.sqrt(0.1);

function pairs(value, count) {
  return Array.from({ length: count }, (_, i) => (value >> (2 * (count - i - 1))) & 3);
}

function parity(symbols) {
  const xor = symbols.reduce((a, b) => a ^ b, 0);
  return (xor ^ (xor >> 1)) & 1;
}

export function encodeBPC(date) {
  // Each frame describes its own start in China Standard Time (UTC+8).
  const local = new Date(date.getTime() + 8 * 3_600_000);
  if (!Number.isFinite(local.getTime())) throw new RangeError('Invalid BPC date');
  const hour = local.getUTCHours();
  const year = local.getUTCFullYear() % 100;
  const calendar = [
    ...pairs(local.getUTCDate(), 3),
    ...pairs(local.getUTCMonth() + 1, 2),
    ...pairs(year, 3)
  ];

  return [0, 1, 2].flatMap(frame => {
    const time = [
      frame, 0,
      ...pairs(hour % 12, 2),
      ...pairs(local.getUTCMinutes(), 3),
      ...pairs(local.getUTCDay() || 7, 2)
    ];
    // PM and year bit 6 share the parity symbols but are outside parity coverage.
    const symbols = [
      ...time, (hour >= 12 ? 2 : 0) | parity(time),
      ...calendar, ((year >> 6) << 1) | parity(calendar)
    ];
    return [
      [[0, 1]],
      ...symbols.map(symbol => [[0, reducedGain], [(symbol + 1) / 10, 1]])
    ];
  });
}
