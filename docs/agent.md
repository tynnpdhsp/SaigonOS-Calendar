<!-- SPDX-License-Identifier: Apache-2.0 -->
# Trợ lý AI

Ứng dụng có ba chức năng dùng AI. Trợ lý điền form thêm sự kiện từ một câu gõ, đọc giấy mời để điền form, và trả lời câu hỏi về lịch và công việc trong khung Trợ lý. Trợ lý chỉ điền form hoặc đọc dữ liệu, người dùng xem lại rồi tự bấm lưu. Khi máy chủ chưa có khóa của service AI hoặc khi quản trị viên tắt trợ lý, mọi nút của trợ lý bị ẩn và các chức năng khác của ứng dụng vẫn chạy đủ.

## Cài đặt khóa

Bản khai báo `saigonos-app.json` khai service `ai` theo trang [Service bên ngoài](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/apps/external-services.md) của SaigonOS:

| Trường | Giá trị |
|---|---|
| `url` | `https://openrouter.ai/api/v1` |
| `key` | `CALENDAR_AI_KEY` |
| `calls` | `POST /chat/completions` và `GET /key` |
| `limit` | 30 lời gọi mỗi phút cho mỗi người dùng |

Để bật AI, tạo khóa API trên OpenRouter, ghi khóa vào dòng `CALENDAR_AI_KEY` của file `.env` trên máy chủ rồi chạy `saigonos up`. Lõi gắn khóa vào lời gọi trước khi chuyển đi, nên trình duyệt không thấy khóa. Trong trang Privacy của tài khoản OpenRouter, nên tắt mọi nhà cung cấp có thể lưu dữ liệu hoặc dùng dữ liệu để huấn luyện. Cài đặt này là lớp chặn thứ hai, sau các tham số ở mục [Dữ liệu gửi tới service AI](#dữ-liệu-gửi-tới-service-ai).

Đọc ảnh chụp và PDF quét cần SaigonOS 1.6.0 trở lên. Từ bản này, tường lửa ứng dụng web không kiểm tra body của lời gọi tới service bên ngoài, nên ảnh gửi tới service AI không bị chặn nhầm.

Model mặc định là `deepseek/deepseek-v4.1-flash-1017`. Quản trị viên đổi được model ở trang Trợ lý AI. Model phải đọc được ảnh, vì trợ lý gửi ảnh chụp giấy mời cho model. Ứng dụng không nhận model miễn phí có đuôi `:free`, vì nhà cung cấp các model này có thể lưu dữ liệu để huấn luyện.

## Điền form từ một câu

Khi thêm sự kiện, đầu form có dải Trợ lý AI. Người dùng gõ một câu rồi bấm Điền form hoặc phím Enter, ví dụ:

- "Họp chi bộ 14 giờ thứ Năm tuần sau ở phòng họp 2"
- "Giỗ ông nội mùng 10 tháng 3 âm lịch hằng năm, nhắc trước 1 ngày lúc 8 giờ tối"
- "Học tiếng Anh 19 giờ đến 20 giờ 30 thứ Hai và thứ Tư hằng tuần, 20 buổi"

Câu lệnh gửi tới model có hôm nay và bảng 8 tuần tính từ thứ Hai tuần này. Mỗi ngày trong bảng ghi thứ, ngày âm và ngày lễ, kèm nhãn tuần này, tuần sau, hôm nay. Model chọn ngày theo bảng thay vì tự tính thứ. Câu có ngày âm lịch thì model chỉ ghi ngày và tháng âm, ứng dụng tự đổi sang ngày dương bằng hàm âm lịch của mình. Không có năm thì ứng dụng lấy lần gần nhất từ hôm nay. Tháng âm thiếu thì ngày 30 lùi về ngày 29, và form ghi rõ việc này.

Model trả kết quả qua công cụ `dien_form`. Ứng dụng kiểm tra từng ô: ngày có thật, giờ kết thúc sau giờ bắt đầu, quy tắc lặp hợp lệ, mốc nhắc trong giới hạn của form. Kết quả sai được trả lại cho model kèm danh sách lỗi, mỗi lần điền gọi model tối đa 3 lần. Câu không có ngày thì trợ lý trả lời còn thiếu gì và không điền form. Câu không nói về mốc nhắc thì form dùng mốc nhắc mặc định của danh mục.

Điền xong, dải Trợ lý AI ẩn đi và giao diện báo trợ lý đã điền form. Người dùng xem lại các ô rồi bấm Thêm sự kiện. Câu lệnh hệ thống nằm trong file [form.md](../web/src/agent/prompts/form.md).

## Đọc giấy mời

Nút Đọc giấy mời trong dải Trợ lý AI nhận ảnh JPEG, PNG, WebP hoặc file PDF. Trình duyệt đọc file trước khi gửi đi:

- Ảnh được thu nhỏ còn cạnh dài 1600 px rồi gửi dạng JPEG.
- PDF được đọc bằng thư viện pdf.js. Thư viện này chỉ được tải khi người dùng chọn file PDF. Trang đầu có đủ chữ tiếng Việt thì trình duyệt chỉ gửi chữ của tối đa 4 trang đầu.
- PDF quét, hoặc PDF dùng phông chữ cũ như TCVN3 nên chữ đọc ra bị lỗi, được vẽ thành ảnh. Trình duyệt gửi tối đa 2 trang đầu.
- Mỗi lời gọi tới SaigonOS tối đa 1 MB. Ảnh lớn được nén thêm cho tới khi vừa giới hạn này.

Model điền tên, ngày, giờ, địa điểm và ghi chú như khi điền từ một câu. Ghi chú gồm số và ngày của giấy mời, cơ quan mời, người chủ trì, thành phần, nội dung và tài liệu cần chuẩn bị. File giấy mời được tự thêm vào ô File đính kèm của form.

Thư mục [scripts/sample/files](../scripts/sample/files) có ba giấy mời mẫu của một cơ quan giả định, làm theo Mẫu 1.7 Phụ lục III Nghị định 30/2020/NĐ-CP:

| File | Dạng |
|---|---|
| `giay-moi-hop.pdf` | PDF có chữ, một buổi họp có giờ bắt đầu |
| `giay-moi-tap-huan.jpg` | Ảnh chụp bằng điện thoại, lớp tập huấn kéo dài hai ngày |
| `giay-moi-hoi-nghi.pdf` | PDF quét đen trắng, hội nghị có giờ bắt đầu và giờ kết thúc |

Các file HTML cùng tên là bản gốc của ba giấy mời này.

## Khung Trợ lý

Nút Trợ lý trên thanh trên cùng mở khung hỏi lịch và công việc. Trợ lý chạy trong trình duyệt và gọi API của ứng dụng bằng access token của người hỏi, nên chỉ đọc được dữ liệu của chính người đó. Trợ lý có các công cụ chỉ đọc sau:

| Công cụ | Dữ liệu đọc được |
|---|---|
| `lich_trong_khoang` | Trong tối đa 92 ngày: các sự kiện, kể cả từng lần của sự kiện lặp lại, các việc có hạn trong khoảng, kể cả lần đã xong, và ghi chú của các tháng. Khoảng có hôm nay thì kèm các việc trễ hạn chưa xong |
| `cong_viec` | Mọi việc chưa xong theo thứ tự hạn và các việc đã xong trong 30 ngày qua |
| `tim_kiem` | Kết quả tìm sự kiện và việc theo từ khóa, như trang [Tìm kiếm](search.md) |
| `ngay_le` | Ngày lễ, ngày kỷ niệm, ngày nghỉ và ngày làm bù trong tối đa 400 ngày |
| `doi_ngay` | Đổi ngày dương lịch sang âm lịch và ngược lại bằng hàm âm lịch của ứng dụng |

Mỗi sự kiện có ngày giờ, tên, danh mục, địa điểm, ghi chú, quy tắc lặp, mốc nhắc và tên các file đính kèm. Địa điểm có trong trang Danh mục thì kèm địa chỉ. Mỗi việc có hạn, tình trạng như "còn 3 ngày", "trễ hạn 2 ngày" hay "đã xong lúc 08:30 ngày 14/12/2026", tên, danh mục, ghi chú, quy tắc lặp và mốc nhắc. Trợ lý không đọc nội dung của file đính kèm.

Kết quả của mỗi lần gọi công cụ dài tối đa 36.000 ký tự. Kết quả dài hơn được bớt các dòng cuối và ghi số dòng còn lại, để trợ lý đọc tiếp bằng khoảng ngắn hơn.

Nút có biểu tượng cái não bên trái ô hỏi bật hoặc tắt chế độ suy nghĩ. Rê chuột lên nút để xem chế độ đang bật hay tắt. Trình duyệt nhớ lựa chọn này. Lần đầu mở khung, chế độ suy nghĩ tắt.

Khi bật, mọi lời gọi model của câu hỏi có `reasoning.enabled: true` và cho model trả tối đa 8000 token thay vì 1500, vì phần suy nghĩ cũng tính vào số token này. Giữa các lần gọi công cụ, ứng dụng gửi lại phần `reasoning_details` của model để model nghĩ tiếp. Khung Trợ lý không hiện nội dung suy nghĩ. Chế độ này hợp với câu hỏi phải so sánh nhiều sự kiện, ví dụ tìm khung giờ rảnh, nhưng tốn thêm token. Điền form và đọc giấy mời luôn tắt suy nghĩ.

Trợ lý không thêm, sửa hay xóa được sự kiện và việc. Mỗi câu hỏi được gọi model tối đa 6 lần. Cuộc trò chuyện chỉ được giữ trong trang đang mở, mỗi câu hỏi gửi kèm tối đa 20 tin trước đó. Câu lệnh hệ thống nằm trong file [assistant.md](../web/src/agent/prompts/assistant.md).

## Dữ liệu gửi tới service AI

Trình duyệt gửi tới service AI các dữ liệu sau:

- Khi điền form: câu người dùng gõ, hoặc chữ hay ảnh của giấy mời. Kèm theo là bảng 8 tuần, tên các danh mục và tên của tối đa 50 địa điểm thường dùng.
- Khi hỏi trong khung Trợ lý: câu hỏi, các tin trước đó và kết quả của các công cụ chỉ đọc. Kết quả này gồm sự kiện, việc, ghi chú của tháng, tên file đính kèm và địa chỉ của địa điểm trong phần được hỏi.

Ứng dụng không đổi họ tên thành mã, vì đây là lịch riêng của người dùng và họ tên trong ảnh giấy mời không che được. Mọi lời gọi tới OpenRouter có các tham số sau:

| Tham số | Ý nghĩa |
|---|---|
| `provider.data_collection: "deny"` | Chỉ chuyển tới nhà cung cấp không lưu và không dùng dữ liệu để huấn luyện |
| `provider.zdr: true` | Chỉ chuyển tới endpoint không lưu dữ liệu |
| `provider.require_parameters: true` | Chỉ chuyển tới nhà cung cấp hỗ trợ đủ các tham số của lời gọi |
| `reasoning.enabled` | Tắt phần suy luận của model để trả lời nhanh hơn. Chỉ bật khi người dùng bật chế độ suy nghĩ trong khung Trợ lý |

Lõi không lưu nội dung lời gọi. Mỗi lời gọi có một dòng trong bảng `core.external_calls` của lõi.

## Giám sát và tắt trợ lý

Mỗi lần gọi model, trình duyệt ghi một dòng vào bảng `agent_calls`. Dòng này ghi thời điểm, tài khoản, chức năng, model, nhà cung cấp, số token, chi phí, thời gian, các công cụ đã dùng và kết quả. Câu hỏi có bật suy nghĩ được ghi thành chức năng riêng. Bảng không ghi nội dung câu hỏi và chỉ cho thêm dòng, không cho sửa hay xóa. Mỗi người dùng xem được các dòng của mình.

Trang Trợ lý AI trong nhóm Quản trị dành cho role `calendar.quan-tri`. Trang có công tắc bật, tắt trợ lý cho mọi người dùng, ô chọn model, trạng thái khóa, số lời gọi, token và chi phí của tháng theo từng chức năng, cùng các lần gọi model gần đây. Bảng số liệu của tháng chia theo bốn chức năng: Tạo sự kiện bằng AI (điền form từ một câu), Đọc giấy mời, Trợ lý và Trợ lý (bật suy nghĩ). Việc bật, tắt và đổi model được ghi vào audit log.

Công tắc trên trang này ẩn mọi nút của trợ lý. Lõi không đọc công tắc này. Để chặn hẳn ở máy chủ, xóa dòng `CALENDAR_AI_KEY` trong file `.env` rồi chạy `saigonos up`. Khi đó mọi lời gọi tới service `ai` nhận mã 503.

## Gọi qua API

| Lời gọi | Việc |
|---|---|
| `GET /apps/calendar/api/agent_settings` | Xem trợ lý đang bật hay tắt và model đang dùng |
| `POST /apps/calendar/api/rpc/set_agent` | Bật, tắt trợ lý hoặc đổi model, chỉ cho `calendar.quan-tri`, ví dụ `{"enabled": true, "model": "deepseek/deepseek-v4.1-flash-1017"}` |
| `POST /apps/calendar/api/rpc/record_agent_call` | Ghi một lần gọi model của người đang đăng nhập |
| `GET /apps/calendar/api/agent_calls` | Xem các lần gọi model, người dùng chỉ thấy dòng của mình |
| `GET /apps/calendar/api/rpc/agent_usage?month=2026-12-01` | Số lời gọi, lời gọi lỗi, token và chi phí của tháng theo từng chức năng |
