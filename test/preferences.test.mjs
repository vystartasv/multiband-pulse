import test from 'node:test';
import assert from 'node:assert/strict';
import {labels} from '../lang.mjs';
import {extra} from '../extra.mjs';
import {languages,cityFor,languageFor} from '../preferences.mjs';
import {cities} from '../bands.mjs';

test('all controls have a translation for every language', () => {
  assert.equal(Object.keys(languages).length,17);
  for (const [key,row] of Object.entries({...labels,...extra})) {
    assert.equal(row.length,17,key);
    assert.ok(row.every(s=>s.trim().length),key);
  }
});

test('browser locale fallback and Chinese scripts', () => {
  assert.equal(languageFor(['fi-FI','lt-LT']),'lt');
  assert.equal(languageFor(['zh-HK']),'zh-Hant');
  assert.equal(languageFor(['zh-Hans-CN']),'zh-Hans');
  assert.equal(languageFor(['de-AT']),'de');
  assert.equal(languageFor(['xx']),'en');
});
test('home city detection uses watch presets and a UTC fallback', () => {
  for (const [key,[zone]] of Object.entries(cities)) assert.equal(cityFor(zone,cities),key);
  assert.equal(cityFor('Europe/Vilnius',cities),'ATH');
  assert.equal(cityFor('Europe/Warsaw',cities),'BER');
  assert.equal(cityFor('Australia/Perth',cities),'UTC');
});
