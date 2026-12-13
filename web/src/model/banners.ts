// SPDX-License-Identifier: Apache-2.0
export type BannerLicense = "CC0-1.0" | "CC-BY-4.0" | "CC-PDM-1.0";

export interface Banner {
  month: number;
  subject: string;
  author: string;
  year: number;
  license: BannerLicense;
  source: string;
}

export const BANNER_LICENSES: Record<BannerLicense, { name: string; url: string }> = {
  "CC0-1.0": { name: "CC0 1.0", url: "https://creativecommons.org/publicdomain/zero/1.0/" },
  "CC-BY-4.0": { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
  "CC-PDM-1.0": { name: "Public Domain Mark 1.0", url: "https://creativecommons.org/publicdomain/mark/1.0/" },
};

export const BANNERS: Banner[] = [
  {
    month: 1,
    subject: "Hoa trắng nở dưới trời xanh",
    author: "Vitali Seminenko",
    year: 2016,
    license: "CC0-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Brilliant-blue-sky-blossom_(Unsplash).jpg",
  },
  {
    month: 2,
    subject: "Hoa đào",
    author: "lumoplank",
    year: 2025,
    license: "CC0-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Alishan,_Part_II_-_Alishan5306.jpg",
  },
  {
    month: 3,
    subject: "Hoa gạo",
    author: "David Mead",
    year: 2015,
    license: "CC0-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Flower_of_red_cotton_tree_(Bombax_ceiba).jpg",
  },
  {
    month: 4,
    subject: "Đồng lúa xanh",
    author: "Jun Jie Yam",
    year: 2023,
    license: "CC-BY-4.0",
    source: "https://commons.wikimedia.org/wiki/File:Green_Rice_Fields_in_Luye,_Taiwan_-_June_2023.jpg",
  },
  {
    month: 5,
    subject: "Hoa phượng",
    author: "Ligocsicnarf89",
    year: 2026,
    license: "CC-BY-4.0",
    source: "https://commons.wikimedia.org/wiki/File:4_Delonix_regia-6.jpg",
  },
  {
    month: 6,
    subject: "Hoa sen",
    author: "Hong Zhang",
    year: 2015,
    license: "CC0-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Lotus_flower_(978659).jpg",
  },
  {
    month: 7,
    subject: "Biển Phú Quốc",
    author: "lumoplank",
    year: 2026,
    license: "CC0-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Phu_Quoc_-_PhuQuoc10277.jpg",
  },
  {
    month: 8,
    subject: "Hoa súng",
    author: "Clumsyninja",
    year: 2015,
    license: "CC-BY-4.0",
    source: "https://commons.wikimedia.org/wiki/File:Waterlily_(8677125409).jpg",
  },
  {
    month: 9,
    subject: "Lúa chín trên ruộng bậc thang Yên Minh, Hà Giang",
    author: "BacLuong",
    year: 2018,
    license: "CC-PDM-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Autumn_comes_on_TerraceField-YenMinh_HaGiang_Vietnam.jpg",
  },
  {
    month: 10,
    subject: "Cỏ lau",
    author: "Vsatinet",
    year: 2026,
    license: "CC0-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Wild_cereal_in_autumn.jpg",
  },
  {
    month: 11,
    subject: "Hoa dã quỳ",
    author: "David E Mead",
    year: 2019,
    license: "CC0-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Mexican_sunflower_(Tithonia_diversifolia)_Ereke_Buton_Island_03.jpg",
  },
  {
    month: 12,
    subject: "Băng giá trên núi lúc bình minh",
    author: "N. Lewis, Shenandoah National Park",
    year: 2015,
    license: "CC-PDM-1.0",
    source: "https://commons.wikimedia.org/wiki/File:Winter_Sunrise_Pinnacles_Overlook_(52768200246).jpg",
  },
];

export function bannerFile(month: number): string {
  return `banners/${String(month).padStart(2, "0")}.webp`;
}
