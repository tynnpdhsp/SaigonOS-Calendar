<!-- SPDX-License-Identifier: Apache-2.0 -->
# Nhắc lịch

Ứng dụng nhắc trước các sự kiện, nhắc hạn của [việc cần làm](tasks.md#nhắc-hạn) và gửi lịch trong ngày vào mỗi buổi sáng. Lời nhắc tới chuông thông báo của ứng dụng, chat Telegram riêng và email.

## Mốc nhắc

Mỗi sự kiện có tối đa 5 mốc nhắc, lưu trong cột `reminders` dưới dạng số phút trước thời điểm bắt đầu.

- Sự kiện có giờ nhắc trước từ 0 phút tới 1 tuần, tức từ 0 đến 10080 phút. Giá trị 0 là nhắc lúc bắt đầu.
- Sự kiện cả ngày nhắc vào một giờ của ngày đó hoặc của vài ngày trước. Giá trị bằng số ngày trước nhân với 1440, trừ đi số phút của giờ nhắc tính từ 0 giờ. Ví dụ, -420 là 07:00 cùng ngày, còn 420 là 17:00 ngày hôm trước.
- Sự kiện chưa rõ giờ nhắc như sự kiện cả ngày. Lời nhắc ghi "chưa rõ giờ" thay cho giờ, như ở trang [Các kiểu xem](views.md#sự-kiện-chưa-rõ-giờ).

Mỗi danh mục có mốc nhắc mặc định cho sự kiện có giờ ở cột `reminders` và cho sự kiện cả ngày ở cột `all_day_reminders`. Khi thêm sự kiện, giao diện lấy sẵn mốc nhắc của danh mục, rồi người dùng sửa được cho từng sự kiện. Các danh mục có sẵn nhắc trước 15 phút, riêng danh mục Ghi chú không nhắc.

## Kênh nhận

| Kênh | Khi nào nhận |
|---|---|
| Chuông thông báo | Luôn nhận |
| Chat Telegram riêng | Khi người dùng đã kết nối Telegram ở trang Cài đặt |
| Email | Khi người dùng bật Nhắc qua email ở trang Cài đặt và tài khoản có email đã xác minh |

Kết nối Telegram dùng bot của SaigonOS, cấu hình theo trang [Telegram và email](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/admin/notifications.md) của SaigonOS. Địa chỉ email được lấy từ access token của người dùng mỗi khi lưu cài đặt. Một lời nhắc có tiêu đề bắt đầu bằng chữ "Nhắc lịch" và tên sự kiện, rồi tới ngày, giờ và địa điểm, ví dụ:

```text
Nhắc lịch: Họp giao ban
Hôm nay, thứ Hai, 14/12/2026: 08:00–09:30.
Địa điểm: Phòng họp tầng 3.
```

## Tin buổi sáng

Người dùng chọn giờ nhận tin ở trang Cài đặt. Tin gồm thứ, ngày dương, ngày âm, ngày lễ và các sự kiện trong ngày, kể cả các lần của sự kiện lặp lại. Sự kiện chưa rõ giờ đứng sau các sự kiện cả ngày và trước các sự kiện có giờ trong ngày. Sau các sự kiện là các việc tới hạn trong ngày và các việc trễ hạn chưa xong. Ngày không có sự kiện vẫn có tin. Tin dài quá 2000 ký tự thì được cắt bớt và ghi số sự kiện, số việc còn lại.

## Cách gửi

Quy trình Operaton `calendar.reminders` trong file `processes/reminders.bpmn` chạy vào giây 0 của mỗi phút. Bước máy làm của quy trình gọi hàm `send_reminders` bằng role `workflow`. Hàm tìm các lời nhắc của sự kiện, lời nhắc hạn của việc và tin buổi sáng tới mốc kể từ lần chạy trước, rồi gọi `core.notify` và `core.send_email` của SaigonOS.

- Lời nhắc được tính từ dữ liệu lúc gửi, nên sự kiện đã dời giờ hoặc đã xóa không còn lời nhắc cũ.
- Khóa chống trùng gồm mã sự kiện, thời điểm của lần đó và mốc nhắc, nên mỗi lời nhắc chỉ gửi một lần.
- Mốc nhắc đã qua lúc lưu sự kiện thì không được gửi. Giờ gửi tin buổi sáng đã qua lúc lưu cài đặt thì tin bắt đầu từ ngày hôm sau.
- Khi máy chủ dừng, lần chạy đầu tiên sau đó gửi bù các lời nhắc tới mốc trong 6 giờ gần nhất.

Lời nhắc thường tới trong vài giây sau mốc. Operaton giữ lịch sử của quy trình trong 1 ngày.

## Cài đặt qua API

Lời gọi `GET /apps/calendar/api/settings` trả về cài đặt của người gọi, hoặc danh sách rỗng khi người gọi chưa lưu cài đặt lần nào. Lời gọi `POST /apps/calendar/api/rpc/save_settings` lưu cài đặt với các tham số sau:

| Tham số | Ý nghĩa |
|---|---|
| `morning_at` | Giờ gửi tin buổi sáng, ví dụ `06:30`. Giá trị `null` là không nhận tin |
| `week_start` | Ngày đầu tuần của lịch tháng, `1` là thứ Hai, `7` là Chủ Nhật |
| `email_reminders` | Có giá trị `true` khi nhận thêm lời nhắc qua email |
