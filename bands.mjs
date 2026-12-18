import { encodeDCF77Frame } from './signal.mjs';
import { encodeMSF } from './msf.mjs';
import { encodeWWVB, encodeJJY } from './pacific.mjs';
import { encodeBPC } from './bpc.mjs';

function dcf(date) {
  return encodeDCF77Frame(date).map(bit => bit === -1 ? [[0, 1]] : [[0, .15], [bit ? .2 : .1, 1]]);
}

export const stations = {
  DCF77: [77500, dcf, 'DE'],
  MSF: [60000, encodeMSF, 'UK'],
  WWVB: [60000, encodeWWVB, 'US'],
  'JJY 40': [40000, encodeJJY, 'JP'],
  'JJY 60': [60000, encodeJJY, 'JP'],
  BPC: [68500, encodeBPC, 'CN']
};

export const cities = {
  'ATH · Istanbul': ['Europe/Istanbul', 'DCF77'],
  BER: ['Europe/Berlin', 'DCF77'],
  PAR: ['Europe/Paris', 'DCF77'],
  ATH: ['Europe/Athens', 'DCF77'],
  LON: ['Europe/London', 'MSF'],
  NYC: ['America/New_York', 'WWVB'],
  CHI: ['America/Chicago', 'WWVB'],
  DEN: ['America/Denver', 'WWVB'],
  LAX: ['America/Los_Angeles', 'WWVB'],
  ANC: ['America/Anchorage', 'WWVB'],
  HNL: ['Pacific/Honolulu', 'WWVB'],
  TYO: ['Asia/Tokyo', 'JJY 40'],
  SEL: ['Asia/Seoul', 'JJY 60'],
  HKG: ['Asia/Hong_Kong', 'BPC'],
  BJS: ['Asia/Shanghai', 'BPC'],
  UTC: ['UTC', 'DCF77']
};

export function audioFrequencies(station) {
  const hz = stations[station][0];
  return (hz === 40000 ? [5, 3, 4] : hz === 77500 ? [6, 5, 4] : [7, 5, 4]).map(n => hz / n);
}

export function frame(station, ms) {
  return stations[station][1](new Date(Math.floor(ms / 60000) * 60000));
}

export function schedule(param, events, start) {
  for (const [offset, level] of events) param.setValueAtTime(level, start + offset);
}
