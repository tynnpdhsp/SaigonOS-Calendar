<!-- SPDX-License-Identifier: Apache-2.0 -->
# Âm lịch

Ứng dụng tính âm lịch Việt Nam cho các năm từ 1900 đến 2100. Mã tính nằm trong file [web/src/utils/lunar.ts](../web/src/utils/lunar.ts). Giao diện dùng mã này để hiện ngày âm. Lệnh `npm run lunar-table` dùng mã này để tạo bảng tháng âm trong cơ sở dữ liệu.

## Quy tắc

- Một ngày bắt đầu lúc 0 giờ theo giờ Việt Nam (UTC+7).
- Ngày có trăng mới là mùng một của tháng âm.
- Tháng chứa ngày Đông chí là tháng 11.
- Năm có 13 tháng thì tháng đầu tiên sau tháng 11 không chứa trung khí là tháng nhuận. Tháng nhuận mang số của tháng liền trước.

## Cách tính

- Thời điểm trăng mới được tính theo chương 49 sách Astronomical Algorithms của Jean Meeus.
- Kinh độ Mặt Trời được tính theo chương 25 của sách này, thêm các số hạng nhiễu do Kim tinh, Mộc tinh, Mặt Trăng và các số hạng chương động. Từ kinh độ Mặt Trời, ứng dụng tìm ngày Đông chí, các trung khí và ngày tiết Thanh minh.
- Thời điểm tính theo giờ động lực học được đổi sang giờ UT bằng các đa thức ΔT của Fred Espenak và Jean Meeus.

## Đối chiếu

Unit test trong file [tests/lunar.test.ts](../tests/lunar.test.ts) đối chiếu kết quả với các nguồn sau:

- Tính theo giờ UTC+8, ngày Tết và tháng nhuận của mọi năm từ 1929 đến 2100 khớp [bảng chuyển đổi âm dương lịch](https://www.hko.gov.hk/en/gts/time/conversion.htm) của Đài Thiên văn Hồng Kông. Lịch Trung Quốc tính theo giờ UTC+8 từ năm 1929, theo bài của Helmer Aslaksen nêu dưới đây.
- Các tháng âm của năm 2026 và năm 2027 bắt đầu đúng ngày trăng mới theo giờ Việt Nam trong [bảng các pha Mặt Trăng](https://eclipse.gsfc.nasa.gov/phase/phases2001.html) của NASA.
- Năm 1984 lịch Việt Nam không có tháng nhuận. Tết Đinh Hợi là ngày 17/2/2007. Lịch Việt Nam khác lịch Trung Quốc từ 25/6 đến 24/7/2006, từ 17/2 đến 18/3/2007 và từ 27/11 đến 26/12/2008. Các mốc này do Ban lịch Nhà nước nêu trong bài [Lịch sai do dịch sách Trung Quốc](https://vnexpress.net/lich-sai-do-dich-sach-trung-quoc-2814087.html).
- Tết Mậu Thân ở miền Bắc là ngày 29/1/1968, theo mục 4.6 bài [The Mathematics of the Chinese Calendar](https://web.archive.org/web/20190828014234/https://www.math.nus.edu.sg/aslaksen/calendar/cal.pdf) của Helmer Aslaksen.
- Tết Ất Sửu là ngày 21/1/1985 và tháng 2 nhuận kéo dài từ 21/3 đến 19/4/1985, theo bài [Vietnamese calendar](https://en.wikipedia.org/wiki/Vietnamese_calendar) trên Wikipedia.
- Các ngày âm ghi trong thông báo nghỉ Tết năm 2026 và năm 2027, như ở trang [Ngày lễ và lịch nghỉ](holidays.md).

## Giới hạn

- Âm lịch ở miền Bắc tính theo UTC+7 từ năm 1968, ở miền Nam từ sau năm 1975. Ứng dụng tính mọi năm theo UTC+7, nên ngày âm của một số tháng trước các mốc này có thể khác lịch dùng thời đó.
- Trăng mới ngày 8/5/2054, 15/11/2077 và 18/10/2085 rơi trong khoảng 30 giây quanh nửa đêm. Ngày đầu của các tháng này phụ thuộc giá trị ΔT của các năm đó, nên có thể lệch một ngày so với lịch được công bố sau này.

## Trong cơ sở dữ liệu

- Bảng `lunar_months` lưu ngày đầu, năm, số tháng, tháng nhuận và số ngày của mọi tháng âm từ năm 1900 đến 2100. Bảng `solar_terms` lưu ngày tiết Thanh minh của từng năm.
- File [database/0005_lunar_months.sql](../database/0005_lunar_months.sql) do lệnh `npm run lunar-table` tạo ra. Unit test báo lỗi khi file này khác kết quả của mã tính âm lịch.
- Hàm `lunar_date(solar)` đổi ngày dương sang ngày âm. Hàm `solar_date(year, month, day, leap)` đổi ngày âm sang ngày dương và trả về `NULL` khi ngày âm đó không có. Tham số `leap` mặc định là `false`.

Ví dụ, lời gọi sau lấy ngày âm của ngày 17/2/2026:

```bash
curl -H "Authorization: Bearer $TOKEN" "http://localhost:9080/apps/calendar/api/rpc/lunar_date?solar=2026-02-17"
```

Kết quả là mùng một tháng Giêng năm Bính Ngọ:

```json
[{ "year": 2026, "month": 1, "day": 1, "leap": false }]
```
