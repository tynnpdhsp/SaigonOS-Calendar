<!-- SPDX-License-Identifier: Apache-2.0 -->
# Nhật ký thay đổi

File này ghi lại các thay đổi đáng chú ý của SaigonOS Calendar. Cách ghi tuân theo [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Số phiên bản tuân theo [Semantic Versioning](https://semver.org/lang/vi/).

Mục "Chưa phát hành" ghi các thay đổi đã có trên `main` nhưng chưa có trong release nào.

## [Chưa phát hành]

### Thêm

- Bản khai báo của ứng dụng `calendar` với hai role. Role `calendar.nguoi-dung` quản lý lịch của mình. Role `calendar.quan-tri` nhập lịch nghỉ lễ, tết của từng năm. Mọi lời gọi API cần một trong hai role.
