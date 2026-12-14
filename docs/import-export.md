<!-- SPDX-License-Identifier: Apache-2.0 -->
# Nhập, xuất lịch

Trang Cài đặt có khung Nhập, xuất lịch. Ứng dụng đọc và tạo file lịch .ics theo [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545), định dạng mà Google Calendar, Outlook và phần lớn ứng dụng lịch đều dùng. Trình duyệt tự đọc và tạo file, file không được gửi lên máy chủ.

## Xuất lịch

- Nút Xuất lịch mở hộp thoại để chọn các danh mục cần xuất. Nút Tải file .ics tải về file `lich-ca-nhan-<ngày>.ics`.
- Giờ được ghi theo múi giờ `Asia/Ho_Chi_Minh`. Sự kiện cả ngày được ghi dạng ngày.
- Sự kiện lặp theo dương lịch được ghi thành quy tắc lặp RRULE. Lần đã xóa của chuỗi được ghi thành EXDATE, lần sửa riêng được ghi thành sự kiện có RECURRENCE-ID. Mốc nhắc được ghi thành VALARM, danh mục được ghi thành CATEGORIES.
- Google Calendar và Outlook không có lặp theo âm lịch. Vì vậy mỗi lần của sự kiện lặp theo âm lịch được ghi thành một sự kiện riêng, lặp hằng năm thì trong 10 năm tới, lặp hằng tháng thì trong 2 năm tới.
- Sự kiện chưa rõ giờ được ghi thành sự kiện cả ngày kèm thuộc tính `X-SAIGONOS-TIME-UNKNOWN`, nên khi nhập lại vào ứng dụng vẫn là sự kiện chưa rõ giờ.
- File đính kèm, ảnh bìa và ghi chú cho tháng không có trong file.

## Nhập lịch

- Nút Chọn file .ics nhận file tới 20 MB. Google Calendar xuất lịch thành file .zip, cần giải nén để lấy file .ics của từng lịch.
- Hộp thoại Nhập lịch cho xem trước số sự kiện nhập được và khoảng ngày bắt đầu của chúng.
- Sự kiện có danh mục cùng tên với một danh mục của người dùng thì vào danh mục đó, không phân biệt chữ hoa, chữ thường. Các sự kiện còn lại vào danh mục chọn trong hộp thoại.
- Hộp thoại liệt kê các sự kiện không nhập được kèm lý do, ví dụ thiếu thời gian bắt đầu, sự kiện đã bị hủy, múi giờ lạ hoặc sự kiện dài hơn 366 ngày. Mục Cần lưu ý ghi những gì bị bỏ khi nhập, ví dụ quy tắc lặp chưa hỗ trợ hoặc mốc nhắc quá xa.
- Bấm Nhập thì trình duyệt gửi từng phần tối đa 200 sự kiện và 512 KB, vì tường lửa của SaigonOS nhận body tối đa 1 MB.
- Mỗi sự kiện nhập giữ mã UID của file. Nhập lại cùng file, hoặc nhập file do chính tài khoản đó xuất ra, thì các sự kiện đã có được bỏ qua. Việc nhập dừng giữa chừng thì nhập lại cùng file để thêm các sự kiện còn thiếu.

### Những gì đọc được

- Giờ UTC, giờ có TZID theo tên IANA như `Europe/Paris` hoặc tên múi giờ của Windows như `SE Asia Standard Time`, giờ theo múi giờ khai trong file, kể cả giờ mùa hè. Giờ không có múi giờ được hiểu là giờ Việt Nam. Ứng dụng tính giờ Việt Nam là UTC+7 cho mọi năm.
- Thời điểm kết thúc ghi bằng DTEND hoặc DURATION. Sự kiện có giờ mà không có thời điểm kết thúc thì dài 1 giờ, như khi thêm sự kiện bằng form.
- RRULE kiểu DAILY, WEEKLY có BYDAY, MONTHLY theo ngày, YEARLY, kèm INTERVAL tới 99, COUNT tới 999 hoặc UNTIL. Lặp hằng ngày chỉ vào một số thứ được đổi thành lặp hằng tuần vào các thứ đó. EXDATE, RECURRENCE-ID và lần bị hủy của chuỗi cũng được đọc.
- Quy tắc lặp khác, ví dụ thứ Hai thứ hai của mỗi tháng hoặc ngày cuối tháng, chỉ nhập lần đầu.
- VALARM nhắc từ lúc bắt đầu tới trước 1 tuần, tối đa 5 mốc gần giờ bắt đầu nhất. Sự kiện cả ngày nhận thêm mốc nhắc trong chính ngày đó.
- Tên dài hơn 200 ký tự, địa điểm dài hơn 300 ký tự và ghi chú dài hơn 4000 ký tự được cắt bớt. Ghi chú dạng HTML của Google Calendar được đổi thành chữ thường.

## Dữ liệu

Cột `uid` của bảng `events` giữ mã UID của mỗi sự kiện. Sự kiện tạo trong ứng dụng nhận một UUID ngẫu nhiên. Một người không có hai sự kiện cùng UID.

Hàm `import_events(events jsonb)` nhận tối đa 200 sự kiện mỗi lần gọi. Mỗi phần tử có các cột của bảng `events`, kèm `skipped` là các ngày đã xóa của chuỗi, `changed` là các lần sửa riêng có cột `replaces`, và `series_uid` của các lần lặp theo âm lịch do ứng dụng xuất ra. Hàm bỏ qua phần tử có UID đã có, thêm mỗi phần tử trong một transaction con, rồi trả về số sự kiện đã thêm, số sự kiện đã có và các sự kiện lỗi kèm lý do.

```http
POST /apps/calendar/api/rpc/import_events
Content-Type: application/json

{"events": [{"uid": "hop-to@example.com", "category_id": 1, "title": "Họp tổ", "starts_at": "2027-01-05T14:00:00+07:00", "ends_at": "2027-01-05T15:00:00+07:00"}]}
```

Kết quả là `{"added": 1, "existing": 0, "failed": []}`.
