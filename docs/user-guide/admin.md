<!-- SPDX-License-Identifier: Apache-2.0 -->
# Hướng dẫn cho quản trị viên

Trang này dành cho người có role `calendar.quan-tri`. Quản trị viên dùng lịch của mình như ở trang [Hướng dẫn cho người dùng](user.md). Đăng nhập, giao diện chung và các lỗi chung được trình bày ở trang [Hướng dẫn sử dụng](README.md).

## Nhập lịch nghỉ lễ, tết

Lịch nghỉ lễ, tết gồm các ngày nghỉ và ngày làm bù do Nhà nước công bố hằng năm. Lịch tháng của mọi người dùng hiện các ngày này.

![Trang lịch nghỉ lễ, tết](images/days-off.png)

1. Bấm Lịch nghỉ lễ, tết ở menu bên trái, nhóm Quản trị.
2. Chọn năm. Hai nút mũi tên chuyển sang năm trước, năm sau.
3. Bấm Thêm ngày nghỉ để thêm một ngày hoặc một khoảng ngày, kèm tên và căn cứ, ví dụ số thông báo của Bộ Nội vụ. Ngày đã có trong danh sách được bỏ qua.
4. Bấm Thêm ngày làm bù để thêm ngày đi làm bù.
5. Mỗi dòng có nút Sửa và nút Xóa.
6. Khung Các dịp nghỉ lễ, tết gộp các ngày nghỉ liền nhau thành từng dịp và đếm số ngày nghỉ. Bấm tên dịp để xem trên lịch tháng.

Danh mục ngày lễ và căn cứ pháp lý được trình bày ở trang [Ngày lễ và lịch nghỉ](../holidays.md).

## Bật, tắt trợ lý AI

![Trang Trợ lý AI](images/agent-admin.png)

1. Bấm Trợ lý AI ở menu bên trái, nhóm Quản trị.
2. Bật hoặc tắt trợ lý cho mọi người dùng. Khi trợ lý tắt, mọi nút của trợ lý bị ẩn.
3. Gõ tên model theo dạng nhà phát triển/tên model rồi bấm Lưu model. Model phải đọc được ảnh, và không dùng model miễn phí có đuôi `:free`.
4. Bảng số liệu ghi số lời gọi, token và chi phí của tháng theo từng chức năng. Câu hỏi có bật suy nghĩ nằm ở dòng Trợ lý (bật suy nghĩ). Bảng bên dưới liệt kê các lần gọi model gần đây.

Khóa của dịch vụ AI được đặt ở biến `CALENDAR_AI_KEY` trong file `.env` của hệ thống, như ở trang [Trợ lý AI](../agent.md).
