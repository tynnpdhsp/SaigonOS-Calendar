<!-- SPDX-License-Identifier: Apache-2.0 -->
# Nhật ký thay đổi

File này ghi lại các thay đổi đáng chú ý của SaigonOS Calendar. Cách ghi tuân theo [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Số phiên bản tuân theo [Semantic Versioning](https://semver.org/lang/vi/).

Mục "Chưa phát hành" ghi các thay đổi đã có trên `main` nhưng chưa có trong release nào.

## [Chưa phát hành]

## [1.3.0] - 2026-12-30

### Thêm

- File bị xóa khỏi kho file khi được gỡ khỏi sự kiện, hoặc khi sự kiện có file đó bị xóa. Ảnh bìa riêng bị xóa khi được thay hoặc khi tháng trở lại ảnh mặc định. File còn được một sự kiện hay một ảnh bìa khác dùng thì được giữ lại.
- File vừa tải lên bị xóa khi form sự kiện hoặc hộp thoại ảnh bìa được đóng mà không lưu.
- Chạy lại lệnh `npm run sample-data` thì file đính kèm và ảnh bìa của lần chạy trước cũng bị xóa.

### Thay đổi

- Ứng dụng cần SaigonOS 1.7.0 trở lên, vì từ bản này ứng dụng xóa được file. Nâng cấp ứng dụng không thay đổi sự kiện, file đính kèm và ảnh bìa đang có. CI chạy integration test trên SaigonOS 1.7.0.
- Hộp xác nhận xóa sự kiện có file ghi rõ file đính kèm cũng bị xóa.
- Giao diện đọc việc cần làm bằng danh sách cột thay cho `select=*`.

## [1.2.0] - 2026-12-15

### Thêm

- Nút có biểu tượng cái não trong khung Trợ lý bật hoặc tắt chế độ suy nghĩ của model. Trang Trợ lý AI tách riêng số liệu của các câu hỏi có bật suy nghĩ.
- Hai màu mới cho danh mục là Hồng và Vàng. Màu hồng cũ đổi tên thành Hồng đậm.
- Khung chi tiết của ngày trên lịch tháng có nút đóng ở góc phải trên.

### Thay đổi

- Sidebar trên máy tính hẹp từ 248 px còn 208 px.
- Ở trang Trợ lý AI, chức năng Gõ một câu đổi tên thành Tạo sự kiện bằng AI.
- Số âm lịch và số ngày của tháng trước, tháng sau trên lịch tháng nhạt hơn.

## [1.1.0] - 2026-12-15

### Thêm

- Việc cần làm có hạn theo ngày, có hạn theo ngày và giờ, hoặc chưa có hạn. Trang Việc cần làm chia việc theo hạn, có ô thêm nhanh, đánh dấu xong có nút Hoàn tác và nhóm các việc đã xong trong 30 ngày qua.
- Việc lặp lại theo các kiểu lặp của sự kiện. Đánh dấu xong thì việc chuyển sang hạn kế tiếp, tính từ hạn cũ.
- Việc có hạn hiện trên lịch tháng, lịch tuần, lịch ngày, danh sách sắp tới và bản in. Khung chi tiết của ngày có nút Thêm việc.
- Lời nhắc hạn của việc qua chuông, Telegram riêng và email. Tin buổi sáng có các việc tới hạn trong ngày và các việc trễ hạn.
- Tìm việc theo tên và ghi chú ở trang Tìm kiếm.

### Thay đổi

- Khung chi tiết của ngày xếp sự kiện và việc theo giờ, và luôn nằm trọn trong màn hình.
- Trang Danh mục ghi số sự kiện và số việc của từng danh mục. Danh mục còn việc thì không xóa được. Trên màn hình rộng dưới 1600 px, hai bảng của trang nằm chồng lên nhau.
- Dữ liệu mẫu có việc cần làm. Sự kiện "Hạn nộp báo cáo tháng" của tài khoản nthuong được thay bằng việc "Nộp báo cáo tháng" lặp ngày 25 hằng tháng.
- Khung Trợ lý đọc được việc cần làm, kể cả việc trễ hạn và việc đã xong, cùng ghi chú của tháng, mốc nhắc, tên file đính kèm và địa chỉ của địa điểm. Công cụ tìm của trợ lý tìm cả sự kiện và việc. Ghi chú gửi tới model không còn bị cắt ở 500 ký tự. Kết quả của mỗi lần đọc được giữ dưới giới hạn độ dài và ghi rõ phần còn lại.

### Sửa lỗi

- Ở trang Cài đặt, câu mô tả không còn xuống dòng khi bên phải còn chỗ trống.
- Ở trang Danh mục, câu nhắc lịch không còn đè lên nút Sửa.

## [1.0.0] - 2026-12-14

### Thêm

- Xuất lịch ra file .ics theo RFC 5545 ở trang Cài đặt, chọn được các danh mục cần xuất. File mở được bằng Google Calendar, Outlook và các ứng dụng lịch khác. Mỗi lần của sự kiện lặp theo âm lịch được xuất thành một sự kiện riêng, lặp hằng năm thì trong 10 năm tới, lặp hằng tháng thì trong 2 năm tới.
- Nhập lịch từ file .ics kiểu Google Calendar, Outlook hoặc file do ứng dụng xuất ra. Bản xem trước cho biết số sự kiện, danh mục nhận sự kiện, các sự kiện không nhập được kèm lý do. Sự kiện nhập giữ UID của file nên nhập lại không tạo bản trùng. Cột `uid` của bảng `events` và hàm `import_events` lưu UID và nhập sự kiện.
- Nút In ở lịch tháng in tháng đang xem ra một trang A4 ngang.
- Trang tài liệu Nhập, xuất lịch và In lịch tháng.
- File lịch mẫu `scripts/sample/files/lich-google.ics` cùng định dạng file xuất từ Google Calendar, để thử nhập lịch.
- Hướng dẫn sử dụng cho người dùng và quản trị viên, kèm ảnh màn hình có đánh số theo từng bước. README có ảnh lịch tháng.
- ROADMAP.md ghi các việc dự kiến làm sau.

### Thay đổi

- Tài khoản mẫu `pmquang` có lịch của một người quản lý với 28 sự kiện, gồm các chuỗi lặp, sự kiện nhiều ngày và sự kiện chưa rõ giờ.
- DEPENDENCIES.md ghi thêm kết quả rà giấy phép của thư viện được đóng gói, phông chữ, ảnh chụp màn hình, file mẫu và danh mục ngày lễ.

### Sửa lỗi

- Tên tài khoản ở thanh trên, tên sự kiện ở lịch tuần, các bảng và thời gian của sự kiện không còn để một chữ rơi xuống dòng khi cửa sổ hẹp. Khi thanh trên chật, ô tìm kiếm co lại rồi dòng ngày âm lịch được ẩn.
- Giờ Việt Nam được tính là UTC+7 cho mọi năm. Trước đây cơ sở dữ liệu dùng múi giờ `Asia/Ho_Chi_Minh`, có giờ +08 trước ngày 13/6/1975. Vì vậy không lưu được sự kiện cả ngày trước ngày này, ví dụ sinh nhật lặp hằng năm tính từ năm sinh, và giờ của chuỗi lặp bắt đầu trước ngày này lệch 1 giờ.

## [0.5.0] - 2026-12-14

### Thêm

- Trợ lý AI điền form thêm sự kiện từ một câu gõ, kể cả ngày âm lịch, sự kiện nhiều ngày, sự kiện lặp lại và mốc nhắc. Model chọn ngày theo bảng 8 tuần có thứ, ngày âm và ngày lễ. Ngày âm lịch do ứng dụng đổi sang ngày dương. Kết quả của model được kiểm tra trước khi điền vào form, người dùng xem lại rồi tự bấm lưu.
- Đọc giấy mời dạng ảnh chụp, PDF có chữ và PDF quét để điền form. Trình duyệt thu nhỏ ảnh, đọc chữ của PDF bằng thư viện pdf.js và vẽ PDF quét thành ảnh trước khi gửi. File giấy mời được tự thêm vào ô File đính kèm. Thư mục `scripts/sample/files` có ba giấy mời mẫu.
- Khung Trợ lý trên thanh trên cùng trả lời câu hỏi về lịch, ngày lễ và âm lịch bằng các công cụ chỉ đọc.
- Trang Trợ lý AI cho role `calendar.quan-tri`: bật, tắt trợ lý, chọn model, xem trạng thái khóa, số liệu của tháng và các lần gọi model. Bảng `agent_settings`, `agent_calls` và các hàm `set_agent`, `record_agent_call`, `agent_usage` lưu cài đặt và nhật ký lời gọi model. Nhật ký không ghi nội dung câu hỏi và chỉ cho thêm dòng.
- Service `ai` tới OpenRouter với khóa `CALENDAR_AI_KEY` trong bản khai báo. Khi chưa có khóa hoặc trợ lý đang tắt, mọi nút của trợ lý bị ẩn.
- Trang tài liệu Trợ lý AI.

### Thay đổi

- Form sự kiện cao hơn 16 px và ô Ghi chú bắt đầu từ một dòng, nên form của sự kiện lặp hằng tuần vừa màn hình 1920 × 930 mà không phải cuộn.
- Ứng dụng cần SaigonOS 1.6.0 trở lên, vì từ bản này tường lửa ứng dụng web cho ảnh gửi tới service AI đi qua. CI chạy integration test trên SaigonOS 1.6.0.

## [0.4.0] - 2026-12-14

### Thêm

- File đính kèm của sự kiện, tối đa 10 file mỗi sự kiện. File được tải lên kho file của SaigonOS và được quét mã độc bằng ClamAV. Chỉ người tải lên đọc được file. Ứng dụng nhận file PDF, ảnh JPEG, PNG, WebP, Word `.docx`, Excel `.xlsx`, văn bản `.txt` và `.csv`. Form sự kiện chỉ lưu được khi mọi file đã quét mã độc xong. Bảng `attachments` và hàm `save_attachments` lưu danh sách file của từng sự kiện.
- Xem file đính kèm ngay trên trình duyệt. Ảnh và file văn bản hiện trong hộp thoại, PDF mở trong tab mới, file Word và Excel được tải về. Mỗi file có nút Tải về.
- Ảnh bìa riêng cho từng tháng, dùng cho tháng đó của mọi năm. Trình duyệt thu nhỏ ảnh còn rộng 1600 px trước khi tải lên. Hộp thoại đổi ảnh bìa có thanh trượt để chọn phần ảnh hiện trên lịch và nút dùng lại ảnh mặc định. Bảng `banners` và hàm `save_banner` lưu ảnh bìa riêng.
- Dữ liệu mẫu có file đính kèm và một ảnh bìa riêng của tài khoản `nthuong`.
- Trang tài liệu File đính kèm và Ảnh bìa.

### Thay đổi

- Lệnh `npm run sample-data` đăng nhập bằng tài khoản `nthuong` qua địa chỉ `SAIGONOS_URL` để tải file mẫu lên, nên máy chạy lệnh cần mở được địa chỉ này.

## [0.3.0] - 2026-12-14

### Thêm

- Sự kiện chưa rõ giờ cho trường hợp mới biết ngày mà chưa biết giờ. Ô Thời gian của form có ba lựa chọn Có giờ, Cả ngày và Chưa rõ giờ. Sự kiện chưa rõ giờ được lưu như sự kiện cả ngày dài một ngày, kèm cột `time_unknown`, nên lặp lại và nhắc lịch như sự kiện cả ngày. Lịch tháng hiện `--:--` ở chỗ của giờ. Khung chi tiết, lời nhắc và tin buổi sáng ghi "chưa rõ giờ".
- Lịch tuần và lịch ngày có hàng Cả ngày, lưới giờ và vạch giờ hiện tại. Đầu mỗi cột ghi ngày âm và ngày lễ. Sự kiện trùng giờ được xếp cạnh nhau. Bấm chỗ trống của lưới giờ thì thêm sự kiện bắt đầu từ giờ đó. Trên điện thoại, lịch tuần hiện thành danh sách theo ngày.
- Danh sách Sắp tới liệt kê sự kiện và ngày lễ của 30 ngày, xem thêm được tới 360 ngày.
- Nút chọn kiểu xem Tháng, Tuần, Ngày và Sắp tới. Trình duyệt nhớ kiểu xem đã chọn.
- Kéo thả trên máy tính để dời sự kiện sang ngày khác ở lịch tháng, hoặc sang ngày, giờ khác theo bước 15 phút ở lịch tuần và lịch ngày. Sự kiện giữ độ dài. Thông báo sau khi dời có nút Hoàn tác. Kéo một lần của chuỗi lặp thì giao diện hỏi trước rồi chỉ dời lần đó.
- Tìm sự kiện theo tên, địa điểm và ghi chú bằng tìm kiếm toàn văn của SaigonOS, gõ không dấu vẫn tìm được. Ô tìm nằm ở thanh trên cùng. Kết quả chia thành hai khung Sắp tới và Đã qua.
- Lọc lịch và kết quả tìm kiếm theo danh mục. Trình duyệt nhớ các danh mục đang ẩn.
- Dữ liệu mẫu có hai sự kiện chưa rõ giờ.
- Trang tài liệu Các kiểu xem và Tìm kiếm.

### Thay đổi

- Mục menu Lịch tháng đổi tên thành Xem lịch, vì trang có bốn kiểu xem.

### Sửa lỗi

- Ô giờ của mốc nhắc cho sự kiện cả ngày không còn bị cắt chữ.

## [0.2.0] - 2026-12-13

### Thêm

- Sự kiện lặp lại hằng ngày, hằng tuần vào các thứ đã chọn, hằng tháng, hằng năm, hằng tháng hoặc hằng năm theo âm lịch. Chuỗi lặp cứ một hoặc nhiều ngày, tuần, tháng hay năm một lần và kết thúc sau một số lần, tới một ngày hoặc không kết thúc. Lặp hằng tháng vào ngày 29, 30 hoặc 31 thì bỏ qua tháng không có ngày đó, theo RFC 5545. Lặp theo âm lịch vào ngày 30 thì tháng thiếu lùi về ngày 29. Lặp hằng năm theo âm lịch không rơi vào tháng nhuận.
- Sửa hoặc xóa riêng một lần của chuỗi, hoặc cả chuỗi. Hàm `occurrences` trả về các lần của sự kiện trong một khoảng thời gian. Bảng `skipped_days` ghi các lần đã xóa, cột `series_id` và `replaces` ghi lần đã sửa riêng.
- Mỗi sự kiện có tối đa 5 mốc nhắc, lấy sẵn từ mốc nhắc mặc định của danh mục. Sự kiện có giờ nhắc trước từ 0 phút tới 1 tuần. Sự kiện cả ngày nhắc vào một giờ của ngày đó hoặc của vài ngày trước. Các danh mục có sẵn nhắc trước 15 phút, riêng danh mục Ghi chú không nhắc.
- Quy trình Operaton `calendar.reminders` chạy vào đầu mỗi phút, gửi lời nhắc tới chuông thông báo, chat Telegram riêng của người đã kết nối và email của người đã bật nhắc qua email. Lời nhắc được tính từ dữ liệu lúc gửi, nên sự kiện đã dời giờ hoặc đã xóa không còn lời nhắc cũ. Mỗi lời nhắc chỉ gửi một lần.
- Tin buổi sáng gửi lịch trong ngày vào giờ người dùng chọn, gồm ngày âm, ngày lễ và các sự kiện, kể cả các lần của sự kiện lặp lại.
- Chuông thông báo trên thanh trên của giao diện, nhận lời nhắc tức thời qua Centrifugo.
- Trang Cài đặt để kết nối Telegram, chọn giờ nhận tin buổi sáng, bật nhắc qua email và chọn ngày đầu tuần của lịch tháng là thứ Hai hoặc Chủ Nhật.
- Dữ liệu mẫu có sự kiện lặp lại, lần đã xóa, lần đã sửa riêng, mốc nhắc và cài đặt của hai tài khoản mẫu.
- Trang tài liệu Sự kiện lặp lại và Nhắc lịch.

### Thay đổi

- Bấm vào một sự kiện thì mở khung chi tiết, có nút Sửa và nút Xóa, thay vì mở thẳng form sửa. Form sửa không còn nút xóa và vừa một màn hình máy tính.

## [0.1.0] - 2026-12-13

### Thêm

- Bản khai báo của ứng dụng `calendar` với hai role. Role `calendar.nguoi-dung` quản lý lịch của mình. Role `calendar.quan-tri` nhập lịch nghỉ lễ, tết của từng năm. Mọi lời gọi API cần một trong hai role.
- Danh mục sự kiện của từng người, gồm tên và màu. Người dùng mới có sẵn bốn danh mục Công việc, Cá nhân, Gia đình và Ghi chú. Mỗi người luôn còn ít nhất một danh mục.
- Danh sách địa điểm thường dùng của từng người, gồm tên và địa chỉ.
- Sự kiện có giờ hoặc cả ngày, kéo dài một hoặc nhiều ngày, tối đa 366 ngày, kèm địa điểm và ghi chú. Sự kiện cả ngày tính từ 0 giờ theo giờ Việt Nam. Mỗi sự kiện thuộc một danh mục của chính người đó. Danh mục còn sự kiện thì không xóa được.
- Ghi chú tháng của từng người, mỗi tháng một ghi chú tối đa 2000 ký tự. Hàm `save_month_note` lưu ghi chú, lưu nội dung trống thì xóa ghi chú.
- Âm lịch Việt Nam theo giờ UTC+7 cho các năm 1900–2100, tính từ thuật toán thiên văn đã công bố, kèm tên năm theo can chi và ngày tiết Thanh minh.
- Bảng tháng âm và ngày tiết Thanh minh 1900–2100 trong cơ sở dữ liệu. Hàm `lunar_date` đổi ngày dương sang ngày âm, hàm `solar_date` đổi ngày âm sang ngày dương. Lệnh `npm run lunar-table` tạo lại file SQL của bảng từ cách tính âm lịch.
- Danh mục ngày lễ gồm ngày nghỉ lễ, tết hưởng nguyên lương theo Bộ luật Lao động, kể cả hai ngày 27/7 và 24/11 từ năm 2027, ngày lễ lớn theo Nghị định 145/2013/NĐ-CP, một số ngày kỷ niệm và lễ, tết truyền thống theo âm lịch. Mỗi ngày có ghi căn cứ.
- Lịch nghỉ đã công bố của cán bộ, công chức, viên chức năm 2026 và năm 2027, gồm ngày nghỉ Tết, ngày nghỉ bù, ngày hoán đổi và ngày làm bù. Ứng dụng không coi thứ Bảy, Chủ Nhật là ngày nghỉ, nên các ngày cuối tuần trong một đợt nghỉ đã công bố cũng có trong lịch nghỉ. Chỉ role `calendar.quan-tri` thêm, sửa, xóa được lịch nghỉ. Mỗi thay đổi được ghi audit log. Hàm `holidays_between` liệt kê ngày lễ và lịch nghỉ trong một khoảng ngày.
- Ảnh bìa mặc định cho 12 tháng, chọn theo mùa ở Việt Nam, lấy từ Wikimedia Commons với giấy phép CC0, CC BY 4.0 hoặc thuộc phạm vi công cộng. Tác giả, nguồn và giấy phép của từng ảnh được ghi trong `REUSE.toml` và `DEPENDENCIES.md`.
- Giao diện web tại địa chỉ `/apps/calendar/`, gồm khung như ứng dụng KPI và trang Lịch tháng. Lịch tháng theo ảnh mẫu, có ảnh bìa và bộ màu đổi theo mùa, ngày âm, ngày lễ, lịch nghỉ và ô ghi chú cho tháng. Bấm vào ô ngày để xem các sự kiện trong ngày rồi thêm, sửa hoặc xóa sự kiện. Nút Phóng to chỉ để lại phần lịch trên cả trang. Trên máy tính, lịch tháng luôn vừa một trang.
- Trang Danh mục để thêm, đổi tên, đổi màu và xóa danh mục sự kiện, thêm, sửa và xóa địa điểm thường dùng. Bảng màu gồm 11 màu đọc rõ trên lịch. Danh mục còn sự kiện thì chưa xóa được. Ô tìm địa điểm không cần gõ dấu.
- Trang Lịch nghỉ lễ, tết cho role `calendar.quan-tri` để thêm, sửa và xóa ngày nghỉ, ngày làm bù của từng năm. Một lần thêm có thể gồm nhiều ngày liền nhau, trừ các ngày đã có trong lịch nghỉ. Bảng các dịp nghỉ lễ, tết ghép các ngày nghỉ liền nhau trong danh mục và lịch nghỉ, kèm số ngày nghỉ liên tục để đối chiếu với thông báo của Bộ Nội vụ.
- Lệnh `npm run sample-data` tạo hai tài khoản mẫu, một người dùng và một quản trị viên, cùng lịch của họ trong tháng trước, tháng này và tháng sau. Lịch của tháng này có đủ các trường hợp của lịch tháng. Chạy lại lệnh thì lịch được tạo lại theo ngày chạy mới.
- Row-Level Security (RLS) cho mỗi người chỉ xem, sửa và xóa được danh mục, địa điểm, sự kiện và ghi chú của mình, kể cả khi gọi thẳng API. Các bảng này không ghi audit log, vì chỉ chủ sở hữu thay đổi được dữ liệu và dữ liệu đã xóa không được giữ lại.

[Chưa phát hành]: https://github.com/tynnpdhsp/SaigonOS-Calendar/compare/v1.3.0...HEAD
[1.3.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v1.3.0
[1.2.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v1.2.0
[1.1.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v1.1.0
[1.0.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v1.0.0
[0.5.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v0.5.0
[0.4.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v0.4.0
[0.3.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v0.3.0
[0.2.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v0.2.0
[0.1.0]: https://github.com/tynnpdhsp/SaigonOS-Calendar/releases/tag/v0.1.0
