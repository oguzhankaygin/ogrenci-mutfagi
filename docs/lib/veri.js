import malzemeVerisi from '../data/malzemeler.json' with { type: 'json' };
import tarifler from '../data/tarifler.json' with { type: 'json' };

export const { malzemeler, ornekFiyatTarihi } = malzemeVerisi;
export { tarifler };
export const malzeme = new Map(malzemeler.map(m => [m.id, m]));
export const ogunAdlari = ['kahvaltı', 'öğle', 'akşam', 'atıştırmalık'];
export const ekipmanAdlari = {
  isitici: 'Su ısıtıcısı', mikrodalga: 'Mikrodalga', ocak: 'Ocak', firinsiz: 'Pişirme gerektirmez',
};
export function uygun(mu, { vegan, vejetaryen, alerjenler = [] } = {}) {
  return (!vegan || mu.vegan) && (!vejetaryen || mu.vejetaryen)
    && !mu.alerjenler.some(a => alerjenler.includes(a));
}
export const tl = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format;
export const miktarYaz = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 4 }).format;
export const buyukBasla = s => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
export const paketKurusu = (m, fiyatlar = {}) => Math.round((fiyatlar[m.id] ?? m.ornekFiyatTL) * 100);
