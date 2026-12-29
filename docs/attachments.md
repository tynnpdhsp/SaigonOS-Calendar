<!-- SPDX-License-Identifier: Apache-2.0 -->
# File đính kèm

Mỗi sự kiện có tối đa 10 file đính kèm, ví dụ giấy mời, tài liệu họp hoặc ảnh chụp. File được lưu trong kho file của SaigonOS theo trang [File](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/apps/files.md) của SaigonOS. SaigonOS quét mã độc mọi file bằng ClamAV, và chỉ người tải lên mới đọc được file.

Loại file và dung lượng theo quy định của SaigonOS. Ứng dụng nhận file PDF, ảnh JPEG, PNG, WebP, file Word `.docx`, Excel `.xlsx`, văn bản `.txt` và `.csv`. Mỗi file có dung lượng tối đa 10 MB. Giới hạn này đổi được bằng tùy chọn `--max-file-size` của lệnh `saigonos init`.

## Trên giao diện

- Nút Thêm file nằm ở cuối form sự kiện. Mỗi lần chọn được nhiều file. Giao diện tải từng file lên rồi chờ SaigonOS quét mã độc. Mỗi dòng ghi trạng thái Đang tải lên hoặc Đang quét mã độc.
- File có mã độc hoặc file thuộc loại chưa được hỗ trợ được ghi lỗi màu đỏ. Form chỉ lưu được khi mọi file đã quét xong và không còn file lỗi.
- Nút Gỡ file ở cuối mỗi dòng bỏ file khỏi sự kiện.
- Khung chi tiết của sự kiện liệt kê các file kèm dung lượng. Bấm tên file thì xem file ngay trên trình duyệt. Ảnh và file văn bản hiện trong hộp thoại. File PDF mở trong tab mới bằng trình xem PDF của trình duyệt. File Word và Excel được tải về, vì trình duyệt không tự mở được.
- Nút Tải về ở cuối mỗi dòng tải file về với tên gốc.

Các lần của một [sự kiện lặp lại](recurrence.md) dùng chung các file của chuỗi. Khi sửa riêng một lần, form có sẵn các file của chuỗi, và lần đó giữ danh sách file của riêng nó.

## Khi nào file bị xóa

File bị xóa khỏi kho file trong các trường hợp sau:

- File được gỡ khỏi sự kiện, hoặc sự kiện có file đó bị xóa.
- File vừa tải lên nhưng form được đóng mà không lưu.

File còn được một sự kiện khác hoặc một [ảnh bìa](banners.md) dùng thì được giữ lại. Ví dụ, khi file bị gỡ khỏi chuỗi lặp lại, lần đã sửa riêng vẫn mở được file đó. File bị xóa thì không xem hay tải về được nữa. Nội dung của file rời khỏi kho sau khoảng 1 giờ, như ở mục [Xóa file](https://github.com/tynnpdhsp/SaigonOS/blob/main/docs/apps/files.md#xóa-file) của SaigonOS.

Khi tab của trình duyệt bị đóng lúc form đang mở, file vừa tải lên còn lại trong kho file. File tải lên trước khi SaigonOS được nâng cấp lên phiên bản 1.7.0 cũng còn lại, vì SaigonOS chưa ghi các file đó là của ứng dụng nào.

## Dữ liệu

Bảng `attachments` ghi mã file, tên, loại, dung lượng và thứ tự của các file của từng sự kiện. Tên, loại và dung lượng được chép từ bảng `core.files` của SaigonOS khi gắn file. Bảng có Row-Level Security (RLS), nên mỗi người chỉ thấy file của sự kiện của mình. Khi sự kiện bị xóa, các dòng của sự kiện đó cũng bị xóa.

Trigger của bảng kiểm tra từng file trước khi gắn:

- File do chính người gọi tải lên.
- File đã quét mã độc xong và không có mã độc.
- Sự kiện chưa có đủ 10 file.

Một trigger khác chạy khi transaction hoàn tất. Trigger này gọi hàm `core.delete_file` của SaigonOS cho mỗi file không còn dòng nào trong bảng `attachments` và bảng `banners` dùng tới.

## Gọi qua API

Hàm `save_attachments(event_id, files)` thay toàn bộ danh sách file của một sự kiện theo thứ tự trong mảng `files`. Mảng rỗng gỡ hết file của sự kiện. Ví dụ, sau khi tải file lên qua `/core/files` và file có trạng thái `clean`:

```js
await fetch("/apps/calendar/api/rpc/save_attachments", {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json" },
  body: JSON.stringify({ event_id: 42, files: [fileId] }),
});
```

Hàm `discard_files(files)` xóa các file vừa tải lên mà không dùng nữa. Giao diện gọi hàm này khi form được đóng. Hàm bỏ qua file đang được dùng, file của người khác và file của ứng dụng khác:

```js
await fetch("/apps/calendar/api/rpc/discard_files", {
  method: "POST",
  headers: { ...headers, "Content-Type": "application/json" },
  body: JSON.stringify({ files: [fileId] }),
});
```

Danh sách file của sự kiện được đọc qua `/apps/calendar/api/attachments?event_id=eq.42&order=ordinal`. Để tải file về, giao diện xin đường dẫn bằng lời gọi `POST /core/files/{id}/download-url` như ở trang File của SaigonOS.

SaigonOS luôn gửi file kèm header `Content-Disposition: attachment`, nên trình duyệt tải file về khi mở đường dẫn. Để xem file, giao diện tải nội dung file qua đường dẫn này rồi tự hiện ảnh hoặc chữ trong hộp thoại. Chính sách `Content-Security-Policy` của trang ứng dụng không cho nhúng PDF vào trang, nên PDF được mở trong tab mới.
