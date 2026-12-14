<!-- SPDX-License-Identifier: Apache-2.0 -->
# Việc cần làm

Việc cần làm là việc có hạn chót mà không có giờ bắt đầu, ví dụ hạn nộp báo cáo. Việc nằm ở bảng `tasks`, tách khỏi bảng sự kiện, và dùng chung danh mục với sự kiện để có màu. Danh mục còn việc thì không xóa được.

## Hạn và trễ hạn

Mỗi việc có một trong ba kiểu hạn:

| Kiểu hạn | Trễ hạn khi |
|---|---|
| Chưa có hạn | Không bao giờ trễ hạn |
| Có ngày | Đã qua hết ngày hạn |
| Có ngày và giờ | Đã tới giờ hạn |

Trang Việc cần làm ghi thời gian còn lại bên cạnh hạn, ví dụ "Còn 3 ngày", "Hôm nay", "Ngày mai", "Trễ 2 ngày" hoặc "Quá giờ hạn".

## Việc lặp lại

Việc có hạn lặp được theo các kiểu lặp của sự kiện ở trang [Sự kiện lặp lại](recurrence.md). Mỗi lúc chỉ có một lần đang mở của việc lặp:

- Đánh dấu xong thì lần đó được ghi vào danh sách đã xong, hạn chuyển sang lần kế tiếp. Lần kế tiếp được tính từ hạn cũ, nên làm xong trễ cũng không làm lệch lịch, ví dụ việc hạn ngày 25 hằng tháng vẫn có hạn ngày 25 của tháng sau.
- Việc lặp ghi ngày bắt đầu của chuỗi trong cột `repeat_start`. Lặp hằng tháng âm lịch vào ngày 30 lùi về ngày 29 ở tháng thiếu, rồi trở lại ngày 30 ở tháng đủ.
- Hết chuỗi thì việc thành đã xong.
- Bỏ đánh dấu xong lần gần nhất thì việc trở lại hạn của lần đó. Các lần xong trước chỉ bỏ được theo thứ tự từ lần gần nhất.
- Sửa hạn hoặc quy tắc lặp trong form thì chuỗi bắt đầu lại từ hạn mới.

## Trang Việc cần làm

Trang Việc cần làm nằm trong nhóm Lịch của tôi, ngay dưới Xem lịch:

- Ô ở đầu trang thêm nhanh một việc gồm tên và hạn theo ngày, vào danh mục đầu tiên. Nút Thêm chi tiết mở form đủ các ô: danh mục, kiểu hạn, lặp lại, mốc nhắc và ghi chú.
- Danh sách chia nhóm Trễ hạn, Hôm nay, 7 ngày tới, Sau này và Chưa có hạn, mỗi nhóm xếp theo hạn.
- Bấm ô vuông ở đầu dòng để đánh dấu xong. Thông báo có nút Hoàn tác trong 6 giây.
- Nhóm Đã xong trong 30 ngày qua được thu gọn, bấm Xem để mở. Bỏ chọn ô vuông của lần xong gần nhất để bỏ đánh dấu xong.
- Bấm tên việc để mở khung chi tiết. Khung có các nút Đánh dấu xong, Sửa và Xóa. Việc lặp lại bị xóa cùng các lần đã xong.
- Ô lọc danh mục dùng chung với lịch.

## Trên lịch

Việc có hạn hiện ở ngày hạn trên lịch tháng, ở hàng Cả ngày của lịch tuần và lịch ngày, trong danh sách Sắp tới, khung chi tiết của ngày và bản in:

- Dòng việc có ô vuông ở chỗ của giờ. Việc có giờ ghi giờ hạn sau ô vuông theo màu của danh mục.
- Việc trễ hạn có ô vuông màu đỏ. Việc đã xong có dấu tích và bị gạch ngang.
- Việc chỉ có ngày đứng sau sự kiện cả ngày. Việc có giờ đứng cùng các sự kiện có giờ, xếp theo giờ.
- Việc lặp chỉ hiện lần đang mở và các lần đã xong.
- Bấm việc trên lịch thì mở khung chi tiết. Khung chi tiết của ngày có nút Thêm việc với hạn là ngày đó.

## Nhắc hạn

Mỗi việc có hạn có tối đa 5 mốc nhắc, lấy sẵn từ danh mục như sự kiện ở trang [Nhắc lịch](reminders.md):

- Việc có giờ hạn nhắc trước giờ hạn từ 0 phút tới 1 tuần, lấy mốc mặc định cho sự kiện có giờ của danh mục.
- Việc chỉ có ngày hạn nhắc vào giờ đã chọn của ngày hạn hoặc của vài ngày trước, lấy mốc mặc định cho sự kiện cả ngày của danh mục.
- Việc chưa có hạn không có mốc nhắc.

Lời nhắc đi cùng quy trình nhắc lịch, tới chuông, Telegram riêng và email. Tiêu đề bắt đầu bằng "Nhắc việc:", nội dung ghi hạn, ví dụ:

```text
Nhắc việc: Nộp báo cáo quý
Hạn: 17:00 hôm nay, thứ Sáu, 18/12/2026.
```

Bấm lời nhắc ở chuông thì mở trang Việc cần làm với khung chi tiết của việc. Việc đã xong, đã dời hạn hoặc đã xóa không còn lời nhắc cũ. Mốc nhắc đã qua lúc lưu việc thì không được gửi.

Tin buổi sáng ghi thêm các việc tới hạn trong ngày và các việc trễ hạn chưa xong, đặt sau các sự kiện, ví dụ:

```text
Hạn 17:00: Nộp báo cáo quý
Hạn hôm nay: Ký xác nhận bảng chấm công
Trễ hạn từ 12/12: Gửi số liệu tháng
```

## Trợ lý AI

Khung Trợ lý đọc được việc của người hỏi, kể cả việc trễ hạn, việc chưa có hạn và việc đã xong, nên trả lời được các câu như "Tôi còn việc nào chưa xong?". Trợ lý không thêm, sửa hay đánh dấu xong việc. Cách trợ lý đọc dữ liệu được trình bày ở trang [Trợ lý AI](agent.md).

## Gọi qua API

| Lời gọi | Việc |
|---|---|
| `GET /apps/calendar/api/tasks?done_at=is.null` | Các việc đang mở |
| `POST /apps/calendar/api/tasks` | Thêm việc với `category_id`, `title`, `due_date`, `due_time`, `note`, `reminders` và các cột lặp lại như sự kiện |
| `PATCH /apps/calendar/api/tasks?id=eq.5` | Sửa việc. Gửi kèm `repeat_start` bằng hạn mới để chuỗi bắt đầu lại từ hạn đó |
| `DELETE /apps/calendar/api/tasks?id=eq.5` | Xóa việc cùng các lần đã xong |
| `POST /apps/calendar/api/rpc/complete_task` | Đánh dấu xong với `{"task_id": 5, "due_date": "2026-12-25"}`. Hàm trả về lần xong vừa ghi, hoặc danh sách rỗng khi hạn đã khác vì việc vừa được đánh dấu xong ở nơi khác |
| `POST /apps/calendar/api/rpc/reopen_task` | Bỏ đánh dấu xong lần gần nhất với `{"completion_id": 12}` |
| `GET /apps/calendar/api/task_completions?select=*,task:tasks(*)` | Các lần đã xong kèm việc |
| `GET /apps/calendar/api/rpc/search_tasks?q=nop+bao+cao` | Tìm việc theo tên và ghi chú, như trang [Tìm kiếm](search.md) |

Cột `done_at` của việc và bảng `task_completions` chỉ đổi qua hai hàm trên. Mỗi người chỉ đọc và sửa được việc của mình. Tường lửa của SaigonOS hiện chặn nhầm một số danh sách cột có `due_time` trong tham số `select`, nên các ví dụ dùng `select=*`.
