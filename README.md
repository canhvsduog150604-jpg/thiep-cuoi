# Thiệp cưới online

Thiệp 8 trang: thiệp 3D mở bằng lăn chuột, ảnh cưới, câu chuyện, lời mời, hồi âm, địa điểm, lời chúc. Câu trả lời của khách về Google Sheet của cô dâu chú rể.

## Xem thử trên máy

Cần Node.js bản 20.19 trở lên.

```
npm install
npm run dev
```

Mở địa chỉ hiện ra, thường là http://localhost:5173. Góc màn hình có nhãn "Bản thử" cho tới khi nối Google Sheet.

## Trước khi gửi khách, làm theo thứ tự

### 1. Nối Google Sheet
Gửi cô dâu chú rể hai file: `HUONG-DAN-CO-DAU-CHU-RE.md` và `google-apps-script/Code.gs`. Họ làm Phần 1 rồi gửi lại bạn một link kết thúc bằng `/exec`. Mở thử link đó trong cửa sổ ẩn danh, thấy chữ bắt đầu bằng `{"ok":true` là đúng. Dán nó vào `sheetUrl` trong `src/config.js`.

### 2. Thay ảnh
Chép ảnh thật **đè lên** các file trong `public/photos/`, giữ nguyên tên:

| File | Dùng ở | Nên dùng |
|---|---|---|
| `anh-cuoi.jpg` | Trang 2, tràn màn hình | Ảnh ngang, rộng 2000px. Chữ nằm ở nửa dưới, nên chọn ảnh có mặt hai người ở nửa trên |
| `cau-chuyen-1.jpg` đến `cau-chuyen-5.jpg` | Trang 3, mỗi mốc một ảnh | Ngang hay dọc đều được, cạnh dài khoảng 1200px. Khung tự theo ảnh: ngang 3:2, dọc 4:5 |
| `chia-se.jpg` | Ảnh hiện khi gửi link qua Zalo, Facebook | Đúng 1200 × 630 |

- **Nên có thêm một ảnh cưới dọc cho điện thoại.** Điện thoại cắt ảnh ngang chỉ còn khoảng 1/3 ở giữa. Chép ảnh dọc vào `public/photos/`, ví dụ `anh-cuoi-doc.jpg`, rồi điền `dienThoai: 'photos/anh-cuoi-doc.jpg'` trong `src/config.js`.
- Nén mỗi ảnh xuống dưới 1 MB, ví dụ bằng [squoosh.app](https://squoosh.app). Ảnh gốc từ máy ảnh 8–10 MB sẽ làm khách dùng 4G chờ rất lâu.
- Ảnh bị cắt mất mặt thì chỉnh `viTri` của ảnh đó trong `src/config.js`.
- Không có ảnh cho một mốc thì xoá file đó đi, mốc sẽ chỉ hiện chữ.

### 3. Sửa nội dung dự phòng
Sửa `defaultContent` trong `src/config.js` cho giống tab Nội dung trong Sheet. Khách mạng yếu không đọc kịp Sheet sẽ thấy bản này trước, và tên hiện khi chia sẻ link cũng lấy từ đây.

### 4. Đưa lên mạng (Netlify, miễn phí)
1. Chạy `npm run build`. Kết quả nằm trong thư mục `dist`. Đọc các dòng nhắc có dấu `!` nếu có. Muốn xem bản này trên máy thì chạy `npm run preview`, mở thẳng `dist/index.html` sẽ không chạy.
2. Đăng nhập [app.netlify.com/drop](https://app.netlify.com/drop), kéo thả thư mục `dist` vào.
3. Đổi tên trang trong phần cài đặt, ví dụ `minhanh-quochuy`.
4. Điền địa chỉ vừa có vào `siteUrl` trong `src/config.js`, build lại, kéo thả `dist` lên lần nữa ở mục **Deploys** của chính trang đó.

### 5. Thử như một khách
Mở link trên điện thoại, đi hết các trang, bấm thử nút Chỉ đường, trả lời và gửi lời chúc. Kiểm tra tab Khách mời có dòng mới, rồi xoá dòng thử. Muốn thử lại từ đầu thì mở bằng cửa sổ ẩn danh, vì thiệp nhớ câu trả lời trên từng máy.

## Sau khi đã gửi khách

| Muốn đổi | Làm ở đâu | Phải đưa lên lại? |
|---|---|---|
| Chữ, ngày giờ, địa chỉ, câu chuyện | Tab Nội dung trong Sheet | Không |
| Ảnh | `public/photos/` | Có |
| Tên và ảnh khi chia sẻ link | `src/config.js`, `chia-se.jpg` | Có |

## Thiệp hoạt động thế nào

- `src/card/`: cảnh 3D ở trang 1 (Three.js). `envelope.js` là phong bì hoa, `butterflies.js` là đàn bướm, `scene.js` ghép chúng với tấm thiệp bên trong. Phong bì và bướm là ảnh cắt lớp trong `src/card/assets/`; muốn đổi sang phong bì khác thì phải cắt lại các lớp này. Tên và ngày cưới in ở mặt sau phong bì lấy từ nội dung, tự đổi theo. Máy không chạy được 3D, hoặc bật chế độ giảm chuyển động, sẽ thấy thiệp phẳng.
- `src/pager.js`: lật trang như thiệp giấy khi lăn chuột, vuốt dọc hoặc ngang, bấm phím mũi tên. Thời gian một cú lật là `FLIP` ở đầu file.
- `src/story.js`: trang 3. Tiêu đề đứng yên, thẻ kỷ niệm trồi lên so le rồi tan ở mép trên, kèm thanh tiến độ, bóng mờ và dây hoa mọc theo mức cuộn. Nền phía sau lấy từ ảnh của mốc đang đọc.
- `src/rsvp.js`: các form và việc gửi về Sheet. Mỗi máy có một mã khách, nên trả lời lại chỉ cập nhật dòng cũ. Nhập tên khác trên cùng máy thì tính là khách mới.
- `google-apps-script/Code.gs`: phần chạy trong Google Sheet. Nếu sửa file này sau khi đã triển khai, vào **Triển khai → Quản lý bản triển khai → Chỉnh sửa → Phiên bản mới** để giữ nguyên link.
