import { malzeme } from './veri.js';

// Bağlantı ASCII kalsın diye seçimler sabit listelerdeki sıra numarasıyla yazılır.
const OGUNLER = ['kahvaltı', 'öğle', 'akşam'];
const EKIPMAN = ['isitici', 'mikrodalga', 'ocak'];
const ALERJENLER = ['gluten', 'sut', 'yumurta', 'kuruyemis', 'baklagil'];
const BESLENME = ['', 'vejetaryen', 'vegan'];
const EN_FAZLA_DEGISIKLIK = 40;

const sira = (liste, degerler) => degerler.map(x => liste.indexOf(x)).filter(i => i >= 0).join('');
function coz(liste, metin) {
  if (typeof metin !== 'string' || !/^\d*$/.test(metin)) return null;
  const degerler = [...new Set([...metin].map(Number))].map(i => liste[i]);
  return degerler.includes(undefined) ? null : degerler;
}
const tamsayi = (x, en, cok) => Number.isInteger(x) && x >= en && x <= cok;

export function planKodla(ayarlar, tohum, degisiklikler = []) {
  const { kisitlar } = ayarlar;
  const veri = {
    b: ayarlar.butceTL, g: ayarlar.gunSayisi, k: ayarlar.kisiSayisi,
    o: sira(OGUNLER, ayarlar.ogunler), e: sira(EKIPMAN, ayarlar.ekipman), z: ayarlar.buzdolabi ? 1 : 0,
    s: kisitlar.vegan ? 2 : kisitlar.vejetaryen ? 1 : 0, a: sira(ALERJENLER, kisitlar.alerjenler), t: tohum,
  };
  if (degisiklikler.length) veri.d = degisiklikler.map(x => [x.gun, OGUNLER.indexOf(x.ogun), x.eski, x.yeni]);
  return btoa(JSON.stringify(veri)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function planCoz(kod) {
  if (typeof kod !== 'string' || kod.length > 4000 || !/^[\w-]+$/.test(kod)) return null;
  let v;
  try {
    v = JSON.parse(atob(kod.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const ogunler = coz(OGUNLER, v.o);
  const ekipman = coz(EKIPMAN, v.e);
  const alerjenler = coz(ALERJENLER, v.a);
  const beslenme = BESLENME[v.s];
  if (!(typeof v.b === 'number' && v.b > 0 && v.b <= 1_000_000) || !tamsayi(v.g, 3, 7) || !tamsayi(v.k, 1, 12)
    || !ogunler?.length || !ekipman || !alerjenler || beslenme === undefined || ![0, 1].includes(v.z)
    || !tamsayi(v.t, 0, 2 ** 32 - 1)) return null;
  const ham = v.d ?? [];
  if (!Array.isArray(ham) || ham.length > EN_FAZLA_DEGISIKLIK) return null;
  const degisiklikler = [];
  for (const x of ham) {
    if (!Array.isArray(x) || !tamsayi(x[0], 1, v.g) || !OGUNLER[x[1]] || !malzeme.has(x[2]) || !malzeme.has(x[3])) return null;
    degisiklikler.push({ gun: x[0], ogun: OGUNLER[x[1]], eski: x[2], yeni: x[3] });
  }
  return {
    ayarlar: {
      butceTL: v.b, gunSayisi: v.g, kisiSayisi: v.k,
      ogunler: OGUNLER.filter(x => ogunler.includes(x)), ekipman: EKIPMAN.filter(x => ekipman.includes(x)), buzdolabi: v.z === 1,
      kisitlar: { vegan: beslenme === 'vegan', vejetaryen: beslenme === 'vejetaryen', alerjenler: ALERJENLER.filter(x => alerjenler.includes(x)) },
    },
    tohum: v.t,
    degisiklikler,
  };
}

export function paylasimAdresi(adres, kod) {
  const url = new URL(adres);
  url.search = '';
  url.hash = '';
  url.searchParams.set('plan', kod);
  return url.href;
}
