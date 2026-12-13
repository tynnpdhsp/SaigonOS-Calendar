// SPDX-License-Identifier: Apache-2.0
export interface SolarDay {
  year: number;
  month: number;
  day: number;
}

export interface LunarDay {
  year: number;
  month: number;
  day: number;
  leap: boolean;
}

export interface LunarMonth {
  year: number;
  month: number;
  leap: boolean;
  start: number;
  length: number;
}

export const VIETNAM_OFFSET = 7;
export const FIRST_YEAR = 1900;
export const LAST_YEAR = 2100;

const RADIAN = Math.PI / 180;
const SYNODIC_MONTH = 29.530588861;
const TROPICAL_YEAR = 365.2422;
const STEMS = ["Canh", "Tân", "Nhâm", "Quý", "Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ"];
const BRANCHES = ["Thân", "Dậu", "Tuất", "Hợi", "Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi"];

const NEW_MOON_TERMS: [number, number, number, number, number][] = [
  [-0.4072, 0, 1, 0, 0],
  [0.17241, 1, 0, 1, 0],
  [0.01608, 0, 2, 0, 0],
  [0.01039, 0, 0, 0, 2],
  [0.00739, 1, 1, -1, 0],
  [-0.00514, 1, 1, 1, 0],
  [0.00208, 2, 0, 2, 0],
  [-0.00111, 0, 1, 0, -2],
  [-0.00057, 0, 1, 0, 2],
  [0.00056, 1, 2, 1, 0],
  [-0.00042, 0, 3, 0, 0],
  [0.00042, 1, 0, 1, 2],
  [0.00038, 1, 0, 1, -2],
  [-0.00024, 1, 2, -1, 0],
  [-0.00007, 0, 1, 2, 0],
  [0.00004, 0, 2, 0, -2],
  [0.00004, 0, 0, 3, 0],
  [0.00003, 0, 1, 1, -2],
  [0.00003, 0, 2, 0, 2],
  [-0.00003, 0, 1, 1, 2],
  [0.00003, 0, 1, -1, 2],
  [-0.00002, 0, 1, -1, -2],
  [-0.00002, 0, 3, 1, 0],
  [0.00002, 0, 4, 0, 0],
];

const PLANETARY_TERMS: [number, number, number, number][] = [
  [0.000325, 299.77, 0.107408, -0.009173],
  [0.000165, 251.88, 0.016321, 0],
  [0.000164, 251.83, 26.651886, 0],
  [0.000126, 349.42, 36.412478, 0],
  [0.00011, 84.66, 18.206239, 0],
  [0.000062, 141.74, 53.303771, 0],
  [0.00006, 207.14, 2.453732, 0],
  [0.000056, 154.84, 7.30686, 0],
  [0.000047, 34.52, 27.261239, 0],
  [0.000042, 207.19, 0.121824, 0],
  [0.00004, 291.34, 1.844379, 0],
  [0.000037, 161.72, 24.198154, 0],
  [0.000035, 239.56, 25.513099, 0],
  [0.000023, 331.55, 3.592518, 0],
];

export function julianDay(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

export function fromJulianDay(jdn: number): SolarDay {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  return {
    year: 100 * b + d - 4800 + Math.floor(m / 10),
    month: m + 3 - 12 * Math.floor(m / 10),
    day: e - Math.floor((153 * m + 2) / 5) + 1,
  };
}

function deltaT(jde: number): number {
  const y = 2000 + (jde - 2451545) / 365.25;
  if (y < 1920) {
    const t = y - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  if (y < 1941) {
    const t = y - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t ** 2 + 0.0020936 * t ** 3;
  }
  if (y < 1961) {
    const t = y - 1950;
    return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547;
  }
  if (y < 1986) {
    const t = y - 1975;
    return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718;
  }
  if (y < 2005) {
    const t = y - 2000;
    return 63.86 + 0.3345 * t - 0.060374 * t ** 2 + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5;
  }
  if (y < 2050) {
    const t = y - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t ** 2;
  }
  return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
}

function newMoon(k: number): number {
  const t = k / 1236.85;
  const e = 1 - 0.002516 * t - 0.0000074 * t ** 2;
  const sun = (2.5534 + 29.1053567 * k - 0.0000014 * t ** 2 - 0.00000011 * t ** 3) * RADIAN;
  const moon = (201.5643 + 385.81693528 * k + 0.0107582 * t ** 2 + 0.00001238 * t ** 3 - 0.000000058 * t ** 4) * RADIAN;
  const latitude = (160.7108 + 390.67050284 * k - 0.0016118 * t ** 2 - 0.00000227 * t ** 3 + 0.000000011 * t ** 4) * RADIAN;
  const node = (124.7746 - 1.56375588 * k + 0.0020672 * t ** 2 + 0.00000215 * t ** 3) * RADIAN;
  let jde = 2451550.09766 + SYNODIC_MONTH * k + 0.00015437 * t ** 2 - 0.00000015 * t ** 3 + 0.00000000073 * t ** 4;
  for (const [factor, power, m, s, f] of NEW_MOON_TERMS) {
    jde += factor * e ** power * Math.sin(m * moon + s * sun + f * latitude);
  }
  jde -= 0.00017 * Math.sin(node);
  for (const [factor, base, rate, square] of PLANETARY_TERMS) {
    jde += factor * Math.sin((base + rate * k + square * t ** 2) * RADIAN);
  }
  return jde;
}

function sunLongitude(jde: number): number {
  const t = (jde - 2451545) / 36525;
  const old = (jde - 2415020) / 36525;
  const mean = 280.46646 + 36000.76983 * t + 0.0003032 * t ** 2;
  const anomaly = (357.52911 + 35999.05029 * t - 0.0001537 * t ** 2) * RADIAN;
  const center =
    (1.914602 - 0.004817 * t - 0.000014 * t ** 2) * Math.sin(anomaly) +
    (0.019993 - 0.000101 * t) * Math.sin(2 * anomaly) +
    0.000289 * Math.sin(3 * anomaly);
  const perturbations =
    0.00134 * Math.cos((153.23 + 22518.7541 * old) * RADIAN) +
    0.00154 * Math.cos((216.57 + 45037.5082 * old) * RADIAN) +
    0.002 * Math.cos((312.69 + 32964.3577 * old) * RADIAN) +
    0.00179 * Math.sin((350.74 + 445267.1142 * old - 0.00144 * old ** 2) * RADIAN) +
    0.00178 * Math.sin((231.19 + 20.2 * old) * RADIAN);
  const node = (125.04452 - 1934.136261 * t) * RADIAN;
  const sunMean = (280.4665 + 36000.7698 * t) * RADIAN;
  const moonMean = (218.3165 + 481267.8813 * t) * RADIAN;
  const nutation = (-17.2 * Math.sin(node) - 1.32 * Math.sin(2 * sunMean) - 0.23 * Math.sin(2 * moonMean) + 0.21 * Math.sin(2 * node)) / 3600;
  const longitude = mean + center + perturbations + nutation - 0.00569;
  return ((longitude % 360) + 360) % 360;
}

function localDay(jde: number, offset: number): number {
  return Math.floor(jde - deltaT(jde) / 86400 + 0.5 + offset / 24);
}

function newMoonDay(k: number, offset: number): number {
  return localDay(newMoon(k), offset);
}

function dayStart(jdn: number, offset: number): number {
  const ut = jdn - 0.5 - offset / 24;
  return ut + deltaT(ut) / 86400;
}

function majorTerm(jdn: number, offset: number): number {
  return Math.floor(sunLongitude(dayStart(jdn, offset)) / 30);
}

function termInstant(longitude: number, guess: number): number {
  let jde = guess;
  for (let step = 0; step < 50; step += 1) {
    const gap = ((((longitude - sunLongitude(jde)) % 360) + 540) % 360) - 180;
    jde += (gap * TROPICAL_YEAR) / 360;
    if (Math.abs(gap) < 1e-7) {
      break;
    }
  }
  return jde;
}

export function solarTermDay(year: number, longitude: number, offset = VIETNAM_OFFSET): SolarDay {
  const shift = longitude > 270 ? -TROPICAL_YEAR : 0;
  const guess = julianDay(year, 3, 21) + (longitude / 360) * TROPICAL_YEAR + shift;
  return fromJulianDay(localDay(termInstant(longitude, guess), offset));
}

function monthOf(jdn: number, offset: number): { k: number; start: number } {
  let k = Math.floor((jdn - 2451550.1) / SYNODIC_MONTH);
  while (newMoonDay(k + 1, offset) <= jdn) {
    k += 1;
  }
  while (newMoonDay(k, offset) > jdn) {
    k -= 1;
  }
  return { k, start: newMoonDay(k, offset) };
}

function eleventhMonth(year: number, offset: number): { k: number; start: number } {
  const solstice = localDay(termInstant(270, julianDay(year, 12, 21)), offset);
  return monthOf(solstice, offset);
}

const spans = new Map<string, LunarMonth[]>();

function span(year: number, offset: number): LunarMonth[] {
  const key = `${year}:${offset}`;
  const known = spans.get(key);
  if (known) {
    return known;
  }
  const from = eleventhMonth(year, offset);
  const to = eleventhMonth(year + 1, offset);
  const starts: number[] = [];
  for (let k = from.k; k < to.k; k += 1) {
    starts.push(newMoonDay(k, offset));
  }
  starts.push(to.start);
  const count = starts.length - 1;
  let leapAt = -1;
  if (count === 13) {
    for (let i = 1; i < count; i += 1) {
      if (majorTerm(starts[i]!, offset) === majorTerm(starts[i + 1]!, offset)) {
        leapAt = i;
        break;
      }
    }
  }
  const months: LunarMonth[] = [];
  let month = 11;
  let lunarYear = year;
  for (let i = 0; i < count; i += 1) {
    const leap = i === leapAt;
    if (i > 0 && !leap) {
      month = (month % 12) + 1;
      if (month === 1) {
        lunarYear = year + 1;
      }
    }
    months.push({ year: lunarYear, month, leap, start: starts[i]!, length: starts[i + 1]! - starts[i]! });
  }
  spans.set(key, months);
  return months;
}

export function lunarYear(year: number, offset = VIETNAM_OFFSET): LunarMonth[] {
  return [...span(year - 1, offset), ...span(year, offset)].filter((month) => month.year === year);
}

export function toLunar(solar: SolarDay, offset = VIETNAM_OFFSET): LunarDay {
  const jdn = julianDay(solar.year, solar.month, solar.day);
  const candidates = [...span(solar.year - 1, offset), ...span(solar.year, offset)];
  const found = candidates.find((month) => month.start <= jdn && jdn < month.start + month.length);
  if (!found) {
    throw new RangeError(`Không tính được âm lịch của ngày ${solar.day}/${solar.month}/${solar.year}`);
  }
  return { year: found.year, month: found.month, day: jdn - found.start + 1, leap: found.leap };
}

export function toSolar(lunar: LunarDay, offset = VIETNAM_OFFSET): SolarDay | null {
  const found = lunarYear(lunar.year, offset).find((month) => month.month === lunar.month && month.leap === lunar.leap);
  if (!found || lunar.day < 1 || lunar.day > found.length) {
    return null;
  }
  return fromJulianDay(found.start + lunar.day - 1);
}

export function yearName(year: number): string {
  return `${STEMS[year % 10]} ${BRANCHES[year % 12]}`;
}
