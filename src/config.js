// ─────────────────────────────────────────────────────────────
//  FILE DUY NHẤT BẠN CẦN SỬA
//  Xem README.md để biết từng bước.
// ─────────────────────────────────────────────────────────────

export const config = {
  // Link nhận được khi triển khai Code.gs (dạng https://script.google.com/macros/s/..../exec).
  // Để trống: thiệp chạy ở chế độ thử, câu trả lời của khách KHÔNG được gửi đi đâu cả.
  sheetUrl: '',

  // Địa chỉ web sau khi đưa lên mạng, ví dụ 'https://minhanh-quochuy.netlify.app'.
  // Cần có thì Zalo, Facebook mới hiện ảnh xem trước khi chia sẻ link.
  siteUrl: '',

  // Cách thay ảnh nhanh nhất: chép đè ảnh của bạn vào thư mục public/photos/, giữ nguyên tên file.
  // viTri: phần ảnh được giữ lại khi bị cắt. Ví dụ '50% 20%' để giữ khuôn mặt ở phía trên.
  photos: {
    anhCuoi: {
      src: 'photos/anh-cuoi.jpg',
      // Không bắt buộc: ảnh dọc riêng cho điện thoại, ví dụ 'photos/anh-cuoi-doc.jpg'.
      // Để trống thì điện thoại dùng chung ảnh ngang, chỉ còn thấy khoảng 1/3 ở giữa.
      dienThoai: '',
      viTri: '50% 40%',
    },
    cauChuyen: [
      { src: 'photos/cau-chuyen-1.jpg', viTri: '50% 50%' },
      { src: 'photos/cau-chuyen-2.jpg', viTri: '50% 50%' },
      { src: 'photos/cau-chuyen-3.jpg', viTri: '50% 50%' },
      { src: 'photos/cau-chuyen-4.jpg', viTri: '50% 50%' },
      { src: 'photos/cau-chuyen-5.jpg', viTri: '50% 50%' },
    ],
    chiaSe: 'photos/chia-se.jpg',
  },
};

// Nội dung dự phòng: dùng khi chưa nối Google Sheet hoặc khi Sheet không phản hồi.
// Đã nối Sheet thì cô dâu chú rể sửa trong tab "Nội dung", thiệp sẽ ưu tiên bản đó.
// Nên sửa ở đây cho khớp trước khi build, để khách mạng yếu vẫn thấy đúng thông tin.
//
// Có thể dùng trong câu chữ:
//   {ten}       tên khách vừa nhập
//   {nguoiMoi}  tên cô dâu nếu là bạn cô dâu, tên chú rể nếu là bạn chú rể
export const defaultContent = {
  coDau: 'Minh Anh',
  chuRe: 'Quốc Huy',
  ngay: '14/03/2027',
  gio: '18:00',
  amLich: 'Mùng 7 tháng 2 năm Đinh Mùi',
  diaDiem: 'Nhà hàng Hoa Viên (mẫu)',
  diaChi: 'Số 1 đường Ví Dụ, Hoàn Kiếm, Hà Nội',
  banDo: 'Hồ Hoàn Kiếm, Hà Nội',

  loiChaoThiep:
    'Thân gửi bạn,\nCảm ơn bạn đã mở tấm thiệp này. Chúng mình sắp cưới, và rất mong có bạn trong ngày hôm ấy.',

  loiChaoAnh: 'Chào bạn, chúng mình sắp về chung một nhà.',
  loiBietOn:
    'Cảm ơn bạn đã ở bên, đã hỏi han và vui cùng chúng mình suốt những năm qua. Có được ngày hôm nay, chúng mình biết ơn bạn rất nhiều.',

  chuyen1Moc: 'Mùa thu 2019',
  chuyen1TieuDe: 'Cuốn sách mượn nhầm',
  chuyen1NoiDung:
    'Huy cầm nhầm cuốn sách Minh Anh đang đọc dở ở thư viện. Ba ngày sau sách được trả lại, kẹp thêm một tờ giấy xin lỗi và một số điện thoại.',
  chuyen2Moc: 'Tháng 2 năm 2020',
  chuyen2TieuDe: 'Buổi hẹn đầu tiên',
  chuyen2NoiDung:
    'Hai đứa đi bộ quanh hồ tới lúc hàng quán đóng cửa. Trời lạnh, chung nhau một cốc ca cao, và chẳng ai chịu nói câu về trước.',
  chuyen3Moc: 'Năm 2022',
  chuyen3TieuDe: 'Mười bốn tháng xa nhau',
  chuyen3NoiDung:
    'Huy vào Sài Gòn làm việc, Minh Anh ở lại Hà Nội. Mỗi tối một cuộc gọi, mỗi tháng một chuyến bay, và một cuốn lịch gạch dần từng ngày.',
  chuyen4Moc: 'Tháng 10 năm 2025',
  chuyen4TieuDe: 'Chiếc nhẫn trên đồi chè',
  chuyen4NoiDung:
    'Ở Mộc Châu, Huy run tới mức đánh rơi nhẫn xuống luống chè. Minh Anh là người tìm thấy, và gật đầu trước cả khi được hỏi.',
  chuyen5Moc: 'Tháng 3 năm 2027',
  chuyen5TieuDe: 'Về chung một nhà',
  chuyen5NoiDung:
    'Chuyện của chúng mình sang chương mới từ ngày cưới. Chúng mình muốn bạn có mặt trong trang đầu tiên.',

  loiMoi: 'đến dự tiệc cưới và chung vui cùng hai gia đình chúng mình',

  camOnDen: 'Bạn đã nhận lời rồi nhé. {nguoiMoi} và cả nhà mong gặp bạn lắm.',
  camOnVang:
    'Cảm ơn bạn đã báo cho chúng mình biết. Thiếu bạn thì tiếc thật, nhưng được đọc vài dòng của bạn là chúng mình vui rồi.',
  loiHen:
    'Cảm ơn bạn đã dành ngày hôm ấy cho chúng mình. Trong lúc chờ gặp nhau, bạn để lại vài lời chúc nhé.',
};

export const SO_CHUYEN = 5;
