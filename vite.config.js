import { readdirSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';
import { config, defaultContent as c } from './src/config.js';

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Zalo và Facebook không chạy JavaScript, nên tiêu đề và ảnh xem trước phải có sẵn trong HTML. */
function sharePreview() {
  const title = escape(`Thiệp cưới ${c.coDau} & ${c.chuRe}`);
  const description = escape(`${c.coDau} và ${c.chuRe} trân trọng mời bạn đến chung vui ngày ${c.ngay}.`);
  return {
    name: 'thiep-cuoi:chia-se',
    transformIndexHtml(html) {
      const tags = [
        ['og:type', 'website'],
        ['og:title', title],
        ['og:description', description],
        ['og:locale', 'vi_VN'],
      ];
      if (config.siteUrl) {
        const base = config.siteUrl.replace(/\/+$/, '');
        tags.push(['og:url', base + '/'], ['og:image', `${base}/${config.photos.chiaSe}`]);
      }
      return html
        .replace('%TITLE%', title)
        .replace('%DESCRIPTION%', description)
        .replace('<!--OG-->', tags.map(([p, v]) => `<meta property="${p}" content="${v}" />`).join('\n    '));
    },
  };
}

/** Nhắc lúc build, để không lỡ gửi khách bản chưa nối Sheet hoặc ảnh quá nặng. */
function reminders() {
  return {
    name: 'thiep-cuoi:nhac-nho',
    apply: 'build',
    closeBundle() {
      const notes = [];
      if (!config.sheetUrl) notes.push('Chưa có sheetUrl: thiệp chạy chế độ thử, câu trả lời của khách KHÔNG được gửi đi.');
      if (!config.siteUrl) notes.push('Chưa có siteUrl: chia sẻ link qua Zalo, Facebook sẽ không hiện ảnh.');
      if (config.sheetUrl && c.diaDiem.includes('(mẫu)')) {
        notes.push('defaultContent trong src/config.js vẫn là nội dung mẫu: khách mạng yếu sẽ thấy sai ngày và địa chỉ.');
      }
      for (const file of readdirSync('public/photos')) {
        const mb = statSync(`public/photos/${file}`).size / 1e6;
        if (mb > 1) notes.push(`Ảnh ${file} nặng ${mb.toFixed(1)} MB, nên nén xuống dưới 1 MB để khách mở nhanh.`);
      }
      if (notes.length) console.log('\n' + notes.map((n) => `  ! ${n}`).join('\n') + '\n');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [sharePreview(), reminders()],
  // Chạy được trên iPhone từ iOS 15 và Android từ 2021, vì khách mời dùng đủ loại máy
  build: { target: ['es2020', 'safari15', 'chrome87', 'firefox90'], chunkSizeWarningLimit: 900 },
});
