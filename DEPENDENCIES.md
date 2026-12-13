<!-- SPDX-License-Identifier: Apache-2.0 -->
# Thư viện và gói phụ thuộc

File này liệt kê các thư viện và công cụ mà ứng dụng sử dụng. Mỗi dòng ghi phiên bản, giấy phép, mô tả và nguồn. File do lệnh `npm run deps` tạo ra từ `package.json` và `package-lock.json`. Không sửa trực tiếp file này.

Ứng dụng chạy trên [SaigonOS](https://github.com/tynnpdhsp/SaigonOS), một dự án dùng giấy phép Apache-2.0. Ứng dụng không đóng gói phần mềm nào của SaigonOS.

## Thư viện đi kèm ứng dụng

Ứng dụng chưa dùng thư viện nào.

## Công cụ phát triển

Các công cụ này chỉ dùng khi phát triển và khi chạy CI. Chúng không được cài đặt cùng ứng dụng. Bảng liệt kê công cụ khai báo trực tiếp trong `package.json` và công cụ `reuse` được cài bằng pip. Phụ thuộc gián tiếp của các công cụ npm nằm trong `package-lock.json`.

| Công cụ | Phiên bản | Giấy phép | Mô tả | Nguồn |
|---|---|---|---|---|
| @types/node | 24.19.5 | MIT | Khai báo kiểu cho các API của Node.js | https://www.npmjs.com/package/@types/node/v/24.19.5 |
| @types/pg | 8.23.1 | MIT | Khai báo kiểu cho thư viện pg | https://www.npmjs.com/package/@types/pg/v/8.23.1 |
| pg | 8.23.1 | MIT | Kết nối PostgreSQL trong unit test của các file SQL | https://www.npmjs.com/package/pg/v/8.23.1 |
| reuse | 6.3.0 | Apache-2.0 AND CC0-1.0 AND CC-BY-SA-4.0 AND GPL-3.0-or-later | Kiểm tra thông tin giấy phép của mọi file | https://pypi.org/project/reuse/6.3.0/ |
| typescript | 7.0.2 | Apache-2.0 | Kiểm tra kiểu của mã TypeScript | https://www.npmjs.com/package/typescript/v/7.0.2 |

## Hình ảnh

Ảnh bìa mặc định của 12 tháng nằm trong thư mục `web/public/banners`. Ảnh được lấy từ Wikimedia Commons, cắt theo tỷ lệ 5:2, thu nhỏ còn 1600 × 640 px, giảm độ bão hòa màu 12% rồi chuyển sang WebP. Tác giả và giấy phép của từng ảnh được khai trong `REUSE.toml` và trong file [web/src/model/banners.ts](web/src/model/banners.ts).

| Hình | Giấy phép | Tác giả | Mô tả | Nguồn |
|---|---|---|---|---|
| 01.webp | CC0-1.0 | Vitali Seminenko | Ảnh bìa tháng 1: Hoa trắng nở dưới trời xanh | https://commons.wikimedia.org/wiki/File:Brilliant-blue-sky-blossom_(Unsplash).jpg |
| 02.webp | CC0-1.0 | lumoplank | Ảnh bìa tháng 2: Hoa đào | https://commons.wikimedia.org/wiki/File:Alishan,_Part_II_-_Alishan5306.jpg |
| 03.webp | CC0-1.0 | David Mead | Ảnh bìa tháng 3: Hoa gạo | https://commons.wikimedia.org/wiki/File:Flower_of_red_cotton_tree_(Bombax_ceiba).jpg |
| 04.webp | CC-BY-4.0 | Jun Jie Yam | Ảnh bìa tháng 4: Đồng lúa xanh | https://commons.wikimedia.org/wiki/File:Green_Rice_Fields_in_Luye,_Taiwan_-_June_2023.jpg |
| 05.webp | CC-BY-4.0 | Ligocsicnarf89 | Ảnh bìa tháng 5: Hoa phượng | https://commons.wikimedia.org/wiki/File:4_Delonix_regia-6.jpg |
| 06.webp | CC0-1.0 | Hong Zhang | Ảnh bìa tháng 6: Hoa sen | https://commons.wikimedia.org/wiki/File:Lotus_flower_(978659).jpg |
| 07.webp | CC0-1.0 | lumoplank | Ảnh bìa tháng 7: Biển Phú Quốc | https://commons.wikimedia.org/wiki/File:Phu_Quoc_-_PhuQuoc10277.jpg |
| 08.webp | CC-BY-4.0 | Clumsyninja | Ảnh bìa tháng 8: Hoa súng | https://commons.wikimedia.org/wiki/File:Waterlily_(8677125409).jpg |
| 09.webp | CC-PDM-1.0 | BacLuong | Ảnh bìa tháng 9: Lúa chín trên ruộng bậc thang Yên Minh, Hà Giang | https://commons.wikimedia.org/wiki/File:Autumn_comes_on_TerraceField-YenMinh_HaGiang_Vietnam.jpg |
| 10.webp | CC0-1.0 | Vsatinet | Ảnh bìa tháng 10: Cỏ lau | https://commons.wikimedia.org/wiki/File:Wild_cereal_in_autumn.jpg |
| 11.webp | CC0-1.0 | David E Mead | Ảnh bìa tháng 11: Hoa dã quỳ | https://commons.wikimedia.org/wiki/File:Mexican_sunflower_(Tithonia_diversifolia)_Ereke_Buton_Island_03.jpg |
| 12.webp | CC-PDM-1.0 | N. Lewis, Shenandoah National Park | Ảnh bìa tháng 12: Băng giá trên núi lúc bình minh | https://commons.wikimedia.org/wiki/File:Winter_Sunrise_Pinnacles_Overlook_(52768200246).jpg |

## Quy tắc về giấy phép

- Mỗi thư viện, công cụ và hình ảnh giữ nguyên giấy phép gốc.
- Thư viện đi kèm ứng dụng chỉ được dùng các giấy phép 0BSD, Apache-2.0, BSD-2-Clause, BSD-3-Clause, ISC và MIT.
- Công cụ phát triển được dùng thêm CC-BY-SA-4.0, CC0-1.0 và GPL-3.0-or-later. Các công cụ này không được phân phối cùng ứng dụng nên không ảnh hưởng đến giấy phép Apache-2.0 của ứng dụng.
- Hình ảnh lấy từ nơi khác chỉ được dùng CC0-1.0, CC-BY-4.0 và CC-PDM-1.0. Ảnh theo CC-BY-4.0 được ghi tên tác giả, giấy phép và nguồn ngay trên giao diện.
- Lệnh `npm run deps -- --check` báo lỗi khi gặp giấy phép khác, khi thư viện khai báo trực tiếp chưa có mô tả, khi ảnh bìa chưa có tác giả và giấy phép hoặc khi file này lệch với lock file. Lệnh cũng báo lỗi khi CI hoặc CONTRIBUTING.md cài `reuse` khác phiên bản trong bảng.
- Ứng dụng không sao chép và không sửa mã nguồn của dự án khác.
