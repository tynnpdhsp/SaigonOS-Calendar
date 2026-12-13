<!-- SPDX-License-Identifier: Apache-2.0 -->
# Sự kiện lặp lại

Một sự kiện lặp lại là một chuỗi gồm nhiều lần. Mỗi lần có cùng giờ bắt đầu và cùng độ dài với lần đầu. Quy tắc lặp nằm ngay trong sự kiện. Lịch tháng và [lời nhắc](reminders.md) cùng tính các lần của chuỗi bằng hàm SQL `repeat_days`.

## Quy tắc lặp

| Kiểu lặp | Cột `repeat` | Ngày của mỗi lần |
|---|---|---|
| Hằng ngày | `day` | Cứ `repeat_every` ngày một lần |
| Hằng tuần | `week` | Các thứ trong `repeat_weekdays`, cứ `repeat_every` tuần một lần |
| Hằng tháng | `month` | Cùng ngày trong tháng với lần đầu |
| Hằng năm | `year` | Cùng ngày, cùng tháng với lần đầu |
| Hằng tháng theo âm lịch | `lunar-month` | Cùng ngày âm lịch với lần đầu, tính cả tháng nhuận |
| Hằng năm theo âm lịch | `lunar-year` | Cùng ngày, cùng tháng âm lịch với lần đầu, không rơi vào tháng nhuận |

Cột `repeat_every` nhận số từ 1 đến 99. Cột `repeat_weekdays` ghi các thứ theo ISO 8601, số 1 là thứ Hai và số 7 là Chủ Nhật. Ngày bắt đầu của chuỗi lặp theo tuần phải là một trong các thứ đã chọn, nên giao diện tự dời ngày bắt đầu tới thứ đã chọn gần nhất. Tuần được tính từ thứ Hai như mặc định của RFC 5545, kể cả khi lịch tháng của người dùng bắt đầu từ Chủ Nhật.

Chuỗi kết thúc theo một trong ba cách: không kết thúc, sau `repeat_count` lần với số lần từ 2 đến 999, hoặc tới hết ngày `repeat_until`. Cơ sở dữ liệu tự ghi ngày của lần cuối vào cột `repeat_last`. Mọi chuỗi dừng ở ngày 31/12/2100, ngày cuối của bảng [âm lịch](lunar-calendar.md).

Một số ngày không có trong mọi tháng:

- Lặp hằng tháng vào ngày 29, 30 hoặc 31 thì bỏ qua tháng không có ngày đó. Lặp hằng năm vào ngày 29/02 chỉ rơi vào năm nhuận. Lần bị bỏ qua không được tính vào số lần, theo RFC 5545.
- Lặp theo âm lịch vào ngày 30 thì tháng thiếu lùi về ngày 29, như cách tính ngày Giao thừa ở trang [Ngày lễ và lịch nghỉ](holidays.md).

## Sửa hoặc xóa một lần

Bấm vào một sự kiện thì giao diện hiện khung chi tiết, có nút Sửa và nút Xóa. Với một lần của chuỗi, giao diện hỏi trước sẽ sửa hoặc xóa riêng lần đó hay cả chuỗi.

- Xóa riêng một lần ghi ngày của lần đó vào bảng `skipped_days`. Các lần khác giữ nguyên.
- Sửa riêng một lần tạo một sự kiện mới, có cột `series_id` trỏ tới chuỗi và cột `replaces` là ngày của lần bị thay. Chuỗi tự bỏ ngày đó. Xóa sự kiện sửa riêng thì lần đó cũng không hiện lại.
- Sửa cả chuỗi đổi quy tắc, giờ hoặc nội dung của chuỗi. Các lần đã sửa riêng giữ nguyên.
- Xóa cả chuỗi xóa luôn các lần đã sửa riêng và các ngày đã xóa.

Dữ liệu của chuỗi có Row-Level Security (RLS) như các sự kiện khác, nên mỗi người chỉ thấy và chỉ sửa được chuỗi của mình.

## Gọi qua API

Hàm `occurrences` trả về các lần của mọi sự kiện có ít nhất một phần nằm trong khoảng `[from_at, to_at)`. Mỗi dòng có các cột của bảng `events`, với `starts_at` và `ends_at` là thời điểm của lần đó. Sự kiện không lặp được trả về như trong bảng. Ví dụ, lịch tháng 12/2026 đọc các lần như sau:

```js
const query = new URLSearchParams({
  from_at: "2026-11-30T00:00:00+07:00",
  to_at: "2027-01-11T00:00:00+07:00",
  select: "id,title,starts_at,ends_at,repeat",
});
const reply = await fetch(`/apps/calendar/api/rpc/occurrences?${query}`, {
  headers: { Authorization: `Bearer ${accessToken}` },
});
```

Một chuỗi lặp thứ Hai và thứ Tư lúc 08:00, kết thúc sau 6 lần, được thêm bằng lời gọi `POST /apps/calendar/api/events` với nội dung sau:

```json
{
  "category_id": 1,
  "title": "Giao ban",
  "starts_at": "2026-12-14T08:00:00+07:00",
  "ends_at": "2026-12-14T09:00:00+07:00",
  "repeat": "week",
  "repeat_weekdays": [1, 3],
  "repeat_count": 6
}
```

Lời gọi `POST /apps/calendar/api/skipped_days` với nội dung `{"event_id": 12, "day": "2026-12-16"}` xóa riêng lần ngày 16/12/2026 của chuỗi số 12. Ngày không phải là một lần của chuỗi thì lời gọi bị từ chối.
