import type { Language } from './content';

export interface HadithEntry {
  id: string;
  text: Record<Language, string>;
  source: Record<Language, string>;
  topic: Record<Language, string>;
}

/**
 * Curated short, authentic Prophetic Hadiths displayed gracefully
 * when the white & gold "Nur-u İlahi" theme is active.
 */
export const AUTHENTIC_HADITHS: HadithEntry[] = [
  {
    id: 'h-niyyet',
    text: {
      tr: 'Ameller niyetlere göredir. Herkese ancak niyet ettiği şey vardır.',
      en: 'Actions are judged by intentions, and every person will get what they intended.',
    },
    source: { tr: 'Buhârî, Bed’ü’l-Vahy, 1', en: 'Sahih al-Bukhari 1' },
    topic: { tr: 'Niyet', en: 'Intention' },
  },
  {
    id: 'h-tebessum',
    text: {
      tr: 'Mümin kardeşinin yüzüne tebessüm etmen senin için bir sadakadır.',
      en: 'Your smile in the face of your brother is charity.',
    },
    source: { tr: 'Tirmizî, Birr, 36', en: 'Jami at-Tirmidhi 1956' },
    topic: { tr: 'Ahlâk', en: 'Character' },
  },
  {
    id: 'h-kolaylik',
    text: {
      tr: 'Kolaylaştırınız, zorlaştırmayınız; müjdeleyiniz, nefret ettirmeyiniz.',
      en: 'Make things easy and do not make them difficult; give glad tidings and do not drive people away.',
    },
    source: { tr: 'Buhârî, İlim, 11', en: 'Sahih al-Bukhari 69' },
    topic: { tr: 'Rahmet', en: 'Mercy' },
  },
  {
    id: 'h-cemal',
    text: {
      tr: 'Allah güzeldir, güzelliği sever.',
      en: 'Indeed, Allah is Beautiful and loves beauty.',
    },
    source: { tr: 'Müslim, Îmân, 147', en: 'Sahih Muslim 91' },
    topic: { tr: 'Güzellik', en: 'Beauty' },
  },
  {
    id: 'h-merhamet',
    text: {
      tr: 'Merhamet etmeyene merhamet olunmaz.',
      en: 'He who does not show mercy will not be shown mercy.',
    },
    source: { tr: 'Buhârî, Edeb, 18', en: 'Sahih al-Bukhari 6013' },
    topic: { tr: 'Merhamet', en: 'Compassion' },
  },
  {
    id: 'h-guven',
    text: {
      tr: 'Müslüman, dilinden ve elinden Müslümanların zarar görmediği kimsedir.',
      en: 'A Muslim is the one from whose tongue and hands the Muslims are safe.',
    },
    source: { tr: 'Buhârî, Îmân, 4; Müslim, Îmân, 64', en: 'Sahih al-Bukhari 10; Sahih Muslim 40' },
    topic: { tr: 'Güven', en: 'Safety & Trust' },
  },
  {
    id: 'h-ilim',
    text: {
      tr: 'Kim ilim tahsil etmek için bir yola girerse, Allah ona cennete giden yolu kolaylaştırır.',
      en: 'Whoever follows a path in pursuit of knowledge, Allah will make easy for him a path to Paradise.',
    },
    source: { tr: 'Müslim, Zikir, 39', en: 'Sahih Muslim 2699' },
    topic: { tr: 'İlim', en: 'Knowledge' },
  },
  {
    id: 'h-kalp',
    text: {
      tr: 'Şüphesiz Allah sizin sûretlerinize ve mallarınıza bakmaz; fakat kalplerinize ve amellerinize bakar.',
      en: 'Verily Allah does not look at your appearance or your wealth, but He looks at your hearts and your deeds.',
    },
    source: { tr: 'Müslim, Birr, 34', en: 'Sahih Muslim 2564' },
    topic: { tr: 'İhlâs', en: 'Sincerity' },
  },
  {
    id: 'h-sukur',
    text: {
      tr: 'İnsanlara teşekkür etmeyen, Allah’a da şükretmez.',
      en: 'Whoever is not grateful to people is not grateful to Allah.',
    },
    source: { tr: 'Tirmizî, Birr, 35', en: 'Jami at-Tirmidhi 1954' },
    topic: { tr: 'Şükür', en: 'Gratitude' },
  },
  {
    id: 'h-guzel-soz',
    text: {
      tr: 'Güzel söz söylemek de bir sadakadır.',
      en: 'A good word is also charity.',
    },
    source: { tr: 'Buhârî, Cihâd, 128', en: 'Sahih al-Bukhari 2989' },
    topic: { tr: 'Güzel Söz', en: 'Good Speech' },
  },
  {
    id: 'h-temizlik',
    text: {
      tr: 'Temizlik imanın yarısıdır.',
      en: 'Cleanliness is half of faith.',
    },
    source: { tr: 'Müslim, Tahâret, 1', en: 'Sahih Muslim 223' },
    topic: { tr: 'Temizlik', en: 'Purity' },
  },
  {
    id: 'h-dua',
    text: {
      tr: 'Dua, ibadetin ta kendisidir.',
      en: 'Supplication is the very essence of worship.',
    },
    source: { tr: 'Tirmizî, Deavât, 1; Ebû Dâvûd, Vitir, 23', en: 'Jami at-Tirmidhi 3371; Sunan Abi Dawud 1479' },
    topic: { tr: 'Dua', en: 'Supplication' },
  },
];
