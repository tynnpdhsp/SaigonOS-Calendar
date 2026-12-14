<!-- SPDX-License-Identifier: Apache-2.0 -->
# SaigonOS Calendar

SaigonOS Calendar là ứng dụng giúp mỗi người quản lý lịch và công việc của mình, có âm lịch và ngày lễ Việt Nam. Ứng dụng nhắc lịch, nhắc hạn qua Telegram và gửi lịch trong ngày vào mỗi buổi sáng. Trợ lý AI Agent giúp tạo sự kiện và trả lời câu hỏi về lịch và công việc. Ứng dụng chạy trên [SaigonOS](https://github.com/tynnpdhsp/SaigonOS) và được cài đặt bằng lệnh `saigonos apply`.

![Lịch tháng 12/2026 trên dữ liệu mẫu, có ảnh bìa, ngày âm, ngày lễ, các sự kiện và công việc](docs/images/month.png)

## Yêu cầu

- SaigonOS 1.6.0 trở lên đang chạy, cài đặt theo trang [Cài đặt](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/install.md) của SaigonOS.
- Node.js 24 trở lên để build giao diện và chạy lệnh tạo dữ liệu mẫu. Trong môi trường conda `saigonos`, lệnh `conda install -c conda-forge nodejs=24` cài đặt Node.js.

## Cài đặt

Các lệnh sau tải file release, kiểm tra mã băm, build giao diện rồi cài đặt ứng dụng. File release chỉ chứa mã nguồn, nên lệnh `npm ci` tải các thư viện của giao diện từ npm. Các lệnh chạy trong môi trường conda `saigonos`:

```bash
curl -fsSLO https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/download/v1.0.0/saigonos-calendar-1.0.0.tar.gz
curl -fsSLO https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/download/v1.0.0/SHA256SUMS
sha256sum --check SHA256SUMS
tar -xzf saigonos-calendar-1.0.0.tar.gz
cd saigonos-calendar-1.0.0
npm ci
npm run build
saigonos apply .
```

Cũng có thể lấy mã nguồn bằng Git:

```bash
git clone https://github.com/tynnpdhsp/SaigonOS-Calendar.git
cd SaigonOS-Calendar
npm ci
npm run build
saigonos apply .
```

Giao diện nằm ở địa chỉ `/apps/calendar/`. API của ứng dụng nằm ở địa chỉ `/apps/calendar/api/`. Người dùng cần role `calendar.nguoi-dung` để dùng ứng dụng. Role `calendar.quan-tri` dành cho người nhập lịch nghỉ lễ, tết của từng năm.

Trình duyệt chỉ cho đăng nhập khi giao diện được mở qua HTTPS hoặc qua địa chỉ localhost. Để mở giao diện từ máy khác, triển khai SaigonOS với HTTPS theo trang [Triển khai lên máy chủ](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/admin/deploy.md) của SaigonOS.

## Dữ liệu mẫu

Lệnh sau tạo hai tài khoản mẫu, một người dùng và một quản trị viên, cùng lịch của họ trong tháng trước, tháng này và tháng sau. Lệnh chạy trong thư mục của ứng dụng và in tài khoản kèm mật khẩu:

```bash
npm run sample-data
```

Các tài khoản và các trường hợp có trong dữ liệu được trình bày ở trang [Dữ liệu mẫu](docs/sample-data.md).

## Tài liệu

- [Hướng dẫn sử dụng](docs/user-guide/README.md): các bước làm trên giao diện của người dùng và quản trị viên, kèm ảnh màn hình và cách xử lý lỗi thường gặp.
- [Âm lịch](docs/lunar-calendar.md): quy tắc, cách tính, các nguồn đối chiếu và hàm đổi ngày âm dương.
- [Ngày lễ và lịch nghỉ](docs/holidays.md): danh mục ngày lễ kèm căn cứ, lịch nghỉ năm 2026 và năm 2027, cách quản trị viên nhập lịch nghỉ.
- [Sự kiện lặp lại](docs/recurrence.md): các kiểu lặp, sửa hoặc xóa riêng một lần của chuỗi, gọi qua API.
- [Công việc](docs/tasks.md): kiểu hạn, công việc lặp lại, đánh dấu xong, nhắc hạn, công việc trên lịch và gọi qua API.
- [Nhắc lịch](docs/reminders.md): mốc nhắc, kênh nhận, tin buổi sáng và cách Operaton gửi lời nhắc.
- [Các kiểu xem](docs/views.md): lịch tháng, tuần, ngày, danh sách sắp tới, sự kiện chưa rõ giờ, kéo thả và lọc theo danh mục.
- [Tìm kiếm](docs/search.md): tìm sự kiện và công việc không cần gõ dấu, cách gõ và cách gọi qua API.
- [File đính kèm](docs/attachments.md): loại file, quét mã độc, cách gắn và tải file, gọi qua API.
- [Ảnh bìa](docs/banners.md): ảnh bìa mặc định, ảnh bìa riêng của từng tháng và phần ảnh hiện trên lịch.
- [Trợ lý AI](docs/agent.md): điền form từ một câu, đọc giấy mời, khung Trợ lý, dữ liệu gửi tới service AI và cách tắt trợ lý.
- [Nhập, xuất lịch](docs/import-export.md): xuất file .ics cho Google Calendar và Outlook, nhập file .ics, những gì đọc được và cách gọi qua API.
- [In lịch tháng](docs/printing.md): in tháng đang xem ra một trang A4 ngang.
- [Dữ liệu mẫu](docs/sample-data.md): lệnh tạo dữ liệu mẫu, các tài khoản và các trường hợp có trong dữ liệu.
- [Phát hành phiên bản mới](docs/release.md): các bước phát hành dành cho maintainer.
- [CHANGELOG.md](CHANGELOG.md): các thay đổi của từng phiên bản.
- [ROADMAP.md](ROADMAP.md): các việc dự kiến làm sau.

## Đóng góp

Cách báo lỗi, đề xuất tính năng và gửi pull request được trình bày trong [CONTRIBUTING.md](CONTRIBUTING.md). Lỗ hổng bảo mật được báo cáo riêng theo [SECURITY.md](SECURITY.md).

## Giấy phép

Ứng dụng dùng giấy phép Apache-2.0. Toàn văn giấy phép nằm trong file [LICENSE](LICENSE). Các thư viện và công cụ cùng giấy phép của chúng được liệt kê trong [DEPENDENCIES.md](DEPENDENCIES.md).
