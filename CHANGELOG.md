<!-- SPDX-License-Identifier: Apache-2.0 -->
# Nhật ký thay đổi

File này ghi lại các thay đổi đáng chú ý của SaigonOS Calendar. Cách ghi tuân theo [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Số phiên bản tuân theo [Semantic Versioning](https://semver.org/lang/vi/).

Mục "Chưa phát hành" ghi các thay đổi đã có trên `main` nhưng chưa có trong release nào.

## [Chưa phát hành]

### Thêm

- Bản khai báo của ứng dụng `calendar` với hai role. Role `calendar.nguoi-dung` quản lý lịch của mình. Role `calendar.quan-tri` nhập lịch nghỉ lễ, tết của từng năm. Mọi lời gọi API cần một trong hai role.
- Danh mục sự kiện của từng người, gồm tên và màu. Người dùng mới có sẵn ba danh mục Công việc, Cá nhân và Gia đình. Mỗi người luôn còn ít nhất một danh mục. Mỗi người chỉ xem và sửa được danh mục của mình.
- Danh sách địa điểm thường dùng của từng người, gồm tên và địa chỉ.
- Sự kiện có giờ hoặc cả ngày, kéo dài một hoặc nhiều ngày, tối đa 366 ngày, kèm địa điểm và ghi chú. Sự kiện cả ngày tính từ 0 giờ theo giờ Việt Nam. Mỗi sự kiện thuộc một danh mục của chính người đó. Danh mục còn sự kiện thì không xóa được.
- Ghi chú tháng của từng người, mỗi tháng một ghi chú tối đa 2000 ký tự. Hàm `save_month_note` lưu ghi chú, lưu nội dung trống thì xóa ghi chú.
