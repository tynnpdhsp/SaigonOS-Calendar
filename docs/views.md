<!-- SPDX-License-Identifier: Apache-2.0 -->
# Các kiểu xem

Trang Xem lịch có bốn kiểu xem: Tháng, Tuần, Ngày và Sắp tới. Nút chọn kiểu xem nằm trên thanh công cụ của trang. Trình duyệt nhớ kiểu xem đã chọn, nên lần mở sau ứng dụng hiện lại kiểu xem đó. Việc cần làm có hạn hiện ở ngày hạn trên cả bốn kiểu xem, như ở trang [Việc cần làm](tasks.md#trên-lịch).

| Kiểu xem | Địa chỉ | Nội dung |
|---|---|---|
| Tháng | `/apps/calendar/?month=2026-12` | Lịch tháng có ảnh bìa và màu theo mùa |
| Tuần | `/apps/calendar/week?date=2026-12-14` | Bảy ngày của tuần chứa ngày `date`, bắt đầu từ ngày đầu tuần chọn ở trang Cài đặt |
| Ngày | `/apps/calendar/day?date=2026-12-14` | Ngày `date` |
| Sắp tới | `/apps/calendar/upcoming` | Các ngày có sự kiện, việc hoặc ngày lễ trong 30 ngày, kể cả hôm nay |

## Lịch tuần và lịch ngày

Đầu mỗi cột ghi thứ, ngày dương, ngày âm và tên ngày lễ. Bấm vào đầu cột của lịch tuần thì mở lịch ngày của ngày đó. Hàng Cả ngày nằm trên lưới giờ. Hàng này chứa sự kiện cả ngày, sự kiện chưa rõ giờ và sự kiện có giờ kéo dài từ 24 giờ trở lên. Các sự kiện khác nằm trong lưới giờ từ 00:00 tới 24:00. Sự kiện qua nửa đêm được cắt thành hai phần ở hai ngày.

Lưới giờ mở sẵn ở 07:00. Cột của hôm nay có vạch đỏ ở giờ hiện tại. Các sự kiện trùng giờ được xếp cạnh nhau. Bấm vào chỗ trống của lưới giờ thì mở form thêm sự kiện, bắt đầu từ nửa giờ được bấm và kéo dài một giờ.

Trên điện thoại, lịch tuần hiện thành danh sách theo từng ngày của tuần.

## Danh sách sắp tới

Danh sách liệt kê các ngày có sự kiện hoặc ngày lễ, từ hôm nay tới hết 30 ngày. Sự kiện kéo dài nhiều ngày được liệt kê ở mỗi ngày. Nút Xem thêm 30 ngày nối thêm 30 ngày vào danh sách, tối đa 360 ngày.

## Sự kiện chưa rõ giờ

Khi chỉ biết ngày mà chưa biết giờ, người dùng chọn Chưa rõ giờ ở ô Thời gian của form. Sự kiện chưa rõ giờ chỉ có một ngày. Cơ sở dữ liệu lưu sự kiện này như một sự kiện cả ngày dài một ngày và ghi `true` vào cột `time_unknown`. Do đó, sự kiện chưa rõ giờ lặp lại và nhắc lịch như sự kiện cả ngày.

Lịch tháng và hàng Cả ngày hiện `--:--` ở chỗ của giờ. Khung chi tiết, [lời nhắc](reminders.md) và tin buổi sáng ghi "chưa rõ giờ". Khi biết giờ, người dùng sửa sự kiện và chọn Có giờ.

## Kéo thả

Trên máy tính, người dùng kéo một sự kiện sang chỗ khác để dời sự kiện:

- Ở lịch tháng, kéo sự kiện sang ô của ngày khác. Sự kiện giữ giờ bắt đầu và độ dài.
- Ở lịch tuần và lịch ngày, kéo sự kiện trong lưới giờ sang ngày khác hoặc giờ khác, theo bước 15 phút. Sự kiện ở hàng Cả ngày chỉ đổi được ngày.

Sau khi dời, thông báo ở đầu trang có nút Hoàn tác để đưa sự kiện về thời gian cũ. Khi kéo một lần của [sự kiện lặp lại](recurrence.md), giao diện hỏi trước rồi chỉ dời lần đó, như khi sửa riêng một lần. Để dời cả chuỗi, người dùng mở sự kiện rồi bấm Sửa.

## Lọc theo danh mục

Nút danh mục trên thanh công cụ cho chọn các danh mục được hiện. Lựa chọn áp dụng cho mọi kiểu xem và cho kết quả [tìm kiếm](search.md). Trình duyệt nhớ lựa chọn này. Ngày lễ luôn được hiện.
