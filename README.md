<!-- SPDX-License-Identifier: Apache-2.0 -->
# SaigonOS Calendar

SaigonOS Calendar là ứng dụng giúp mỗi người quản lý lịch của mình, có âm lịch và ngày lễ Việt Nam. Ứng dụng chạy trên [SaigonOS](https://github.com/tynnpdhsp/SaigonOS) và được cài đặt bằng lệnh `saigonos apply`.

Ứng dụng đang được xây dựng và chưa có phiên bản phát hành. Các thay đổi được ghi trong [CHANGELOG.md](CHANGELOG.md).

## Yêu cầu

- SaigonOS 1.5.0 trở lên đang chạy, cài đặt theo trang [Cài đặt](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/install.md) của SaigonOS.
- Node.js 24 trở lên, chỉ cần khi phát triển ứng dụng.

## Cài đặt

Các lệnh sau chạy trong môi trường conda `saigonos`:

```bash
git clone https://github.com/tynnpdhsp/SaigonOS-Calendar.git
cd SaigonOS-Calendar
saigonos apply .
```

## Tài liệu

- [Âm lịch](docs/lunar-calendar.md): quy tắc, cách tính, các nguồn đối chiếu và hàm đổi ngày âm dương.
- [Ngày lễ và lịch nghỉ](docs/holidays.md): danh mục ngày lễ kèm căn cứ, lịch nghỉ năm 2026 và năm 2027, cách quản trị viên nhập lịch nghỉ.
- [Phát hành phiên bản mới](docs/release.md): các bước phát hành dành cho maintainer.
- [CHANGELOG.md](CHANGELOG.md): các thay đổi của từng phiên bản.

## Đóng góp

Cách báo lỗi, đề xuất tính năng và gửi pull request được trình bày trong [CONTRIBUTING.md](CONTRIBUTING.md). Lỗ hổng bảo mật được báo cáo riêng theo [SECURITY.md](SECURITY.md).

## Giấy phép

Ứng dụng dùng giấy phép Apache-2.0. Toàn văn giấy phép nằm trong file [LICENSE](LICENSE). Các thư viện và công cụ cùng giấy phép của chúng được liệt kê trong [DEPENDENCIES.md](DEPENDENCIES.md).
