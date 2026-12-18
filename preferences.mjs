export const languages = {
  en:'English', tr:'Türkçe', de:'Deutsch', ja:'日本語', 'zh-Hans':'简体中文', 'zh-Hant':'繁體中文',
  fr:'Français', es:'Español', it:'Italiano', ko:'한국어', pl:'Polski', nl:'Nederlands',
  pt:'Português', lt:'Lietuvių', uk:'Українська', ro:'Română', cs:'Čeština'
};

export function languageFor(tags) {
  for (const tag of tags) {
    const code = tag.split('-')[0].toLowerCase();
    if (code === 'zh') return /-(Hant|TW|HK|MO)\b/i.test(tag) ? 'zh-Hant' : 'zh-Hans';
    if (Object.hasOwn(languages,code)) return code;
  }
  return 'en';
}

export const models = {'GW-M5610U':'3495','GW-5000U':'3495','GW-6900':'3179'};
export function cityFor(zone, cities) {
  const exact = Object.keys(cities).find(code => cities[code][0] === zone);
  if (exact) return exact;
  if (/^Europe\/(Lisbon|Dublin|Belfast)$/.test(zone)) return 'LON';
  if (/^Europe\/(Vilnius|Riga|Tallinn|Helsinki|Kyiv|Kiev|Bucharest|Sofia)$/.test(zone)) return 'ATH';
  if (/^Europe\/(Vienna|Prague|Warsaw|Rome|Budapest|Stockholm|Oslo|Madrid|Brussels|Zurich|Amsterdam|Copenhagen|Belgrade|Zagreb|Ljubljana|Bratislava|Luxembourg)$/.test(zone)) return 'BER';
  if (/^America\/(Toronto|Detroit|Montreal)$/.test(zone)) return 'NYC';
  if (zone === 'America/Vancouver') return 'LAX';
  return 'UTC';
}
