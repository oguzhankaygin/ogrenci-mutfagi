import { malzeme, miktarYaz, paketKurusu, tl } from './veri.js';

const epsilon = 1e-8;

// Son kullanma günü dolan stok kayıttan silinmez; israf hesabında kalır.
export function stokKullan(stok, id, miktar, gun, fiyatlar, buzdolabi = true) {
  const m = malzeme.get(id);
  const onceki = stok.get(id) ?? { partiler: [], paket: 0, kullanilan: 0, alislar: [] };
  const partiler = [];
  let ihtiyac = miktar;
  for (const parti of onceki.partiler) {
    const alinan = parti.sonGun >= gun ? Math.min(ihtiyac, parti.kalan) : 0;
    ihtiyac -= alinan;
    if (parti.kalan - alinan > epsilon) partiler.push({ ...parti, kalan: parti.kalan - alinan });
  }
  const kullanilanStok = (miktar - ihtiyac) / m.paketMiktari;
  const paket = ihtiyac > epsilon ? Math.ceil(ihtiyac / m.paketMiktari - epsilon) : 0;
  const kalan = paket * m.paketMiktari - ihtiyac;
  const rafOmru = !buzdolabi && m.kategori === 'Sebze ve meyve' ? 1 : m.rafOmru;
  if (kalan > epsilon) partiler.push({ kalan, sonGun: gun + rafOmru - 1 });
  stok.set(id, {
    partiler, paket: onceki.paket + paket, kullanilan: onceki.kullanilan + miktar,
    alislar: paket ? [...onceki.alislar, { gun, paket }] : onceki.alislar,
  });
  return { kurus: paket * paketKurusu(m, fiyatlar), kullanilanStok };
}

export function alisverisListesi(plan, fiyatlar = plan.fiyatlar ?? {}) {
  const stok = new Map();
  for (const { gun, ogunler } of plan.gunler) {
    for (const ogun of ogunler) {
      for (const { id, miktar } of ogun.pisirilecek ?? []) stokKullan(stok, id, miktar, gun, fiyatlar, plan.buzdolabi);
    }
  }
  const reyonlar = {};
  let kurus = 0;
  let paketToplami = 0;
  let kalanPaket = 0;
  for (const [id, kayit] of stok) {
    const m = malzeme.get(id);
    const kalan = Math.max(0, kayit.paket * m.paketMiktari - kayit.kullanilan);
    const maliyet = kayit.paket * paketKurusu(m, fiyatlar);
    kurus += maliyet;
    paketToplami += kayit.paket;
    kalanPaket += kalan / m.paketMiktari;
    (reyonlar[m.kategori] ??= []).push({
      ...m, paket: kayit.paket, kalan, alislar: kayit.alislar, toplamTL: maliyet / 100,
    });
  }
  return { reyonlar, toplamTL: kurus / 100, israf: paketToplami ? kalanPaket / paketToplami : 0 };
}

export function alisGunleri(x) {
  return x.alislar.map(({ gun, paket }) => `${gun}. gün × ${paket}`).join(', ');
}

export function alisverisMarkdown({ reyonlar, toplamTL }) {
  return ['# Alışveriş listesi', '', ...Object.entries(reyonlar).flatMap(([ad, liste]) => [
    `## ${ad}`, ...liste.map(x => `- [ ] ${x.ad} · ${x.paket} paket × ${miktarYaz(x.paketMiktari)} ${x.birim} · ${alisGunleri(x)} · Kalan ${miktarYaz(x.kalan)} ${x.birim} · ${tl(x.toplamTL)}`), '',
  ]), `Toplam ${tl(toplamTL)}`].join('\n');
}

export const csvSatir = alanlar => alanlar.map(x => `"${String(x).replaceAll('"', '""')}"`).join(';');

export function alisverisCSV({ reyonlar }) {
  return [
    ['Reyon', 'Malzeme', 'Paket', 'Paket miktarı', 'Birim', 'Alış günleri', 'Kalan', 'Toplam TL'],
    ...Object.entries(reyonlar).flatMap(([ad, liste]) => liste.map(x => [
      ad, x.ad, x.paket, miktarYaz(x.paketMiktari), x.birim, alisGunleri(x), miktarYaz(x.kalan),
      x.toplamTL.toFixed(2).replace('.', ','),
    ])),
  ].map(csvSatir).join('\r\n');
}
