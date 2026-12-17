// Plan maliyetini Kampüs Cebim'e aylık gıda gideri olarak aktarır (yalnızca tutar ve ad bağlantıya girer).
export const KAMPUS_CEBIM = 'https://oguzhankaygin.github.io/kampus-cebim/';

export function aylikPay(plan, ayarlar) {
  const kisi = Math.max(1, ayarlar.kisiSayisi || 1);
  const gun = Math.max(1, ayarlar.gunSayisi || 7);
  return Math.round(plan.toplamMaliyet / kisi / gun * 30);
}

export function kampusCebimBaglantisi(tutar) {
  return `${KAMPUS_CEBIM}#?gider=1&${new URLSearchParams({ ad: 'Mutfak (Öğrenci Mutfağı planı)', tutar: String(tutar), kategori: 'Gıda' })}`;
}
