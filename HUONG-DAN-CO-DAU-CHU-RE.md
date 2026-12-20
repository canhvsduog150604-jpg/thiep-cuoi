# Hướng dẫn cho cô dâu chú rể

Mọi thứ nằm trong một file Google Sheet của hai bạn: xem ai đến, đọc lời chúc, sửa chữ trên thiệp. Không cần biết code.

## Phần 1. Cài một lần (khoảng 5 phút, làm trên máy tính)

Chữ trên nút của Google có thể khác đôi chút, trong ngoặc là tên tiếng Anh để dễ tìm.

1. Vào [sheets.new](https://sheets.new) để tạo một Google Sheet mới, đặt tên ví dụ "Thiệp cưới".
2. Trên thanh menu, chọn **Tiện ích mở rộng → Apps Script** (Extensions → Apps Script). Một tab mới mở ra.
3. Xoá hết chữ có sẵn trong khung soạn thảo, dán toàn bộ nội dung file `Code.gs` mà người làm thiệp gửi. Bấm biểu tượng **Lưu**.
4. Ở thanh phía trên, chọn hàm **setup** rồi bấm **Chạy** (Run).
5. Lần đầu chạy, Google sẽ hỏi quyền:
   - Bấm **Xem lại quyền** (Review permissions), chọn tài khoản của bạn.
   - Nếu hiện "Google chưa xác minh ứng dụng này", bấm **Nâng cao** (Advanced), rồi bấm dòng cuối cùng có tên dự án. Google hiện cảnh báo này với mọi script tự cài. Script này chỉ đọc và ghi trong đúng file Sheet bạn vừa tạo.
   - Nếu có ô vuông để tích thì **tích hết**, sau đó bấm **Tiếp tục** hoặc **Cho phép** (Continue, Allow).
6. Quay lại Google Sheet, bạn sẽ thấy 3 tab mới: **Khách mời**, **Tổng hợp**, **Nội dung**.
7. Trở lại tab Apps Script, bấm **Triển khai → Triển khai mới** (Deploy → New deployment). Bấm bánh răng cạnh chữ "Chọn loại", chọn **Ứng dụng web** (Web app), rồi đặt:
   - Thực thi bằng tên (Execute as): **Tôi** (Me)
   - Người có quyền truy cập (Who has access): **Bất kỳ ai** (Anyone)
8. Bấm **Triển khai** (Deploy), sao chép **URL của ứng dụng web**. Link đúng kết thúc bằng `/exec`.
9. Dán link vào một cửa sổ ẩn danh để thử. Thấy một đoạn chữ bắt đầu bằng `{"ok":true` là được, bạn gửi link đó cho người làm thiệp. Nếu nó đòi đăng nhập thì xem lại mục "Người có quyền truy cập" ở bước 7.

Chọn "Bất kỳ ai" chỉ cho phép khách gửi câu trả lời và đọc chữ trên thiệp. Danh sách khách và lời chúc thì chỉ người được bạn chia sẻ file Sheet mới xem được.

## Phần 2. Dùng hằng ngày

### Xem khách
- Tab **Khách mời**: mỗi khách một dòng. Khách đổi ý thì dòng đó tự cập nhật.
- Tab **Tổng hợp**: tổng số người sẽ đến, chia theo bạn cô dâu và bạn chú rể. Dùng con số này để đặt bàn.
- Khách gửi xong rồi mới sửa lại tên thì sẽ có hai dòng, vì thiệp không biết đó là cùng một người. Bạn xoá dòng cũ để khỏi đếm trùng.
- Muốn hai người cùng xem: bấm **Chia sẻ** ở góc phải như mọi Google Sheet. Trên điện thoại thì dùng ứng dụng Google Trang tính.

### Sửa chữ trên thiệp
Mở tab **Nội dung**, sửa ở cột **Nội dung**. Thiệp đổi theo ở lần mở sau.

- Ngày nhập dạng `14/03/2027`, giờ nhập dạng `18:00`.
- Để trống ô nào thì thiệp ẩn phần đó. Riêng tên hai người và ngày cưới luôn phải có.
- Đổi ngày cưới thì nhớ sửa cả **Ngày âm lịch** và các câu có nhắc tới ngày tháng.
- Ô **Tìm trên Google Maps** quyết định bản đồ và nút Chỉ đường. Hãy thử gõ câu đó vào Google Maps trước, xem có ra đúng chỗ không. Để trống thì bản đồ tìm theo ô Địa chỉ.
- Muốn bớt một mốc trong câu chuyện: xoá cả tiêu đề và nội dung của mốc đó.
- `{ten}` là tên khách, `{nguoiMoi}` là tên cô dâu hoặc chú rể tuỳ khách là bạn của ai. Giữ nguyên cả dấu ngoặc.

### Những thứ phải nhờ người làm thiệp
- Đổi ảnh.
- Đổi tên hoặc ảnh hiện ra khi chia sẻ link qua Zalo, Facebook.

## Đừng làm
- Đổi tên 3 tab.
- Xoá hoặc sửa các cột đang ẩn. Đó là mã để thiệp nhận ra từng khách và từng mục.
