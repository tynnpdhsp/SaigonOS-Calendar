<!-- SPDX-License-Identifier: Apache-2.0 -->
# Ảnh bìa

Lịch tháng có ảnh bìa cạnh tên tháng. Mỗi tháng có một ảnh bìa mặc định hợp với mùa. Tác giả, nguồn và giấy phép của 12 ảnh mặc định được ghi ở mục [Hình ảnh](../DEPENDENCIES.md#hình-ảnh) của DEPENDENCIES.md. Dòng ở cuối trang lịch ghi tên, tác giả và giấy phép của ảnh mặc định đang hiện.

## Ảnh bìa riêng

Mỗi người dùng thay được ảnh bìa của từng tháng bằng ảnh riêng. Ảnh riêng của một tháng dùng cho tháng đó của mọi năm, và chỉ người tải lên thấy ảnh.

- Nút có biểu tượng ảnh nằm ở góc dưới bên phải của ảnh bìa. Trên máy tính, rê chuột vào nút thì hiện chữ Đổi ảnh bìa. Nút mở hộp thoại Ảnh bìa tháng của tháng đang xem.
- Nút Chọn ảnh từ máy nhận ảnh JPEG, PNG hoặc WebP. Trước khi tải lên, trình duyệt thu nhỏ ảnh còn rộng 1600 px và lưu dạng WebP. Trình duyệt không lưu được WebP thì ảnh được lưu dạng JPEG.
- Lịch tháng chỉ hiện một dải ngang của ảnh. Hộp thoại để sáng dải sẽ hiện theo cỡ ảnh bìa của cửa sổ đang mở và làm tối phần còn lại. Thanh trượt bên phải chọn dải ảnh từ trên xuống dưới.
- Nút Lưu ảnh bìa dùng được khi ảnh đã quét mã độc xong.
- Nút Dùng ảnh mặc định trả tháng đó về ảnh bìa mặc định.
- Tháng dùng ảnh riêng thì không có dòng nguồn ảnh ở cuối trang.

Ảnh đã được thay, ảnh của tháng đã trả về ảnh mặc định và ảnh vừa chọn mà không lưu đều bị xóa khỏi kho file. Ảnh còn được một tháng khác hoặc một sự kiện dùng thì được giữ lại. Cách xóa giống file đính kèm, được trình bày ở mục [Khi nào file bị xóa](attachments.md#khi-nào-file-bị-xóa).

## Dữ liệu

Bảng `banners` có một dòng cho mỗi người và mỗi tháng có ảnh riêng. Dòng ghi mã file và cột `focus` từ 0 đến 100 cho vị trí của dải ảnh, với 0 là phần trên cùng. Trigger của bảng chỉ nhận ảnh JPEG, PNG hoặc WebP do chính người gọi tải lên và đã quét mã độc xong.

Hàm `save_banner(month, file_id, focus)` thêm hoặc thay ảnh của một tháng. Để dùng lại ảnh mặc định, giao diện xóa dòng của tháng đó bằng lời gọi `DELETE /apps/calendar/api/banners?month=eq.12`.
