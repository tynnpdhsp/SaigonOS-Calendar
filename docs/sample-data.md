<!-- SPDX-License-Identifier: Apache-2.0 -->
# Dữ liệu mẫu

Lệnh `npm run sample-data` tạo hai tài khoản Keycloak mẫu, lịch và việc cần làm của họ để dùng thử ứng dụng. Tên người, địa điểm, sự kiện và việc trong dữ liệu đều là giả định.

## Chạy lệnh

Lệnh chạy trên máy chủ đang chạy SaigonOS, sau khi đã cài đặt ứng dụng bằng `saigonos apply`. Máy cần Node.js 24 trở lên, quyền chạy `docker compose`, gọi được Keycloak ở cổng `SAIGONOS_KEYCLOAK_PORT` và mở được địa chỉ `SAIGONOS_URL` trong file `.env`. Lệnh được chạy trong thư mục của ứng dụng, sau khi cài thư viện bằng `npm ci`:

```bash
npm ci
npm run sample-data
```

| Tùy chọn | Ý nghĩa |
|---|---|
| `--home THƯ_MỤC` | Thư mục làm việc của SaigonOS. Mặc định là biến môi trường `SAIGONOS_HOME`, nếu không có thì là `~/saigonos` |
| `--today YYYY-MM-DD` | Ngày dùng để xếp lịch. Mặc định là ngày hiện tại theo giờ Việt Nam |

Lệnh dừng và không thay đổi gì khi ứng dụng chưa được cài đặt, hoặc khi Keycloak đã có tài khoản `nthuong` hay `pmquang` không do lệnh này tạo. Tài khoản do lệnh tạo có email dạng `<tên đăng nhập>@example.com`.

Lệnh tạo hai tài khoản, đặt mật khẩu rồi ghi lịch của từng tài khoản trong một transaction. Khi ghi lịch lỗi, lệnh xóa các tài khoản vừa tạo. Sau đó, lệnh đăng nhập bằng tài khoản `nthuong` để tải file đính kèm và ảnh bìa mẫu lên kho file của SaigonOS. Khi tải file lỗi, lịch vẫn được giữ, lệnh in lỗi và chạy lại được. Khi chạy xong, lệnh in tóm tắt, các trường hợp có trong dữ liệu và bảng tài khoản. Mật khẩu được sinh ngẫu nhiên và chỉ hiện một lần trong bảng này.

Chạy lại lệnh thì mật khẩu được đặt lại, lịch và việc của hai tài khoản được xóa và tạo lại theo ngày chạy mới. Lịch của các tài khoản khác giữ nguyên. File mẫu của lần chạy trước vẫn nằm trong kho file, vì SaigonOS chưa có lệnh xóa file.

## Tài khoản

| Tài khoản | Họ và tên | Vai trò | Role |
|---|---|---|---|
| `nthuong` | Nguyễn Thu Hương | Người dùng | `calendar.nguoi-dung` |
| `pmquang` | Phạm Minh Quang | Quản trị viên | `calendar.nguoi-dung`, `calendar.quan-tri` |

## Lịch của tài khoản nthuong

Lịch có 32 sự kiện trong tháng trước, tháng chạy lệnh và tháng sau, trong đó 5 sự kiện lặp lại và 12 sự kiện có mốc nhắc. Sự kiện được xếp theo ngày trong tháng, từ ngày 2 đến ngày 25, nên lịch hợp lệ với mọi tháng. Tài khoản có bốn danh mục mặc định, danh mục Học tập do người dùng tự thêm, 8 địa điểm thường dùng và nhận tin buổi sáng lúc 06:30.

Lịch của tháng chạy lệnh có các trường hợp sau:

- Ngày 15 có 5 sự kiện có giờ. Ô ngày không đủ chỗ thì hiện dòng "+N mục khác".
- Sự kiện cả ngày "Tập huấn chuyển đổi số" kéo dài 5 ngày, từ ngày 8 đến ngày 12.
- Hai sự kiện cả ngày "Nghỉ phép về quê" từ ngày 18 đến ngày 20 và "Đám cưới em họ" từ ngày 20 đến ngày 21 chồng lên nhau.
- Sự kiện có giờ "Đi công tác" kéo qua nửa đêm, từ 06:00 ngày 16 đến 20:00 ngày 17.
- Sự kiện "Họp chi bộ" ngày 17 và "Đưa con đi tiêm phòng" ngày 19 chưa rõ giờ. "Họp chi bộ" nhắc lúc 07:00 cùng ngày.
- Sự kiện "Chuẩn bị báo cáo tổng kết" kéo từ hai ngày cuối tháng sang ngày 2 của tháng sau.
- Sự kiện có tên dài ngày 22. Sự kiện ngày 5 và ngày 10 có ghi chú.
- Ngày chạy lệnh có sự kiện "Gửi kế hoạch cho phòng Tổ chức".
- Ghi chú cho tháng có ba dòng. Tháng sau cũng có ghi chú.
- Chuỗi "Họp giao ban tuần" lặp mỗi thứ Hai lúc 07:30. Lần vào thứ Hai đầu tiên từ ngày 8 đã bị xóa. Lần vào thứ Hai đầu tiên từ ngày 19 được sửa riêng, dời sang 14:00 thứ Ba.
- "Thắp hương ngày rằm" lặp ngày 15 âm lịch hằng tháng. "Giỗ ông nội" ngày 24 lặp hằng năm theo âm lịch.
- "Sinh nhật mẹ" lặp hằng năm, "Lớp kỹ năng mềm" lặp mỗi thứ Tư từ đầu tháng và dừng sau 6 lần.
- Sự kiện "Làm việc với Sở Tài chính" ngày 10 có hai [file đính kèm](attachments.md) là file văn bản và file CSV. Sự kiện "Họp phụ huynh" của tháng sau có giấy mời đính kèm.
- Lịch tháng dùng [ảnh bìa riêng](banners.md#ảnh-bìa-riêng) là ảnh biển của tháng 7. Khi chạy lệnh trong tháng 7, ảnh bìa riêng là ảnh hoa sen của tháng 6.

Tài khoản có 12 [việc cần làm](tasks.md), hạn tính theo ngày chạy lệnh:

- Việc "Nộp báo cáo kết quả tập huấn" trễ hạn 2 ngày.
- Hai việc tới hạn ngày chạy lệnh: "Gửi số liệu thống kê cho phòng Tổng hợp" hạn 16:00 nhắc trước 1 giờ, "Ký xác nhận bảng chấm công" chỉ có ngày hạn.
- "Nộp hồ sơ thi đua cuối năm" hạn sau 3 ngày lúc 17:00, có ghi chú và hai mốc nhắc. "Đóng học phí cho con" hạn sau 5 ngày. "Gia hạn hộ chiếu" hạn sau 40 ngày.
- Hai việc chưa có hạn.
- Việc "Gửi lịch công tác tuần" lặp 16:00 thứ Sáu hằng tuần, việc "Nộp báo cáo tháng" lặp ngày 25 hằng tháng. Các lần trước ngày chạy lệnh đã xong.
- Hai việc khác đã xong trong tuần chạy lệnh.

## Lịch của tài khoản pmquang

Tài khoản có lịch của một người quản lý, gồm 28 sự kiện trong tháng trước, tháng chạy lệnh và tháng sau, trong đó 6 sự kiện lặp lại và 8 sự kiện có mốc nhắc. Tài khoản có bốn danh mục mặc định, 7 địa điểm thường dùng và ghi chú cho tháng chạy lệnh, tháng sau. Lịch tháng của tài khoản bắt đầu tuần từ Chủ Nhật.

- Chuỗi "Họp giao ban lãnh đạo" lặp mỗi thứ Hai lúc 08:00. Chuỗi "Tiếp công dân" lặp mỗi thứ Năm từ 08:00 đến 11:00.
- "Sinh hoạt chi bộ" lặp ngày 3 hằng tháng. "Sinh nhật vợ" ngày 8 lặp hằng năm. "Thắp hương mùng một" lặp hằng tháng theo âm lịch, "Giỗ bà nội" ngày 11 lặp hằng năm theo âm lịch.
- Ngày 15 có 4 sự kiện có giờ, chưa kể các chuỗi lặp.
- "Hội nghị cán bộ, công chức" kéo dài 2 ngày từ ngày 4. "Đi công tác tỉnh X" kéo dài 3 ngày từ ngày 16.
- Sự kiện "Gặp gỡ doanh nghiệp" ngày 22 chưa rõ giờ.
- Tài khoản có 6 việc cần làm: một việc trễ hạn 1 ngày, việc "Duyệt báo cáo tuần của các phòng" lặp 11:00 thứ Hai hằng tuần với các lần trước đã xong, việc hạn sau 2 ngày, việc hạn sau 10 ngày, việc chưa có hạn và một việc đã xong.

Tài khoản có role `calendar.quan-tri` nên thấy trang Lịch nghỉ lễ, tết để nhập lịch nghỉ, như ở trang [Ngày lễ và lịch nghỉ](holidays.md#lịch-nghỉ).

## Giấy mời mẫu

Thư mục [scripts/sample/files](../scripts/sample/files) có ba giấy mời mẫu dạng PDF có chữ, ảnh chụp và PDF quét để thử chức năng đọc giấy mời. Lệnh `npm run sample-data` không dùng các file này. Cách dùng được trình bày ở trang [Trợ lý AI](agent.md#đọc-giấy-mời).

## Lịch mẫu kiểu Google Calendar

File [scripts/sample/files/lich-google.ics](../scripts/sample/files/lich-google.ics) có cùng định dạng với file xuất từ Google Calendar, dùng để thử chức năng [Nhập lịch](import-export.md#nhập-lịch). Lệnh `npm run sample-data` không dùng file này. Để thử, đăng nhập bằng một tài khoản mẫu, vào trang Cài đặt, bấm Chọn file .ics rồi chọn file này. File có các trường hợp sau:

- Chuỗi "Đưa con đi bơi" lặp thứ Ba và thứ Năm hằng tuần từ ngày 05/01/2027. Lần ngày 09/02/2027 đã bị xóa, lần ngày 21/01/2027 được dời sang thứ Sáu.
- "Đóng tiền điện" lặp ngày 5 hằng tháng. "Sinh nhật bố" lặp hằng năm từ năm 1962.
- "Du lịch cùng gia đình" kéo dài 3 ngày. "Khám răng định kỳ" có giờ ghi theo UTC và hai mốc nhắc.
- "Gọi video với anh trai" có giờ theo múi giờ `America/Los_Angeles` và ghi chú dạng HTML.
- "Họp tổ dân phố" lặp vào thứ Bảy thứ hai của mỗi tháng. Ứng dụng chưa hỗ trợ quy tắc này nên chỉ nhập lần đầu.
- "Họp lớp cấp ba" đã bị hủy nên không được nhập.
