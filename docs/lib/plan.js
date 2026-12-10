import { alisverisListesi, stokKullan } from './alisveris.js';
import { malzeme, ogunAdlari, paketKurusu, tarifler, uygun } from './veri.js';

const bosDurum = { stok: new Map(), kurus: 0, israf: 0, tekrar: 0, tercihler: 0, secimler: [] };
const gereken = (tarif, kisi) => tarif.malzemeler.map(({ id, miktar }) => ({
  id, miktar: miktar * kisi / tarif.porsiyon,
}));

function ekle(durum, secim, kisi, fiyatlar, hazirlanacak = kisi, buzdolabi = true) {
  const { tarif, gun, sira, tercih } = secim;
  const stok = new Map(durum.stok);
  let { kurus, israf, tekrar, tercihler } = durum;
  if (tarif) {
    tekrar += durum.secimler.filter(x => x.tarif?.id === tarif.id).length;
    tercihler += tercih;
  }
  const pisirilecek = tarif && hazirlanacak ? gereken(tarif, hazirlanacak) : [];
  let alisKurusu = 0;
  for (const { id, miktar } of pisirilecek) {
    const { kurus: maliyet, kullanilanStok } = stokKullan(stok, id, miktar, gun, fiyatlar, buzdolabi);
    alisKurusu += maliyet;
    israf -= kullanilanStok;
  }
  kurus += alisKurusu;
  const maliyetTL = tarif ? gereken(tarif, kisi).reduce((toplam, { id, miktar }) => {
    const m = malzeme.get(id);
    return toplam + miktar / m.paketMiktari * paketKurusu(m, fiyatlar) / 100;
  }, 0) : 0;
  const yeni = { ...secim, sira, pisirilecek, hazirlanacak: tarif ? hazirlanacak : 0, maliyetTL, alisTL: alisKurusu / 100 };
  return { stok, kurus, israf, tekrar, tercihler, secimler: [...durum.secimler, yeni] };
}

function gecerli(secimler, tarif, gun) {
  if (!tarif) return true;
  const varMi = onceki => secimler.some(x => x.gun === onceki && x.tarif?.id === tarif.id);
  return !varMi(gun - 1) || !varMi(gun - 2);
}

function puanla(durum) {
  return durum.kurus * 0.08
    + durum.israf * 80 + durum.tekrar * 230 + durum.tercihler * 620;
}

function paketPuani(durum) {
  let kalan = 0;
  let paket = 0;
  for (const [id, kayit] of durum.stok) {
    paket += kayit.paket;
    kalan += Math.max(0, kayit.paket - kayit.kullanilan / malzeme.get(id).paketMiktari);
  }
  const toplu = durum.secimler.filter(x => x.topluSonra).length;
  return puanla(durum) + (paket ? kalan / paket : 0) * 3000 - toplu * 700;
}

function kur(secimler, kisi, fiyatlar, blokla = false, buzdolabi = true) {
  let durum = bosDurum;
  const devreden = new Set();
  for (const x of secimler) {
    if (!gecerli(durum.secimler, x.tarif, x.gun)) return null;
    let es;
    if (blokla && x.tarif?.saklama && !devreden.has(x.sira)) {
      es = secimler.find(y => y.gun === x.gun + 1 && y.tarif?.id === x.tarif.id && !devreden.has(y.sira));
    }
    const adet = devreden.has(x.sira) ? 0 : kisi * (es ? 2 : 1);
    durum = ekle(durum, x, kisi, fiyatlar, adet, buzdolabi);
    Object.assign(durum.secimler.at(-1), {
      topluSonra: es ? { gun: es.gun, ogun: es.ogun } : null,
      topluOnce: devreden.has(x.sira) ? x.gun - 1 : null,
    });
    if (es) devreden.add(es.sira);
  }
  return durum;
}

export function haftalikPlan({
  butceTL, gunSayisi, ogunler, ekipman, kisitlar = {}, kisiSayisi = 1, tohum = 1,
  fiyatlar = {}, buzdolabi = true,
}) {
  const butce = Math.round(butceTL * 100);
  const secenekler = tarifler.filter(t => (t.ekipman === 'firinsiz' || ekipman.includes(t.ekipman)) && uygun(t, kisitlar)
    && (buzdolabi || t.malzemeler.every(({ id, miktar }) => {
      const m = malzeme.get(id);
      if (!['Süt ve yumurta', 'Konserve ve sos', 'Et ve balık'].includes(m.kategori)) return true;
      if (m.rafOmru > 7 && id !== 'yumurta') return true;
      if (['Et ve balık', 'Süt ve yumurta'].includes(m.kategori) && !['ton', 'sardalya'].includes(id)) return false;
      const paket = miktar * kisiSayisi / t.porsiyon / m.paketMiktari;
      return Math.abs(paket - Math.round(paket)) < 1e-8;
    })));
  const bosOgunler = new Set();
  const yerler = [];
  let rastgele = Number(tohum) >>> 0;
  for (let gun = 1; gun <= gunSayisi; gun++) {
    for (const ogun of ogunAdlari.filter(x => ogunler.includes(x))) {
      const uygunTarifler = secenekler.filter(t => t.ogun.includes(ogun));
      if (!uygunTarifler.length) bosOgunler.add(ogun);
      const sira = yerler.length;
      yerler.push((uygunTarifler.length ? uygunTarifler : [null]).map(tarif => {
        rastgele = (Math.imul(1664525, rastgele) + 1013904223) >>> 0;
        return { gun, ogun, sira, tarif, tercih: rastgele / 2 ** 32 };
      }));
    }
  }

  // Birkaç farklı açgözlü yol, tek bir ilk satın alımın menüyü kilitlemesini önler.
  let yollar = [bosDurum];
  const karsilastir = (a, b) => bosSayisi(a) - bosSayisi(b);
  const acik = x => Math.max(0, x.kurus - butce);
  const oncelik = (a, b) => karsilastir(a, b) || acik(a) - acik(b);
  for (const yer of yerler) {
    const adaylar = yollar.flatMap(yol => {
      const uygunYer = yer.filter(x => gecerli(yol.secimler, x.tarif, x.gun));
      return (uygunYer.length ? uygunYer : [{ ...yer[0], tarif: null }])
        .map(x => ekle(yol, x, kisiSayisi, fiyatlar, kisiSayisi, buzdolabi));
    });
    adaylar.sort((a, b) => oncelik(a, b) || puanla(a) - puanla(b));
    const ucuz = [...adaylar].sort((a, b) => karsilastir(a, b) || a.kurus - b.kurus);
    yollar = [...new Set([...adaylar.slice(0, 18), ...ucuz.slice(0, 14)])];
  }

  const sonKarsilastir = (a, b) => oncelik(a, b) || paketPuani(a) - paketPuani(b);
  const degerlendir = secimler => {
    const normal = kur(secimler, kisiSayisi, fiyatlar, false, buzdolabi);
    if (!normal || !buzdolabi) return normal;
    const toplu = kur(secimler, kisiSayisi, fiyatlar, true);
    return sonKarsilastir(toplu, normal) <= 0 ? toplu : normal;
  };
  let sonuc = yollar.map(x => degerlendir(x.secimler)).sort(sonKarsilastir)[0];
  for (let tur = 0; tur < 2; tur++) {
    for (const yer of yerler) {
      for (const secim of yer) {
        if (sonuc.secimler[secim.sira].tarif === secim.tarif) continue;
        const aday = degerlendir(sonuc.secimler.map((x, i) => i === secim.sira ? secim : x));
        if (aday && sonKarsilastir(aday, sonuc) < 0) sonuc = aday;
      }
    }
  }

  const gunler = Array.from({ length: gunSayisi }, (_, i) => ({ gun: i + 1, ogunler: [] }));
  for (const x of sonuc.secimler) gunler[x.gun - 1].ogunler.push(x);
  const alisveris = alisverisListesi({ gunler, fiyatlar, buzdolabi });
  const acikTL = Math.max(0, sonuc.kurus - butce) / 100;
  const porsiyon = (sonuc.secimler.length - bosSayisi(sonuc)) * kisiSayisi;
  const uyarilar = [...bosOgunler].map(x => `${x} için ekipmana ve filtrelere uyan tarif yok.`);
  if (sonuc.secimler.some(x => !x.tarif && !bosOgunler.has(x.ogun))) uyarilar.push('Bazı öğünler için tekrar sınırına uyan tarif bulunamadı.');
  if (acikTL) uyarilar.push('Bulunan en düşük maliyetli plan bütçeyi aşıyor.');
  return {
    gunler, fiyatlar, buzdolabi, alisveris, toplamMaliyet: alisveris.toplamTL, acikTL,
    porsiyonBasiMaliyet: porsiyon ? alisveris.toplamTL / porsiyon : 0,
    israf: alisveris.israf, uyarilar,
  };
}

function bosSayisi(durum) {
  return durum.secimler.filter(x => !x.tarif).length;
}
