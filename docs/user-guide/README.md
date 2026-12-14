<!-- SPDX-License-Identifier: Apache-2.0 -->
# Hướng dẫn sử dụng

Ứng dụng chạy tại địa chỉ `/apps/calendar/` của hệ thống. Mỗi người chỉ thấy lịch của chính mình. Menu bên trái chỉ hiện các trang của những vai trò mà tài khoản được cấp.

Mỗi trang hướng dẫn dưới đây gồm các bước làm trên ảnh màn hình có đánh số. Số trên ảnh khớp với số của từng bước. Ảnh được chụp trên [dữ liệu mẫu](../sample-data.md) ngày 14/12/2026 và ngày 15/12/2026.

| Vai trò | Role | Trang hướng dẫn |
|---|---|---|
| Người dùng | `calendar.nguoi-dung` | [Người dùng](user.md) |
| Quản trị viên | `calendar.quan-tri` | [Quản trị viên](admin.md) |

## Đăng nhập

- Mở địa chỉ `/apps/calendar/` của hệ thống rồi đăng nhập bằng tài khoản do người quản trị cấp. Trang đăng nhập dùng chung cho mọi ứng dụng của hệ thống.
- Lần đầu đăng nhập, ứng dụng tạo sẵn bốn danh mục Công việc, Cá nhân, Gia đình và Ghi chú.
- Để đổi mật khẩu hoặc đăng xuất, bấm vào tên của mình ở góc phải thanh trên rồi chọn Tài khoản và mật khẩu hoặc Đăng xuất.

## Giao diện chung

- Thanh trên ghi thứ, ngày dương và ngày âm của hôm nay. Ô Tìm sự kiện, việc mở trang kết quả tìm kiếm.
- Nút Trợ lý mở khung hỏi về lịch và công việc bằng trợ lý AI. Nút chỉ hiện khi quản trị viên đã bật trợ lý và hệ thống đã có khóa của dịch vụ AI.
- Chuông ghi số thông báo chưa đọc, gồm lời nhắc lịch, lời nhắc hạn của việc và tin buổi sáng. Bấm vào một thông báo để mở ngày đó trên lịch, hoặc mở việc đó ở trang Việc cần làm.

### Trên điện thoại

![Lịch tháng trên điện thoại](images/phone.png)

1. Bấm nút này để mở menu.
2. Bấm một ngày để chọn ngày đó. Ngày có sự kiện có chấm tròn màu theo danh mục, ngày có việc có chấm vuông, ngày lễ có chấm rỗng.
3. Các sự kiện và việc của ngày đang chọn hiện dưới lịch. Bấm một dòng để xem chi tiết, bấm Thêm sự kiện hoặc Thêm việc để thêm vào ngày này.

## Lỗi chung

| Thông báo | Cách xử lý |
|---|---|
| Chưa đăng nhập được qua địa chỉ này | Trang được mở bằng địa chỉ http:// của một máy khác. Mở ứng dụng bằng địa chỉ https:// của hệ thống. Nếu hệ thống chưa có địa chỉ này thì báo người quản trị |
| Tài khoản chưa được cấp quyền dùng ứng dụng | Tài khoản chưa có role nào của ứng dụng. Đề nghị người quản trị cấp role theo bảng trên rồi đăng nhập lại |
| Phiên đăng nhập đã kết thúc | Bấm Đăng nhập lại. Thao tác chưa được lưu thì làm lại sau khi đăng nhập |
| Không kết nối được tới máy chủ. Hãy kiểm tra mạng rồi thử lại. | Kiểm tra kết nối mạng rồi làm lại thao tác |
| Máy chủ đang bận hoặc tạm thời không trả lời. Hãy thử lại sau ít giây. | Chờ vài giây rồi làm lại thao tác |
| Bạn gửi quá nhiều yêu cầu trong thời gian ngắn. Hãy chờ ít giây rồi thử lại. | Chờ vài giây rồi làm lại thao tác |
| Tài khoản của bạn không được phép thực hiện thao tác này. | Thao tác này dành cho quản trị viên |
| Hệ thống chặn thao tác này vì nội dung có dấu hiệu tấn công. Hãy bỏ các ký tự lạ rồi thử lại. | Nội dung có đoạn giống mã lệnh, ví dụ thẻ HTML. Bỏ đoạn đó rồi lưu lại |
| Thời điểm kết thúc phải sau thời điểm bắt đầu. Một sự kiện kéo dài tối đa 366 ngày. | Sửa ngày giờ kết thúc của sự kiện |
| Dữ liệu vừa được thay đổi ở nơi khác. Hãy tải lại trang rồi thử lại. | Tải lại trang để xem dữ liệu mới nhất rồi làm lại |
