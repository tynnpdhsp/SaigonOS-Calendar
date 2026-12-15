<!-- SPDX-License-Identifier: Apache-2.0 -->
# Thư viện và gói phụ thuộc

File này liệt kê các thư viện và công cụ mà ứng dụng sử dụng. Mỗi dòng ghi phiên bản, giấy phép, mô tả và nguồn. File do lệnh `npm run deps` tạo ra từ `package.json` và `package-lock.json`. Không sửa trực tiếp file này.

Ứng dụng chạy trên [SaigonOS](https://github.com/tynnpdhsp/SaigonOS), một dự án dùng giấy phép Apache-2.0. Ứng dụng không đóng gói phần mềm nào của SaigonOS.

## Thư viện đi kèm ứng dụng

Các thư viện này được npm tải về và đóng gói vào giao diện khi build trên máy cài đặt, không nằm trong file release. Danh sách được lấy từ `package-lock.json`, kể cả phụ thuộc gián tiếp.

| Thư viện | Phiên bản | Giấy phép | Mô tả | Nguồn |
|---|---|---|---|---|
| @ant-design/colors | 8.0.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@ant-design/colors/v/8.0.1 |
| @ant-design/cssinjs | 2.1.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@ant-design/cssinjs/v/2.1.2 |
| @ant-design/cssinjs-utils | 2.1.3 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@ant-design/cssinjs-utils/v/2.1.3 |
| @ant-design/fast-color | 3.0.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@ant-design/fast-color/v/3.0.1 |
| @ant-design/icons | 6.3.4 | MIT | Biểu tượng dạng nét của Ant Design | https://www.npmjs.com/package/@ant-design/icons/v/6.3.4 |
| @ant-design/icons-svg | 4.6.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@ant-design/icons-svg/v/4.6.0 |
| @ant-design/react-slick | 2.0.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@ant-design/react-slick/v/2.0.0 |
| @babel/runtime | 7.29.19 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@babel/runtime/v/7.29.19 |
| @babel/runtime | 8.1.7 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@babel/runtime/v/8.1.7 |
| @emotion/hash | 0.8.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@emotion/hash/v/0.8.0 |
| @emotion/unitless | 0.7.5 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@emotion/unitless/v/0.7.5 |
| @napi-rs/canvas | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas/v/1.2.1 |
| @napi-rs/canvas-android-arm64 | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-android-arm64/v/1.2.1 |
| @napi-rs/canvas-darwin-arm64 | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-darwin-arm64/v/1.2.1 |
| @napi-rs/canvas-darwin-x64 | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-darwin-x64/v/1.2.1 |
| @napi-rs/canvas-linux-arm-gnueabihf | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-linux-arm-gnueabihf/v/1.2.1 |
| @napi-rs/canvas-linux-arm64-gnu | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-linux-arm64-gnu/v/1.2.1 |
| @napi-rs/canvas-linux-arm64-musl | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-linux-arm64-musl/v/1.2.1 |
| @napi-rs/canvas-linux-riscv64-gnu | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-linux-riscv64-gnu/v/1.2.1 |
| @napi-rs/canvas-linux-x64-gnu | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-linux-x64-gnu/v/1.2.1 |
| @napi-rs/canvas-linux-x64-musl | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-linux-x64-musl/v/1.2.1 |
| @napi-rs/canvas-win32-arm64-msvc | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-win32-arm64-msvc/v/1.2.1 |
| @napi-rs/canvas-win32-x64-msvc | 1.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@napi-rs/canvas-win32-x64-msvc/v/1.2.1 |
| @protobufjs/aspromise | 1.1.2 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/aspromise/v/1.1.2 |
| @protobufjs/base64 | 1.1.2 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/base64/v/1.1.2 |
| @protobufjs/codegen | 2.0.5 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/codegen/v/2.0.5 |
| @protobufjs/eventemitter | 1.1.1 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/eventemitter/v/1.1.1 |
| @protobufjs/fetch | 1.1.1 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/fetch/v/1.1.1 |
| @protobufjs/float | 1.0.2 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/float/v/1.0.2 |
| @protobufjs/path | 1.1.2 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/path/v/1.1.2 |
| @protobufjs/pool | 1.1.0 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/pool/v/1.1.0 |
| @protobufjs/utf8 | 1.1.2 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@protobufjs/utf8/v/1.1.2 |
| @rc-component/async-validator | 6.0.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/async-validator/v/6.0.1 |
| @rc-component/cascader | 1.26.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/cascader/v/1.26.0 |
| @rc-component/checkbox | 2.0.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/checkbox/v/2.0.0 |
| @rc-component/collapse | 1.3.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/collapse/v/1.3.0 |
| @rc-component/color-picker | 3.1.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/color-picker/v/3.1.1 |
| @rc-component/context | 2.0.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/context/v/2.0.2 |
| @rc-component/dialog | 1.10.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/dialog/v/1.10.0 |
| @rc-component/drawer | 1.4.4 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/drawer/v/1.4.4 |
| @rc-component/dropdown | 2.0.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/dropdown/v/2.0.2 |
| @rc-component/form | 1.8.6 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/form/v/1.8.6 |
| @rc-component/image | 1.10.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/image/v/1.10.1 |
| @rc-component/input | 1.4.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/input/v/1.4.2 |
| @rc-component/input-number | 1.8.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/input-number/v/1.8.1 |
| @rc-component/listy | 1.5.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/listy/v/1.5.0 |
| @rc-component/mentions | 1.14.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/mentions/v/1.14.1 |
| @rc-component/menu | 1.6.3 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/menu/v/1.6.3 |
| @rc-component/mini-decimal | 1.1.4 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/mini-decimal/v/1.1.4 |
| @rc-component/motion | 1.4.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/motion/v/1.4.0 |
| @rc-component/mutate-observer | 2.0.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/mutate-observer/v/2.0.2 |
| @rc-component/notification | 2.1.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/notification/v/2.1.1 |
| @rc-component/overflow | 1.0.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/overflow/v/1.0.2 |
| @rc-component/pagination | 1.7.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/pagination/v/1.7.0 |
| @rc-component/picker | 1.17.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/picker/v/1.17.0 |
| @rc-component/portal | 2.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/portal/v/2.2.1 |
| @rc-component/progress | 1.1.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/progress/v/1.1.0 |
| @rc-component/qrcode | 2.0.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/qrcode/v/2.0.0 |
| @rc-component/rate | 1.0.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/rate/v/1.0.2 |
| @rc-component/resize-observer | 1.1.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/resize-observer/v/1.1.2 |
| @rc-component/segmented | 1.4.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/segmented/v/1.4.0 |
| @rc-component/select | 1.12.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/select/v/1.12.1 |
| @rc-component/slider | 1.2.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/slider/v/1.2.2 |
| @rc-component/steps | 1.2.5 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/steps/v/1.2.5 |
| @rc-component/switch | 1.0.4 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/switch/v/1.0.4 |
| @rc-component/table | 1.12.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/table/v/1.12.1 |
| @rc-component/tabs | 2.0.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/tabs/v/2.0.0 |
| @rc-component/tooltip | 1.5.3 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/tooltip/v/1.5.3 |
| @rc-component/tour | 2.4.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/tour/v/2.4.1 |
| @rc-component/tree | 1.5.3 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/tree/v/1.5.3 |
| @rc-component/tree-select | 1.19.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/tree-select/v/1.19.0 |
| @rc-component/trigger | 3.10.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/trigger/v/3.10.1 |
| @rc-component/upload | 1.1.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/upload/v/1.1.1 |
| @rc-component/util | 1.14.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/util/v/1.14.1 |
| @rc-component/virtual-list | 1.6.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/@rc-component/virtual-list/v/1.6.1 |
| @types/node | 24.19.5 | MIT | Khai báo kiểu cho các API của Node.js | https://www.npmjs.com/package/@types/node/v/24.19.5 |
| antd | 6.7.3 | MIT | Thành phần giao diện như bảng, form, menu và hộp thoại | https://www.npmjs.com/package/antd/v/6.7.3 |
| centrifuge | 5.8.0 | MIT | Kết nối Centrifugo để nhận thông báo tức thời | https://www.npmjs.com/package/centrifuge/v/5.8.0 |
| clsx | 2.1.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/clsx/v/2.1.1 |
| compute-scroll-into-view | 3.2.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/compute-scroll-into-view/v/3.2.2 |
| csstype | 3.2.4 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/csstype/v/3.2.4 |
| dayjs | 1.11.23 | MIT | Định dạng ngày giờ theo tiếng Việt cho các thành phần của Ant Design | https://www.npmjs.com/package/dayjs/v/1.11.23 |
| events | 3.3.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/events/v/3.3.0 |
| is-mobile | 5.0.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/is-mobile/v/5.0.0 |
| json2mq | 0.2.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/json2mq/v/0.2.0 |
| keycloak-js | 26.2.5 | Apache-2.0 | Đăng nhập bằng Keycloak theo luồng Authorization Code với PKCE | https://www.npmjs.com/package/keycloak-js/v/26.2.5 |
| long | 5.3.2 | Apache-2.0 | Phụ thuộc gián tiếp | https://www.npmjs.com/package/long/v/5.3.2 |
| lucide-react | 1.91.0 | ISC | Biểu tượng cái não của nút suy nghĩ trong khung Trợ lý, vì Ant Design không có biểu tượng này | https://www.npmjs.com/package/lucide-react/v/1.91.0 |
| pdfjs-dist | 6.5.438 | Apache-2.0 | Đọc chữ và vẽ trang của file PDF giấy mời ngay trong trình duyệt | https://www.npmjs.com/package/pdfjs-dist/v/6.5.438 |
| protobufjs | 7.6.6 | BSD-3-Clause | Phụ thuộc gián tiếp | https://www.npmjs.com/package/protobufjs/v/7.6.6 |
| react | 19.3.1 | MIT | Thư viện dựng giao diện | https://www.npmjs.com/package/react/v/19.3.1 |
| react-dom | 19.3.1 | MIT | Hiển thị giao diện React trong trình duyệt | https://www.npmjs.com/package/react-dom/v/19.3.1 |
| react-is | 19.3.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/react-is/v/19.3.1 |
| scheduler | 0.28.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/scheduler/v/0.28.0 |
| scroll-into-view-if-needed | 3.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/scroll-into-view-if-needed/v/3.2.1 |
| string-convert | 0.2.1 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/string-convert/v/0.2.1 |
| stylis | 4.4.0 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/stylis/v/4.4.0 |
| throttle-debounce | 5.0.2 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/throttle-debounce/v/5.0.2 |
| undici-types | 7.24.6 | MIT | Phụ thuộc gián tiếp | https://www.npmjs.com/package/undici-types/v/7.24.6 |

## Công cụ phát triển

Các công cụ này chỉ dùng khi phát triển và khi chạy CI. Chúng không được cài đặt cùng ứng dụng. Bảng liệt kê công cụ khai báo trực tiếp trong `package.json` và công cụ `reuse` được cài bằng pip. Phụ thuộc gián tiếp của các công cụ npm nằm trong `package-lock.json`.

| Công cụ | Phiên bản | Giấy phép | Mô tả | Nguồn |
|---|---|---|---|---|
| @types/pg | 8.23.1 | MIT | Khai báo kiểu cho thư viện pg | https://www.npmjs.com/package/@types/pg/v/8.23.1 |
| @types/react | 19.3.3 | MIT | Khai báo kiểu cho React | https://www.npmjs.com/package/@types/react/v/19.3.3 |
| @types/react-dom | 19.3.0 | MIT | Khai báo kiểu cho React DOM | https://www.npmjs.com/package/@types/react-dom/v/19.3.0 |
| @vitejs/plugin-react | 6.3.1 | MIT | Plugin của Vite để build mã React | https://www.npmjs.com/package/@vitejs/plugin-react/v/6.3.1 |
| pg | 8.23.1 | MIT | Kết nối PostgreSQL trong unit test của các file SQL | https://www.npmjs.com/package/pg/v/8.23.1 |
| reuse | 6.3.0 | Apache-2.0 AND CC0-1.0 AND CC-BY-SA-4.0 AND GPL-3.0-or-later | Kiểm tra thông tin giấy phép của mọi file | https://pypi.org/project/reuse/6.3.0/ |
| typescript | 7.0.2 | Apache-2.0 | Kiểm tra kiểu của mã TypeScript | https://www.npmjs.com/package/typescript/v/7.0.2 |
| vite | 8.4.2 | MIT | Build giao diện ra thư mục ui | https://www.npmjs.com/package/vite/v/8.4.2 |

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
- Công cụ phát triển được dùng thêm CC-BY-SA-4.0, CC0-1.0, GPL-3.0-or-later và MPL-2.0. Các công cụ này không được phân phối cùng ứng dụng nên không ảnh hưởng đến giấy phép Apache-2.0 của ứng dụng.
- Hình ảnh lấy từ nơi khác chỉ được dùng CC0-1.0, CC-BY-4.0 và CC-PDM-1.0. Ảnh theo CC-BY-4.0 được ghi tên tác giả, giấy phép và nguồn ngay trên giao diện.
- Lệnh `npm run deps -- --check` báo lỗi khi gặp giấy phép khác, khi thư viện khai báo trực tiếp chưa có mô tả, khi ảnh bìa chưa có tác giả và giấy phép hoặc khi file này lệch với lock file. Lệnh cũng báo lỗi khi CI hoặc CONTRIBUTING.md cài `reuse` khác phiên bản trong bảng.
- Khi build, Vite ghi giấy phép của mọi thư viện được đóng gói vào file `ui/licenses.md`. Bộ giải mã ảnh của pdf.js được chép vào thư mục `ui/pdfjs` cùng file giấy phép của chúng.
- Giao diện không đóng gói phông chữ. Chữ hiện bằng phông có sẵn của hệ điều hành.
- Ảnh chụp màn hình trong tài liệu do dự án tự chụp và dùng giấy phép Apache-2.0. Ảnh chụp chỉ có ảnh bìa theo CC0-1.0 hoặc CC-PDM-1.0.
- Giấy mời mẫu, file lịch mẫu và các file dùng trong test do dự án tự soạn, dùng giấy phép Apache-2.0.
- Danh mục ngày lễ và lịch nghỉ lấy từ văn bản quy phạm pháp luật và văn bản hành chính. Theo khoản 2 Điều 15 Luật Sở hữu trí tuệ, các văn bản này không thuộc đối tượng bảo hộ quyền tác giả.
- Ứng dụng không sao chép và không sửa mã nguồn của dự án khác.
