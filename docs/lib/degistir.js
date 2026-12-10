import { alisverisListesi, stokKullan } from './alisveris.js';
import { malzeme, malzemeler, paketKurusu, uygun } from './veri.js';

const roller = [
  ['ton', 'sardalya', 'nohut', 'barbunya'],
  ['kiyma', 'tavuk', 'mercimek', 'yesil'],
  ['elma', 'armut', 'portakal', 'muz', 'mandalina'],
  ['limon', 'mandalina', 'portakal'],
  ['lor', 'peynir'],
  ['havuc', 'pancar', 'kabak'],
];

const birimFiyat = (m, fiyatlar) => paketKurusu(m, fiyatlar) / (100 * m.paketMiktari);

export function ucuzEsdeger(malzemeId, kisitlar = {}, fiyatlar = {}) {
  const kaynak = malzeme.get(malzemeId);
  if (!kaynak) return [];
  const kaynakRolleri = roller.filter(r => r.includes(malzemeId));
  return malzemeler.filter(m => m.id !== malzemeId && m.birim === kaynak.birim && uygun(m, kisitlar)
      && (kaynakRolleri.length ? kaynakRolleri.some(r => r.includes(m.id)) : m.kategori === kaynak.kategori)
      && birimFiyat(m, fiyatlar) < birimFiyat(kaynak, fiyatlar))
    .map(m => ({ ...m, birimTasarrufTL: birimFiyat(kaynak, fiyatlar) - birimFiyat(m, fiyatlar) }))
    .sort((a, b) => b.birimTasarrufTL - a.birimTasarrufTL);
}

const uyarlamalar = {
  'barbunya-lavas': ['barbunya', 'nohut', 0, 'Durulanan nohudu çatalla ez.', 'Nohutlu lavaş dürüm'],
  'mikro-kabak': ['barbunya', 'nohut', 2, 'Durulanmış nohudu karıştırıp birlikte ısıt.', 'Kabaklı nohut kasesi'],
  'ton-salata': ['ton', 'nohut', 2, 'Nohudu süzüp durula ve kaseye ekle.', 'Nohutlu patates salatası'],
  'kiyma-makarna': ['kiyma', 'mercimek', 1, 'Aynı tencerede yıkanmış mercimeği yumuşayana kadar haşla ve suyunu süz.', 'Kırmızı mercimekli domates makarnası'],
  'elma-yulaf': ['elma', 'mandalina', 2, 'Yulaf yumuşayınca soyulmuş mandalina dilimlerini ekle.', 'Mandalinalı sıcak yulaf'],
  'elma-misir': ['elma', 'mandalina', 2, 'Soyulmuş mandalina dilimlerini servis ederken üzerine koy.', 'Mandalinalı mısır lapası'],
  'irmik-elma': ['elma', 'mandalina', 2, 'Servis ederken soyulmuş mandalina dilimlerini üzerine ekle.', 'Mandalinalı irmik lapası'],
  'muz-yulaf': ['muz', 'elma', 0, 'Elmayı yıka ve geniş bir kaseye rendele.', 'Rende elmalı yulaf'],
  'ince-havuc': ['limon', 'mandalina', 2, 'Rende havuç ve mandalina suyuyla karıştır.', 'Mandalina sulu havuçlu ince bulgur'],
  'peynir-ekmek': ['lor', 'peynir', 1, 'Beyaz peyniri ufalayıp ekmeğe yay.', 'Domatesli beyaz peynirli ekmek'],
};

export function tarifOnerileri(tarif, kisitlar = {}, fiyatlar = {}) {
  const uyarlama = uyarlamalar[tarif.id];
  if (!uyarlama) return [];
  const [eski, yeni, adim, not, ad] = uyarlama;
  const secenek = ucuzEsdeger(eski, kisitlar, fiyatlar).find(x => x.id === yeni);
  if (!secenek) return [];
  const miktar = tarif.malzemeler.find(x => x.id === eski).miktar;
  return [{ eski, yeni, not, adim, ad, tasarrufTL: miktar * secenek.birimTasarrufTL / tarif.porsiyon }];
}

export function planOnerileri(plan, ayarlar) {
  const oneriler = [];
  for (const gun of plan.gunler) {
    for (const ogun of gun.ogunler) {
      if (!ogun.tarif || !ogun.pisirilecek.length) continue;
      for (const oneri of tarifOnerileri(ogun.tarif, ayarlar.kisitlar, plan.fiyatlar)) {
        const yeni = malzeme.get(oneri.yeni);
        const miktar = ogun.pisirilecek.find(x => x.id === oneri.eski).miktar;
        if (!ayarlar.buzdolabi && yeni.rafOmru <= 7 && yeni.kategori === 'Konserve ve sos'
          && Math.abs(miktar / yeni.paketMiktari - Math.round(miktar / yeni.paketMiktari)) > 1e-8) continue;
        const gunler = plan.gunler.map(g => ({
          ...g,
          ogunler: g.ogunler.map(o => o === ogun ? {
            ...o, pisirilecek: o.pisirilecek.map(x => x.id === oneri.eski ? { ...x, id: oneri.yeni } : x),
          } : o),
        }));
        const paketTasarrufuTL = Math.round((plan.toplamMaliyet - alisverisListesi({ ...plan, gunler }).toplamTL) * 100) / 100;
        oneriler.push({ ...oneri, gun: gun.gun, ogun: ogun.ogun, tarif: ogun.tarif.ad, paketTasarrufuTL });
      }
    }
  }
  return oneriler;
}

export function oneriUygula(plan, ayarlar, { gun, ogun, eski, yeni }) {
  const oneri = planOnerileri(plan, ayarlar).find(x => x.gun === gun && x.ogun === ogun && x.eski === eski && x.yeni === yeni);
  if (!oneri || oneri.paketTasarrufuTL <= 0) return null;
  const kaynak = plan.gunler.find(g => g.gun === gun).ogunler.find(o => o.ogun === ogun);
  const hedef = kaynak.topluSonra;
  const degisiklik = liste => liste.map(x => x.id === eski ? { ...x, id: yeni } : x);
  const malzemeler = degisiklik(kaynak.tarif.malzemeler);
  const tarif = {
    ...kaynak.tarif,
    id: `${kaynak.tarif.id}-${yeni}`,
    ad: oneri.ad,
    malzemeler,
    adimlar: kaynak.tarif.adimlar.map((x, i) => i === oneri.adim ? oneri.not : x),
    sure: eski === 'kiyma' ? kaynak.tarif.sure + 10 : kaynak.tarif.sure,
    alerjenler: [...new Set(malzemeler.flatMap(x => malzeme.get(x.id).alerjenler))],
    vegan: malzemeler.every(x => malzeme.get(x.id).vegan),
    vejetaryen: malzemeler.every(x => malzeme.get(x.id).vejetaryen),
  };
  const gunler = plan.gunler.map(g => ({
    ...g,
    ogunler: g.ogunler.map(o => o === kaynak || (g.gun === hedef?.gun && o.ogun === hedef?.ogun) ? {
      ...o, tarif, pisirilecek: degisiklik(o.pisirilecek),
      maliyetTL: o.maliyetTL - oneri.tasarrufTL * ayarlar.kisiSayisi,
    } : o),
  }));
  const stok = new Map();
  for (const g of gunler) {
    g.ogunler = g.ogunler.map(o => {
      const kurus = o.pisirilecek.reduce((toplam, x) => toplam
        + stokKullan(stok, x.id, x.miktar, g.gun, plan.fiyatlar, plan.buzdolabi).kurus, 0);
      return { ...o, alisTL: kurus / 100 };
    });
  }
  const alisveris = alisverisListesi({ ...plan, gunler });
  const toplamMaliyet = alisveris.toplamTL;
  const acikTL = Math.max(0, Math.round((toplamMaliyet - ayarlar.butceTL) * 100) / 100);
  const porsiyon = gunler.reduce((n, g) => n + g.ogunler.filter(o => o.tarif).length, 0) * ayarlar.kisiSayisi;
  return { ...plan, gunler, alisveris, toplamMaliyet, acikTL,
    porsiyonBasiMaliyet: toplamMaliyet / porsiyon, israf: alisveris.israf };
}
