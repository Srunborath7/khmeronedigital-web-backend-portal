export const KHMER_LUNAR_MONTHS = [
  'មិគសិរ',
  'បុស្ស',
  'មាឃ',
  'ផល្គុន',
  'ចេត្រ',
  'ពិសាខ',
  'ជេស្ឋ',
  'អាសាឍ',
  'ស្រាពណ៍',
  'ភទ្របទ',
  'អស្សុជ',
  'កត្តិក',
  'បឋមាសាឍ',
  'ទុតិយាសាឍ',
] as const;

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

export function toKhmerDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => KHMER_DIGITS[Number(d)] ?? d);
}

function getAharkun(be: number): number {
  return Math.floor((be * 292207 + 499) / 800) + 4;
}

function getKromathopol(be: number): number {
  return 800 - ((be * 292207 + 499) % 800);
}

function getAvoman(be: number): number {
  return (getAharkun(be) * 11 + 25) % 692;
}

function getBodithey(be: number): number {
  const ah = getAharkun(be);
  return (Math.floor((ah * 11 + 25) / 692) + ah + 29) % 30;
}

function isAdhikameas(be: number): boolean {
  const b = getBodithey(be);
  const bn = getBodithey(be + 1);
  if (b === 25 && bn === 5) return false;
  if (b === 24 && bn === 6) return true;
  return b >= 25 || b <= 5;
}

function isChanthathikavorea(be: number): boolean {
  const av = getAvoman(be);
  const k = getKromathopol(be);
  if (isAdhikameas(be)) return false;
  if (k <= 207) return av < 127;
  return av < 137;
}

function getProtetinLeap(be: number): 0 | 1 | 2 {
  if (isAdhikameas(be)) return 1;
  if (isChanthathikavorea(be)) return 2;
  if (
    isAdhikameas(be - 1) &&
    getKromathopol(be - 1) <= 207 &&
    getAvoman(be - 1) < 127
  ) {
    return 2;
  }
  return 0;
}

function daysInKhmerMonth(monthIdx: number, be: number): number {
  if (monthIdx === 6 && getProtetinLeap(be) === 2) return 30;
  if (monthIdx === 12 || monthIdx === 13) return 30;
  return monthIdx % 2 === 0 ? 29 : 30;
}

function nextKhmerMonth(monthIdx: number, be: number): number {
  if (monthIdx === 6 && getProtetinLeap(be) === 1) return 12;
  if (monthIdx === 12) return 13;
  if (monthIdx === 13) return 8;
  if (monthIdx === 7) return 8;
  return (monthIdx + 1) % 12;
}

function prevKhmerMonth(monthIdx: number, be: number): number {
  if (monthIdx === 8) {
    if (getProtetinLeap(be) === 1) return 13;
    return 7;
  }
  if (monthIdx === 13) return 12;
  if (monthIdx === 12) return 6;
  return (monthIdx + 11) % 12;
}

const ANIMAL_YEARS = [
  'រោង',
  'ម្សាញ់',
  'មមី',
  'មមែ',
  'វក',
  'រកា',
  'ច',
  'កុរ',
  'ជូត',
  'ឆ្លូវ',
  'ខាល',
  'ថោះ',
] as const;

export function getKhmerAnimalYear(beYear: number): string {
  return `ឆ្នាំ${ANIMAL_YEARS[((beYear % 12) + 12) % 12]}`;
}

export interface KhmerLunarDate {
  day: number; // 1..15
  isWaxing: boolean; // កើត vs រោច
  phaseLabel: string; // e.g. "៨ កើត"
  monthName: string; // e.g. "មិគសិរ"
  beYear: number; // e.g. 2570
  animalYear: string; // e.g. "ឆ្នាំមមី"
  isSilaDay: boolean; // ថ្ងៃសីល (8 កើត, 15 កើត, 8 រោច, 14/15 រោច)
  isKoarDay: boolean; // ថ្ងៃកោរ (day before ថ្ងៃសីល)
  isFullMoon: boolean; // ១៥ កើត
  isNewMoon: boolean; // ១៤/១៥ រោច
  fullLabel: string; // e.g. "៨ កើត ខែមិគសិរ ព.ស. ២៥៧០"
}

// Verified anchor: 2025-11-05 = ១៥ កើត ខែកត្តិក ព.ស. ២៥៦៩
const ANCHOR_UTC = Date.UTC(2025, 10, 5);
const ANCHOR_DAY_IDX = 14; // 0-indexed (15 កើត)
const ANCHOR_MONTH_IDX = 11; // កត្តិក
const ANCHOR_BE = 2569;

const cache = new Map<string, KhmerLunarDate>();

export function getKhmerLunarDate(dateStr: string): KhmerLunarDate {
  const cached = cache.get(dateStr);
  if (cached) return cached;

  const [ty, tm, td] = dateStr.split('-').map(Number);
  const targetUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const diffDays = Math.round((targetUtc - ANCHOR_UTC) / 86400000);

  let day = ANCHOR_DAY_IDX;
  let m = ANCHOR_MONTH_IDX;
  let be = ANCHOR_BE;

  if (diffDays >= 0) {
    for (let i = 0; i < diffDays; i += 1) {
      day += 1;
      if (m === 5 && day === 15) be += 1;
      const dim = daysInKhmerMonth(m, be);
      if (day >= dim) {
        day = 0;
        m = nextKhmerMonth(m, be);
      }
    }
  } else {
    for (let i = 0; i < -diffDays; i += 1) {
      if (day === 0) {
        m = prevKhmerMonth(m, be);
        const dim = daysInKhmerMonth(m, be);
        day = dim - 1;
      } else {
        if (m === 5 && day === 15) be -= 1;
        day -= 1;
      }
    }
  }

  const dim = daysInKhmerMonth(m, be);
  const isWaxing = day < 15;
  const lunarDay = isWaxing ? day + 1 : day - 14;
  const phaseWord = isWaxing ? 'កើត' : 'រោច';
  const phaseLabel = `${toKhmerDigits(lunarDay)} ${phaseWord}`;
  const monthName = KHMER_LUNAR_MONTHS[m] ?? 'មិគសិរ';

  const isFullMoon = isWaxing && lunarDay === 15;
  const isNewMoon = !isWaxing && day === dim - 1;
  const isSilaDay =
    (isWaxing && (lunarDay === 8 || lunarDay === 15)) ||
    (!isWaxing && (lunarDay === 8 || isNewMoon));
  const isKoarDay =
    (isWaxing && (lunarDay === 7 || lunarDay === 14)) ||
    (!isWaxing && (lunarDay === 7 || day === dim - 2));
  const animalYear = getKhmerAnimalYear(be);

  const result: KhmerLunarDate = {
    day: lunarDay,
    isWaxing,
    phaseLabel,
    monthName,
    beYear: be,
    animalYear,
    isSilaDay,
    isKoarDay,
    isFullMoon,
    isNewMoon,
    fullLabel: `${phaseLabel} ខែ${monthName} ${animalYear} ព.ស. ${toKhmerDigits(be)}`,
  };

  cache.set(dateStr, result);
  return result;
}
