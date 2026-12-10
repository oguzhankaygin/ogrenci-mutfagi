import { csvSatir } from './alisveris.js';
import { malzeme, malzemeler } from './veri.js';

export function fiyatOku(metin) {
  const yazi = String(metin).trim();
  if (!/^\d{1,6}([,.]\d{1,2})?$/.test(yazi)) return null;
  const fiyat = Number(yazi.replace(',', '.'));
  return fiyat > 0 ? fiyat : null;
}

export function fiyatCSV(fiyatlar = {}) {
  return [
    ['id', 'Malzeme', 'Paket fiyatı TL'],
    ...malzemeler.map(m => [m.id, m.ad, (fiyatlar[m.id] ?? m.ornekFiyatTL).toFixed(2).replace('.', ',')]),
  ].map(csvSatir).join('\r\n');
}

function csvOku(metin, ayirac) {
  const satirlar = [];
  let satir = [];
  let alan = '';
  let tirnak = false;
  let kapandi = false;
  for (let i = 0; i <= metin.length; i++) {
    const harf = metin[i];
    if (tirnak) {
      if (harf === '"' && metin[i + 1] === '"') {
        alan += '"';
        i++;
      } else if (harf === '"') {
        tirnak = false;
        kapandi = true;
      } else if (harf === undefined) {
        throw new Error('CSV içinde kapanmamış tırnak var.');
      } else alan += harf;
    } else if (harf === ayirac || harf === '\r' || harf === '\n' || harf === undefined) {
      satir.push(alan.trim());
      alan = '';
      kapandi = false;
      if (harf !== ayirac) {
        if (satir.some(Boolean)) satirlar.push(satir);
        satir = [];
        if (harf === '\r' && metin[i + 1] === '\n') i++;
      }
    } else if (harf === '"' && !alan && !kapandi) {
      tirnak = true;
    } else if (kapandi || harf === '"') {
      throw new Error('CSV tırnak biçimi geçersiz.');
    } else alan += harf;
  }
  return satirlar;
}

export function fiyatCSVAl(metin) {
  if (metin.length > 100_000) throw new Error('CSV en fazla 100.000 karakter olabilir.');
  const yazi = metin.replace(/^\uFEFF/, '');
  const ayirac = yazi.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
  const [baslik, ...satirlar] = csvOku(yazi, ayirac);
  const sutunlar = baslik?.map(x => x.toLocaleLowerCase('tr')) ?? [];
  const idSutunu = sutunlar.indexOf('id');
  const fiyatSutunu = sutunlar.indexOf('paket fiyatı tl');
  if (idSutunu < 0 || fiyatSutunu < 0 || !satirlar.length) {
    throw new Error('CSV, id ve Paket fiyatı TL sütunları ile en az bir fiyat içermeli.');
  }
  const fiyatlar = {};
  for (const [i, satir] of satirlar.entries()) {
    const id = satir[idSutunu]?.toLocaleLowerCase('tr');
    const fiyat = fiyatOku(satir[fiyatSutunu] ?? '');
    if (satir.length !== sutunlar.length || !malzeme.has(id) || fiyat === null || Object.hasOwn(fiyatlar, id)) {
      throw new Error(`CSV veri satırı ${i + 1} geçersiz. Malzeme kimliğini ve paket fiyatını kontrol et.`);
    }
    fiyatlar[id] = fiyat;
  }
  return fiyatlar;
}
