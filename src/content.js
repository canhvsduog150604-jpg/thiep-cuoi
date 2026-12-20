import { config, defaultContent, SO_CHUYEN } from './config.js';

const CACHE_KEY = 'thiep-cuoi:noi-dung:v1';
const WAIT_MS = 2500;

// Ba mục không thể thiếu. Mục khác để trống trong Sheet nghĩa là "đừng hiện", không được thay bằng chữ mẫu.
const REQUIRED = ['coDau', 'chuRe', 'ngay'];

/** Ghép nội dung từ Sheet lên bản nền. Mục nào Sheet không có thì giữ bản nền. */
export function mergeContent(base, incoming) {
  const out = { ...base };
  if (!incoming || typeof incoming !== 'object') return out;
  for (const key of Object.keys(defaultContent)) {
    if (!(key in incoming)) continue;
    const value = String(incoming[key] ?? '').replace(/\r\n?/g, '\n').trim();
    if (value || !REQUIRED.includes(key)) out[key] = value;
  }
  return out;
}

/** "14/03/2027" + "18:00" → Date theo giờ Việt Nam, hoặc null nếu không đọc được. */
export function parseWeddingDate(ngay, gio) {
  const d = /^(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})$/.exec(ngay.trim());
  if (!d) return null;
  const [day, month, year] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;

  const t = /^(\d{1,2})\s*(?::|h|g)\s*(\d{2})?/i.exec(gio.trim());
  const hour = t ? Number(t[1]) : 0;
  const minute = t ? Number(t[2] ?? 0) : 0;
  return {
    day,
    month,
    year,
    weekday: new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' })
      .format(check)
      .replace('Nhật', 'nhật'),
    start: new Date(Date.UTC(year, month - 1, day, hour - 7, minute)),
  };
}

/** Số ngày còn lại tính theo lịch Việt Nam: 0 là đúng ngày cưới, âm là đã qua. */
export function daysUntil(date, now = new Date()) {
  const vnNow = new Date(now.getTime() + 7 * 3600e3);
  const today = Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate());
  return Math.round((Date.UTC(date.year, date.month - 1, date.day) - today) / 864e5);
}

export function storiesOf(content) {
  const list = [];
  for (let i = 1; i <= SO_CHUYEN; i++) {
    const item = {
      moc: content[`chuyen${i}Moc`],
      tieuDe: content[`chuyen${i}TieuDe`],
      noiDung: content[`chuyen${i}NoiDung`],
      photo: config.photos.cauChuyen[i - 1],
    };
    if (item.tieuDe || item.noiDung) list.push(item);
  }
  return list;
}

export function fillTokens(text, { ten, ben }, content) {
  return text
    .replaceAll('{ten}', ten || 'bạn')
    .replaceAll('{nguoiMoi}', ben === 'chuRe' ? content.chuRe : content.coDau);
}

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY));
  } catch {
    return null;
  }
}

async function fetchContent() {
  const res = await fetch(config.sheetUrl, { redirect: 'follow' });
  const data = await res.json();
  if (!data?.ok || !data.noiDung) throw new Error('Sheet trả về dữ liệu không đúng');
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data.noiDung));
  } catch {
    /* chế độ ẩn danh: không lưu được cũng không sao */
  }
  return data.noiDung;
}

/**
 * Trả về nội dung để hiện ngay sau tối đa WAIT_MS.
 * Nếu Sheet phản hồi trễ hơn thế, onLate được gọi để cập nhật lại, vì ngày giờ
 * hay địa chỉ cũ còn tệ hơn việc chữ đổi sau một nhịp.
 */
export async function loadContent(onLate) {
  const base = mergeContent(defaultContent, readCache());
  if (!config.sheetUrl) return defaultContent;

  let timedOut = false;
  const request = fetchContent()
    .then((raw) => {
      const fresh = mergeContent(defaultContent, raw);
      if (timedOut) onLate(fresh);
      return fresh;
    })
    .catch((error) => {
      console.warn('Không đọc được nội dung từ Google Sheet, dùng bản dự phòng.', error);
      return base;
    });
  const timer = new Promise((resolve) =>
    setTimeout(() => {
      timedOut = true;
      resolve(base);
    }, WAIT_MS),
  );
  return Promise.race([request, timer]);
}
