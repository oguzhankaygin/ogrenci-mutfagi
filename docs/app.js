import { alisverisCSV, alisverisMarkdown, alisGunleri } from './lib/alisveris.js';
import { claudeBaglantisi, claudeYaniti, menuIstemi } from './lib/claude.js';
import { oneriUygula, planOnerileri } from './lib/degistir.js';
import { fiyatCSV, fiyatCSVAl, fiyatOku } from './lib/fiyat.js';
import { aylikPay, kampusCebimBaglantisi } from './lib/butce-aktar.js';
import { haftalikPlan } from './lib/plan.js';
import { paylasimAdresi, planCoz, planKodla } from './lib/paylas.js';
import { buyukBasla, ekipmanAdlari, malzeme, malzemeler, miktarYaz, ornekFiyatTarihi, tl } from './lib/veri.js';

const anahtar = 'ogrenci-mutfagi';
const $ = id => document.getElementById(id);
const form = $('form');
function dugum(tur, metin, sinif) {
  const el = document.createElement(tur);
  if (metin !== undefined) el.textContent = metin;
  if (sinif) el.className = sinif;
  return el;
}
function liste(tur, satirlar) {
  const el = dugum(tur);
  el.append(...satirlar.map(x => dugum('li', x)));
  return el;
}

function yukle() {
  try {
    return JSON.parse(localStorage.getItem(anahtar)) ?? {};
  } catch {
    return {};
  }
}

let kayit = yukle();
let fiyatlar = kayit.fiyatlar ?? {};
let isaretler = new Set(kayit.isaretler ?? []);
let tohum = kayit.tohum ?? 1;
let degisiklikler = kayit.degisiklikler ?? [];
let ayarlar;
let plan;
let istem = '';
let kopyaOnceki;
let kayitHatasi = false;

function durum(mesaj) {
  $('durum').textContent = kayitHatasi ? `${mesaj} Tarayıcı bu değişikliği saklayamadı.` : mesaj;
}

function sakla() {
  try {
    localStorage.setItem(anahtar, JSON.stringify({ ayarlar, fiyatlar, tohum, isaretler: [...isaretler], degisiklikler }));
    kayitHatasi = false;
  } catch {
    kayitHatasi = true;
  }
}

function formuDoldur(a) {
  form.reset();
  if (!a) return;
  form.elements.butce.value = String(a.butceTL).replace('.', ',');
  form.elements.gun.value = a.gunSayisi;
  form.elements.kisi.value = a.kisiSayisi;
  form.elements.beslenme.value = a.kisitlar.vegan ? 'vegan' : a.kisitlar.vejetaryen ? 'vejetaryen' : '';
  form.elements.buzdolabi.checked = a.buzdolabi;
  for (const [ad, degerler] of [['ogun', a.ogunler], ['ekipman', a.ekipman], ['alerjen', a.kisitlar.alerjenler]]) {
    for (const input of form.elements[ad]) input.checked = degerler.includes(input.value);
  }
  if (a.kisitlar.vegan || a.kisitlar.vejetaryen || a.kisitlar.alerjenler.length) form.querySelector('details').open = true;
}

function formuOku() {
  const d = new FormData(form);
  const butceTL = fiyatOku(d.get('butce') ?? '');
  form.elements.butce.setCustomValidity(butceTL === null ? 'Geçerli bir TL bütçesi gir.' : '');
  if (!form.reportValidity()) return null;
  const ogunler = d.getAll('ogun');
  $('ogun-hata').hidden = Boolean(ogunler.length);
  if (!ogunler.length) {
    form.elements.ogun[0].focus();
    durum('En az bir öğün seç.');
    return null;
  }
  return {
    butceTL, gunSayisi: Number(d.get('gun')), kisiSayisi: Number(d.get('kisi')), ogunler,
    ekipman: d.getAll('ekipman'), buzdolabi: d.has('buzdolabi'),
    kisitlar: { vegan: d.get('beslenme') === 'vegan', vejetaryen: d.get('beslenme') === 'vejetaryen', alerjenler: d.getAll('alerjen') },
  };
}

function olustur({ yeni = false, baska = false, saklansin = true, odaklan = false } = {}) {
  const secimler = formuOku();
  if (!secimler) return;
  if (yeni && JSON.stringify(secimler) !== JSON.stringify(ayarlar) && ayarlar) {
    isaretler.clear();
    degisiklikler = [];
  }
  if (baska) {
    tohum = (tohum + 1013904223) >>> 0;
    isaretler.clear();
    degisiklikler = [];
  }
  ayarlar = secimler;
  plan = haftalikPlan({ ...ayarlar, tohum, fiyatlar });
  for (const oneri of degisiklikler) plan = oneriUygula(plan, ayarlar, oneri) ?? plan;
  sonucuGoster();
  if (saklansin) {
    sakla();
    durum('Plan hazır.');
  }
  if (odaklan) $('sonuc-baslik').focus();
}

function sonucuGoster() {
  const kalan = Math.max(0, ayarlar.butceTL - plan.toplamMaliyet);
  const ozet = dugum('div', undefined, 'budget');
  for (const [ad, deger] of [['Paket toplamı', plan.toplamMaliyet], ['Bütçe', ayarlar.butceTL], plan.acikTL ? ['Açık', plan.acikTL] : ['Kalan', kalan]]) {
    const parca = dugum('div');
    parca.append(dugum('span', ad), dugum('strong', tl(deger)));
    ozet.append(parca);
  }
  const meter = dugum('meter');
  meter.min = 0;
  meter.max = 1;
  meter.value = plan.israf;
  meter.setAttribute('aria-label', 'Paketlerden kalan oran');
  const israf = dugum('p', `Porsiyon başı ${tl(plan.porsiyonBasiMaliyet)} · Paketlerden kalan %${Math.round(plan.israf * 100)} `, 'hint');
  israf.append(meter);
  const fiyatNotu = dugum('p', `Temsilî örnek fiyatlar (${ornekFiyatTarihi}, market fiyatlarıyla doğrulanmadı) ve düzenlediğin fiyatlarla hesaplandı.`, 'hint');
  const aylik = aylikPay(plan, ayarlar);
  const cebim = dugum('p', undefined, 'hint');
  const cebimBag = dugum('a', `Aylık bütçeme ekle (≈ ${tl(aylik)})`, 'button');
  cebimBag.href = kampusCebimBaglantisi(aylik);
  cebimBag.target = '_blank';
  cebimBag.rel = 'noopener';
  cebim.append(cebimBag, dugum('br'), `Kampüs Cebim’i açar ve gıda gideri olarak ekler. Kişi başı, ${ayarlar.gunSayisi} günlük paket toplamı 30 güne ölçeklenir; paket artığı dahil olduğundan üst sınırdır. Bağlantıya yalnızca tutar girer. Önce Fiyatlar bölümünde kendi market fiyatlarını girmen tahmini gerçekçi yapar.`);
  $('ozet').replaceChildren(ozet, israf, fiyatNotu, cebim);
  for (const u of plan.uyarilar) {
    if (!u.includes('bütçeyi') || plan.acikTL) $('ozet').append(dugum('p', u, 'warning'));
  }
  const notlar = [];
  $('gunler').replaceChildren(...plan.gunler.map(({ gun, ogunler }) => {
    const kart = dugum('article', undefined, 'day');
    kart.append(dugum('h3', `${gun}. gün`));
    for (const oge of ogunler) {
      kart.append(ogunKart(oge));
      if (oge.topluSonra) notlar.push(`${gun}. gün ${oge.tarif.ad} için ${oge.hazirlanacak} porsiyon hazırla. ${ayarlar.kisiSayisi} porsiyonu soğutup buzdolabında sakla ve ${oge.topluSonra.gun}. gün ${oge.topluSonra.ogun} öğününde kullan.`);
    }
    return kart;
  }));
  $('toplu').replaceChildren(dugum('h2', 'Toplu pişirme'), notlar.length
    ? liste('ul', notlar)
    : dugum('p', ayarlar.buzdolabi ? 'Bu menüde sonraki güne ayrılan pişmiş porsiyon yok.' : 'Buzdolabı seçilmediği için pişmiş porsiyonlar sonraki güne ayrılmadı.'));
  onerileriGoster();
  listeyiGoster();
  istem = menuIstemi(plan, ayarlar);
  $('claude-ac').href = claudeBaglantisi(istem) ?? 'https://claude.ai/new';
  $('yanit-sonuc').replaceChildren();
}

function ogunKart(oge) {
  const { tarif, ogun, maliyetTL, topluOnce, pisirilecek } = oge;
  if (!tarif) return dugum('p', `${buyukBasla(ogun)} · Uygun tarif yok`, 'meal');
  const detay = dugum('details', undefined, 'meal');
  const baslik = dugum('summary');
  baslik.append(dugum('span', `${buyukBasla(ogun)} · ${tarif.ad}`, 'meal-name'));
  const hazirlik = topluOnce ? `${topluOnce}. günden ayrılan porsiyon` : `${tarif.sure} dk · ${ekipmanAdlari[tarif.ekipman]}`;
  baslik.append(dugum('span', `${hazirlik} · Malzeme payı ${tl(maliyetTL)}`, 'meta'));
  detay.append(baslik);
  if (pisirilecek.length) {
    detay.append(dugum('p', `${oge.hazirlanacak} porsiyon için`),
      liste('ul', pisirilecek.map(({ id, miktar }) => `${malzeme.get(id).ad} · ${miktarYaz(miktar)} ${malzeme.get(id).birim}`)),
      liste('ol', tarif.adimlar));
  }
  detay.append(dugum('p', tarif.saklama ? `Buzdolabında en fazla ${tarif.saklama} gün.` : 'Hazırladığın gün tüket.', 'meta'));
  detay.append(dugum('p', `Protein kaynağı ${tarif.denge.proteinKaynagi ? 'var' : 'yok'} · Sebze/meyve ${tarif.denge.sebzeMeyvePorsiyonu} porsiyon`, 'meta'));
  return detay;
}

function onerileriGoster() {
  const oneriler = planOnerileri(plan, ayarlar);
  $('oneriler').replaceChildren(dugum('h2', 'Daha ucuz yap'));
  if (!oneriler.length) $('oneriler').append(dugum('p', 'Bu menü için daha ucuz bir tarif uyarlaması bulunamadı.'));
  for (const oneri of oneriler) {
    const kart = dugum('div', undefined, 'meal');
    const fark = oneri.paketTasarrufuTL;
    const paket = fark > 0 ? `Sepette ${tl(fark)} tasarruf` : fark < 0 ? `Sepet ${tl(-fark)} artar` : 'Sepet tutarı aynı kalır';
    kart.append(dugum('p', `${oneri.gun}. gün ${oneri.ogun} · ${oneri.tarif}`),
      dugum('p', `${malzeme.get(oneri.eski).ad} → ${malzeme.get(oneri.yeni).ad}. ${oneri.not}`),
      dugum('p', `Porsiyon malzeme payı ${tl(oneri.tasarrufTL)} azalır · ${paket}`, 'meta'));
    if (fark > 0) {
      const uygula = dugum('button', 'Değişikliği uygula');
      uygula.addEventListener('click', () => {
        const yeni = oneriUygula(plan, ayarlar, oneri);
        if (!yeni) return;
        plan = yeni;
        const { gun, ogun, eski, yeni: id } = oneri;
        degisiklikler.push({ gun, ogun, eski, yeni: id });
        isaretler.delete(eski);
        isaretler.delete(id);
        sonucuGoster();
        $('oneriler').querySelector('h2').tabIndex = -1;
        $('oneriler').querySelector('h2').focus();
        sakla();
        durum('Tarif ve alışveriş listesi güncellendi.');
      });
      kart.append(uygula);
    }
    $('oneriler').append(kart);
  }
}

function listeyiGoster() {
  const gruplar = dugum('div', undefined, 'shop-groups');
  for (const [ad, satirlar] of Object.entries(plan.alisveris.reyonlar)) {
    const grup = dugum('div');
    grup.append(dugum('h3', ad));
    for (const x of satirlar) {
      const satir = dugum('label');
      const isaret = dugum('input');
      isaret.type = 'checkbox';
      isaret.checked = isaretler.has(x.id);
      isaret.addEventListener('change', () => {
        if (isaret.checked) isaretler.add(x.id);
        else isaretler.delete(x.id);
        sakla();
        if (kayitHatasi) durum('Alışveriş işareti güncellendi.');
      });
      const metin = dugum('span', `${x.ad} · ${x.paket} × ${miktarYaz(x.paketMiktari)} ${x.birim}`);
      metin.append(dugum('br'), dugum('span', `${alisGunleri(x)} · Kalan ${miktarYaz(x.kalan)} ${x.birim} · ${tl(x.toplamTL)}`, 'meta'));
      satir.append(isaret, metin);
      grup.append(satir);
    }
    gruplar.append(grup);
  }
  $('liste').replaceChildren(gruplar, dugum('p', `Toplam ${tl(plan.toplamMaliyet)}`));
}

function fiyatTablosu() {
  const arama = $('fiyat-ara').value.trim().toLocaleLowerCase('tr');
  $('fiyat-satirlar').replaceChildren(...malzemeler.filter(m => m.ad.toLocaleLowerCase('tr').includes(arama)).map(m => {
    const satir = dugum('tr');
    const etiket = dugum('th', `${m.ad} · ${miktarYaz(m.paketMiktari)} ${m.birim}`);
    etiket.scope = 'row';
    const hucre = dugum('td');
    const girdi = dugum('input');
    girdi.inputMode = 'decimal';
    girdi.value = String(fiyatlar[m.id] ?? m.ornekFiyatTL).replace('.', ',');
    girdi.setAttribute('aria-label', `${m.ad} paket fiyatı (TL)`);
    girdi.addEventListener('input', () => girdi.setCustomValidity(''));
    girdi.addEventListener('change', () => {
      const fiyat = fiyatOku(girdi.value);
      if (fiyat === null) {
        girdi.setCustomValidity('Sıfırdan büyük bir TL fiyatı gir.');
        girdi.reportValidity();
        durum(`${m.ad} fiyatı kaydedilemedi.`);
        return;
      }
      fiyatlar = { ...fiyatlar, [m.id]: fiyat };
      fiyatDegisti();
    });
    hucre.append(girdi);
    satir.append(etiket, hucre);
    return satir;
  }));
}

function fiyatDegisti() {
  degisiklikler = [];
  isaretler.clear();
  const eski = plan;
  plan = haftalikPlan({ ...ayarlar, tohum, fiyatlar });
  if (eski) sonucuGoster();
  sakla();
  durum('Paket fiyatları ve plan güncellendi.');
}

function gorunum() {
  const fiyatAcik = location.hash === '#fiyatlar';
  $('fiyatlar').hidden = !fiyatAcik;
  $('calisma').hidden = fiyatAcik;
  for (const [ad, secili] of [['plan-baglanti', !fiyatAcik], ['fiyat-baglanti', fiyatAcik]]) {
    if (secili) $(ad).setAttribute('aria-current', 'location');
    else $(ad).removeAttribute('aria-current');
  }
  if (fiyatAcik) $('fiyatlar').focus();
}

function indir(ad, metin, tur) {
  const url = URL.createObjectURL(new Blob([metin], { type: tur }));
  const bag = dugum('a');
  bag.href = url;
  bag.download = ad;
  document.body.append(bag);
  bag.click();
  bag.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function kopyala(metin, ad) {
  const onceki = document.activeElement;
  try {
    await navigator.clipboard.writeText(metin);
    durum(`${ad} kopyalandı.`);
  } catch {
    kopyaOnceki = onceki;
    $('kopya-etiket').textContent = `${ad} · Seçili metni kopyala`;
    $('kopya-metin').value = metin;
    $('kopya').showModal();
    $('kopya-metin').focus();
    $('kopya-metin').select();
  }
}

form.addEventListener('submit', e => {
  e.preventDefault();
  olustur({ yeni: true, odaklan: true });
});
form.elements.butce.addEventListener('input', () => form.elements.butce.setCustomValidity(''));
form.addEventListener('change', () => {
  if ([...form.elements.ogun].some(x => x.checked)) $('ogun-hata').hidden = true;
});
$('baska').addEventListener('click', () => olustur({ yeni: true, baska: true, odaklan: true }));
$('markdown').addEventListener('click', () => kopyala(alisverisMarkdown(plan.alisveris), 'Markdown'));
$('txt').addEventListener('click', () => indir('alisveris.txt', alisverisMarkdown(plan.alisveris), 'text/plain;charset=utf-8'));
$('csv').addEventListener('click', () => indir('alisveris.csv', '\uFEFF' + alisverisCSV(plan.alisveris), 'text/csv;charset=utf-8'));
$('yazdir').addEventListener('click', () => window.print());
$('paylas').addEventListener('click', async () => {
  const adres = paylasimAdresi(location.href, planKodla(ayarlar, tohum, degisiklikler));
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Öğrenci Mutfağı planı', text: 'Bu haftaki menü ve alışveriş listesi:', url: adres });
      durum('Plan bağlantısı paylaşıldı.');
      return;
    } catch (hata) {
      if (hata.name === 'AbortError') return;
    }
  }
  kopyala(adres, 'Plan bağlantısı');
});
$('istem-kopyala').addEventListener('click', () => kopyala(istem, 'İstem'));
$('claude-ac').addEventListener('click', () => {
  if (!claudeBaglantisi(istem)) kopyala(istem, 'Claude’a yapıştırılacak istem');
});
$('kopya-kapat').addEventListener('click', () => $('kopya').close());
$('kopya').addEventListener('close', () => {
  $('kopya-metin').value = '';
  kopyaOnceki?.focus();
});
$('yanit-oku').addEventListener('click', () => {
  const kaynaklar = plan.gunler.flatMap(g => g.ogunler.map(o => o.tarif?.ad).filter(Boolean));
  const yanit = claudeYaniti($('yanit').value, { ...ayarlar, kaynaklar });
  const sonuc = $('yanit-sonuc');
  sonuc.replaceChildren();
  if (!yanit) {
    sonuc.append(dugum('p', 'Uygun menü JSON’u bulunamadı.', 'warning'));
    durum('Claude yanıtı okunamadı.');
    return;
  }
  sonuc.append(dugum('h3', 'Claude’un önerisi'), liste('ul', yanit.menu.map(x => `${x.gun}. gün ${x.ogun} · ${x.tarif}. ${x.gerekce}`)));
  if (yanit.notlar.length) sonuc.append(liste('ul', yanit.notlar));
  if (yanit.degisiklikler.length) sonuc.append(liste('ul', yanit.degisiklikler.map(x => `${x.alinti} → ${x.oneri}`)));
  sonuc.append(dugum('p', `${yanit.atilan} geçersiz öğe atlandı. Öneriyi uygulamadan önce bütçeyi, ekipmanı ve ürün etiketlerini kontrol et.`));
  durum(`Claude önerisi gösterildi. ${yanit.atilan} geçersiz öğe atlandı.`);
});
$('fiyat-dosya').addEventListener('change', async e => {
  const dosya = e.target.files[0];
  if (!dosya) return;
  try {
    if (dosya.size > 400_003) throw new Error('Fiyat CSV dosyası çok büyük.');
    const yeniFiyatlar = fiyatCSVAl(await dosya.text());
    fiyatlar = { ...fiyatlar, ...yeniFiyatlar };
    fiyatTablosu();
    fiyatDegisti();
  } catch (hata) {
    durum(hata.message);
  } finally {
    e.target.value = '';
  }
});
$('fiyat-csv').addEventListener('click', () => indir('paket-fiyatlari.csv', '\uFEFF' + fiyatCSV(fiyatlar), 'text/csv;charset=utf-8'));
$('fiyat-ara').addEventListener('input', fiyatTablosu);
$('fiyat-sifirla').addEventListener('click', () => {
  fiyatlar = {};
  fiyatTablosu();
  fiyatDegisti();
});
$('sil').addEventListener('click', () => {
  if (!window.confirm('Bu tarayıcıdaki plan ayarları, fiyatlar ve alışveriş işaretleri silinsin mi?')) return;
  try {
    localStorage.removeItem(anahtar);
    kayitHatasi = false;
  } catch {
    kayitHatasi = true;
    durum('Kayıt silinemedi.');
    return;
  }
  kayit = {};
  fiyatlar = {};
  isaretler.clear();
  degisiklikler = [];
  tohum = 1;
  $('yanit').value = '';
  $('fiyat-ara').value = '';
  form.querySelector('details').open = false;
  form.elements.butce.setCustomValidity('');
  formuDoldur();
  fiyatTablosu();
  olustur({ saklansin: false });
  durum('Verilerin silindi.');
});
$('fiyat-notu').textContent = `Temsilî örnek fiyatlar (${ornekFiyatTarihi}); market fiyatlarıyla doğrulanmadı ve paket başınadır. Doğru bütçe için kendi marketinin fiyatlarını gir.`;
const adresParametreleri = new URLSearchParams(location.search);
const paylasilan = adresParametreleri.has('plan') ? planCoz(adresParametreleri.get('plan')) : undefined;
if (paylasilan) {
  tohum = paylasilan.tohum;
  degisiklikler = paylasilan.degisiklikler;
  isaretler.clear();
}
formuDoldur(paylasilan?.ayarlar ?? kayit.ayarlar);
fiyatTablosu();
olustur({ saklansin: Boolean(paylasilan) });
if (paylasilan !== undefined) {
  history.replaceState(null, '', location.pathname + location.hash);
  durum(paylasilan
    ? 'Paylaşılan plan açıldı. Tutarlar bu tarayıcıdaki paket fiyatlarıyla hesaplandı; fiyatlar farklıysa menü de değişebilir.'
    : 'Plan bağlantısı okunamadı; kayıtlı planın gösteriliyor.');
}
window.addEventListener('hashchange', gorunum);
gorunum();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
