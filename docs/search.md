<!-- SPDX-License-Identifier: Apache-2.0 -->
# Tìm kiếm

Ứng dụng tìm sự kiện theo tên, địa điểm và ghi chú, tìm [việc cần làm](tasks.md) theo tên và ghi chú, bằng tìm kiếm toàn văn của SaigonOS. Bản khai báo `saigonos-app.json` có mục sau:

```json
"search": [
  { "table": "events", "columns": ["title", "place", "note"] },
  { "table": "tasks", "columns": ["title", "note"] }
]
```

Khi cài đặt, SaigonOS tạo index và hai hàm `search_events(q text)`, `search_tasks(q text)` theo trang [Tìm kiếm](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/apps/search.md) của SaigonOS. Hai hàm áp dụng Row-Level Security (RLS) của bảng `events` và bảng `tasks`, nên mỗi người chỉ tìm thấy sự kiện và việc của mình.

## Cách gõ

- Chữ có dấu hay không dấu đều được, chữ hoa và chữ thường được coi như nhau. Ví dụ, `hop phu huynh` tìm thấy "Họp phụ huynh".
- Khi gõ nhiều từ, sự kiện phải có đủ các từ.
- Cụm từ đặt trong dấu nháy kép phải xuất hiện liền nhau và đúng thứ tự.
- Từ có dấu trừ ở trước thì sự kiện chứa từ đó bị loại. Ví dụ, `phu huynh -hop` bỏ các sự kiện có chữ "họp".

## Trên giao diện

Ô Tìm sự kiện, việc nằm ở thanh trên cùng. Trên điện thoại, nút kính lúp mở trang tìm. Trang kết quả hiện tối đa 50 sự kiện và 50 việc khớp nhất, chia thành ba khung:

- Sắp tới: sự kiện chưa kết thúc và chuỗi lặp còn lần từ hôm nay trở đi, xếp từ sớm tới muộn.
- Đã qua: các sự kiện còn lại, xếp từ gần tới xa.
- Việc cần làm: các việc khớp, ghi hạn và thời gian còn lại, việc đã xong ghi Đã xong.

Chuỗi lặp hiện thành một dòng, ghi quy tắc lặp và lần đầu. Bấm một kết quả thì mở khung chi tiết. Với chuỗi lặp, nút Sửa mở form sửa cả chuỗi, còn nút Xóa hỏi trước rồi xóa cả chuỗi. Kết quả theo [lọc danh mục](views.md#lọc-theo-danh-mục), và trang ghi số sự kiện thuộc danh mục đang ẩn.

## Gọi qua API

Ví dụ, lời gọi sau tìm các sự kiện có chữ "họp phụ huynh":

```js
const query = new URLSearchParams({ q: "hop phu huynh", limit: "50" });
const reply = await fetch(`/apps/calendar/api/rpc/search_events?${query}`, { headers });
const found = await reply.json();
```

Hàm trả về các dòng của bảng `events`, xếp theo độ khớp. Mỗi chuỗi lặp là một dòng, với `starts_at` là thời điểm của lần đầu.
