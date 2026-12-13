<!-- SPDX-License-Identifier: Apache-2.0 -->
# SaigonOS Calendar

SaigonOS Calendar là ứng dụng giúp mỗi người quản lý lịch của mình, có âm lịch và ngày lễ Việt Nam. Ứng dụng chạy trên [SaigonOS](https://github.com/tynnpdhsp/SaigonOS) và được cài đặt bằng lệnh `saigonos apply`.

Ứng dụng đang được xây dựng và chưa có phiên bản phát hành. Các thay đổi được ghi trong [CHANGELOG.md](CHANGELOG.md).

## Yêu cầu

- SaigonOS 1.5.0 trở lên đang chạy, cài đặt theo trang [Cài đặt](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/install.md) của SaigonOS.
- Node.js 24 trở lên để build giao diện. Trong môi trường conda `saigonos`, lệnh `conda install -c conda-forge nodejs=24` cài đặt Node.js.

## Cài đặt

Các lệnh sau lấy mã nguồn, build giao diện rồi cài đặt ứng dụng. Lệnh `npm ci` tải các thư viện của giao diện từ npm. Các lệnh chạy trong môi trường conda `saigonos`:

```bash
git clone https://github.com/tynnpdhsp/SaigonOS-Calendar.git
cd SaigonOS-Calendar
npm ci
npm run build
saigonos apply .
```

Giao diện nằm ở địa chỉ `/apps/calendar/`. API của ứng dụng nằm ở địa chỉ `/apps/calendar/api/`. Người dùng cần role `calendar.nguoi-dung` để dùng ứng dụng. Role `calendar.quan-tri` dành cho người nhập lịch nghỉ lễ, tết của từng năm.

## Dữ liệu mẫu

Lệnh sau tạo hai tài khoản mẫu, một người dùng và một quản trị viên, cùng lịch của họ trong tháng trước, tháng này và tháng sau. Lệnh chạy trong thư mục của ứng dụng và in tài khoản kèm mật khẩu:

```bash
npm run sample-data
```

Các tài khoản và các trường hợp có trong dữ liệu được trình bày ở trang [Dữ liệu mẫu](docs/sample-data.md).

## Tài liệu

- [Âm lịch](docs/lunar-calendar.md): quy tắc, cách tính, các nguồn đối chiếu và hàm đổi ngày âm dương.
- [Ngày lễ và lịch nghỉ](docs/holidays.md): danh mục ngày lễ kèm căn cứ, lịch nghỉ năm 2026 và năm 2027, cách quản trị viên nhập lịch nghỉ.
- [Dữ liệu mẫu](docs/sample-data.md): lệnh tạo dữ liệu mẫu, các tài khoản và các trường hợp có trong dữ liệu.
- [Phát hành phiên bản mới](docs/release.md): các bước phát hành dành cho maintainer.
- [CHANGELOG.md](CHANGELOG.md): các thay đổi của từng phiên bản.

## Đóng góp

Cách báo lỗi, đề xuất tính năng và gửi pull request được trình bày trong [CONTRIBUTING.md](CONTRIBUTING.md). Lỗ hổng bảo mật được báo cáo riêng theo [SECURITY.md](SECURITY.md).

## Giấy phép

Ứng dụng dùng giấy phép Apache-2.0. Toàn văn giấy phép nằm trong file [LICENSE](LICENSE). Các thư viện và công cụ cùng giấy phép của chúng được liệt kê trong [DEPENDENCIES.md](DEPENDENCIES.md).
