import { botanicalStyle, cornerSpray, makeRandom } from './botanical.js';
import { parseWeddingDate } from '../content.js';

// Toạ độ vẽ luôn theo khổ 1536 × 2150; màn hình nhỏ thì canvas thật nhỏ hơn để đỡ tốn bộ nhớ.
const W = 1536;
const H = 2150;
const SCRIPT = '"Mea Culpa"';
const DISPLAY = 'Prata';
const BODY = '"EB Garamond"';
const INK = '#f0d3a6';

// Bản đồ chất liệu gộp ba thứ vào một ảnh: R = độ nổi, G = độ nhám, B = kim loại.
const PAPER_MATTER = 'rgb(110,200,0)';
const FOIL_MATTER = 'rgb(255,88,255)';

let scale = 1;
export function setTextureScale(value) {
  scale = value;
}

function canvas(w = W, h = H, k = scale) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  // Vẽ bằng CPU: hàng nghìn nét mảnh mà dồn cho GPU thì lúc nạp vào cảnh 3D sẽ khựng cả giây
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.scale(k, k);
  return [c, ctx];
}

/** Nạp font trước khi vẽ, nếu không canvas sẽ dùng font mặc định. */
export async function loadCardFonts(content) {
  const text = Object.values(content).join(' ') + ' Lễ thành hôn &0123456789.';
  await Promise.all(
    [`400 80px ${SCRIPT}`, `400 80px ${DISPLAY}`, `400 80px ${BODY}`].map((f) => document.fonts.load(f, text)),
  );
}

/** Cỡ chữ lớn nhất, không quá size, để text vừa trong maxWidth. */
function fitSize(ctx, text, family, size, maxWidth) {
  ctx.font = `400 ${size}px ${family}`;
  return Math.min(size, Math.floor((size * maxWidth) / ctx.measureText(text).width));
}

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/** Nền giấy mỹ thuật với những sợi giấy rất nhẹ: vẽ một ô nhỏ nối được mép rồi lát kín, nhanh hơn vẽ cả tờ. */
function paper(ctx, color, seed, strength, light = '255,255,255', dark = '40,0,10') {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  const S = 480;
  const [tile, t] = canvas(S, S, 1);
  const rnd = makeRandom(seed);
  t.lineWidth = 1.4;
  for (let i = 0; i < 160; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const a = rnd() * Math.PI * 2;
    const l = 8 + rnd() * 30;
    t.strokeStyle = `rgba(${rnd() > 0.5 ? light : dark},${(strength * rnd()).toFixed(3)})`;
    for (const dx of x < 60 ? [0, S] : x > S - 60 ? [0, -S] : [0]) {
      for (const dy of y < 60 ? [0, S] : y > S - 60 ? [0, -S] : [0]) {
        const [u, v] = [x + dx, y + dy];
        t.beginPath();
        t.moveTo(u, v);
        t.quadraticCurveTo(u + Math.cos(a) * l, v + Math.sin(a) * l, u + Math.cos(a + 0.6) * l * 1.6, v + Math.sin(a + 0.6) * l * 1.6);
        t.stroke();
      }
    }
  }
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, W, H);
}

/** Khung kép, bốn góc khoét cong như thiệp in thủ công. */
function frame(ctx, inset, notch, lw) {
  const [l, t, r, b] = [inset, inset, W - inset, H - inset];
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(l + notch, t);
  ctx.lineTo(r - notch, t);
  ctx.arc(r, t, notch, Math.PI, Math.PI / 2, true);
  ctx.lineTo(r, b - notch);
  ctx.arc(r, b, notch, -Math.PI / 2, Math.PI, true);
  ctx.lineTo(l + notch, b);
  ctx.arc(l, b, notch, 0, -Math.PI / 2, true);
  ctx.lineTo(l, t + notch);
  ctx.arc(l, t, notch, Math.PI / 2, 0, true);
  ctx.closePath();
  ctx.stroke();
}

function dateLine(content) {
  const d = parseWeddingDate(content.ngay, content.gio);
  if (!d) return content.ngay;
  return [String(d.day).padStart(2, '0'), String(d.month).padStart(2, '0'), d.year].join(' . ');
}

/**
 * Giấy rượu vang có ép nhũ. Cùng một nét vẽ được vẽ hai lần: một lần bằng màu thật,
 * một lần bằng "màu chất liệu", nên lớp kim loại khớp tuyệt đối với hoa văn.
 */
function foilPaper(seed, draw) {
  const [color, c] = canvas();
  paper(c, '#571427', seed, 0.05);
  draw(c, INK, botanicalStyle('foil', 4));
  const [matter, m] = canvas();
  paper(m, PAPER_MATTER, seed, 0.22, '255,200,0', '0,200,0');
  draw(m, FOIL_MATTER, botanicalStyle('matter', 4));
  return { color, matter };
}

export function coverTextures(content) {
  return foilPaper(3, (ctx, ink, style) => {
    ctx.strokeStyle = ink;
    frame(ctx, 74, 92, 7);
    frame(ctx, 100, 92, 2.5);

    const spray = (x, y, sx, sy, s, seed) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sx, sy);
      cornerSpray(ctx, s, style, seed);
      ctx.restore();
    };
    spray(36, H - 40, 1, 1, 720, 7);
    spray(W - 36, 40, -1, -1, 560, 21);

    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const cx = W / 2;
    ctx.font = `400 66px ${DISPLAY}`;
    ctx.fillText('Lễ thành hôn', cx, 640);

    const size = Math.min(
      fitSize(ctx, content.coDau, SCRIPT, 320, W - 420),
      fitSize(ctx, content.chuRe, SCRIPT, 320, W - 420),
    );
    ctx.font = `400 ${size}px ${SCRIPT}`;
    ctx.fillText(content.coDau, cx, 910);
    ctx.fillText(content.chuRe, cx, 1255);
    ctx.font = `400 ${Math.max(110, size * 0.5)}px ${SCRIPT}`;
    ctx.fillText('&', cx, 1050);
    ctx.font = `400 62px ${DISPLAY}`;
    ctx.fillText(dateLine(content), cx, 1500);
  });
}

export function insideLeftTexture() {
  const [c, ctx] = canvas();
  paper(ctx, '#f0dcd9', 11, 0.09);
  ctx.save();
  ctx.translate(-30, H + 20);
  cornerSpray(ctx, 1260, botanicalStyle('blush', 4), 7);
  ctx.restore();
  ctx.strokeStyle = 'rgba(110,26,48,.55)';
  frame(ctx, 74, 92, 3);
  return c;
}

export function insideRightTexture(content) {
  const [c, ctx] = canvas();
  paper(ctx, '#f8ebe8', 12, 0.08);
  ctx.strokeStyle = 'rgba(110,26,48,.55)';
  frame(ctx, 74, 92, 3);

  ctx.save();
  ctx.translate(W - 40, 40);
  ctx.scale(-1, -1);
  cornerSpray(ctx, 430, botanicalStyle('blush', 3), 21);
  ctx.restore();

  // Lời chào dài tới đâu chữ co tới đó, luôn nằm gọn giữa khung
  const left = 210;
  const maxWidth = W - left * 2;
  const top = 640;
  const bottom = 1440;
  let size = 92;
  let lines;
  do {
    size -= 4;
    ctx.font = `400 ${size}px ${BODY}`;
    lines = wrapLines(ctx, content.loiChaoThiep, maxWidth);
  } while (lines.length * size * 1.42 > bottom - top && size > 36);

  ctx.fillStyle = '#4a0e1e';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const lead = size * 1.42;
  const blockTop = top + Math.max(0, (bottom - top - lines.length * lead) / 2);
  lines.forEach((line, i) => {
    // Dòng đầu là lời thưa, đặt bằng chữ Prata
    const isSalute = i === 0 && content.loiChaoThiep.includes('\n') && line.length < 28;
    ctx.font = isSalute ? `400 ${size * 1.05}px ${DISPLAY}` : `400 ${size}px ${BODY}`;
    ctx.fillText(line, left, blockTop + lead * (i + 0.8) - (isSalute ? lead * 0.35 : 0));
  });

  const names = `${content.coDau} & ${content.chuRe}`;
  ctx.fillStyle = '#6e1a30';
  ctx.textAlign = 'center';
  ctx.font = `400 ${fitSize(ctx, names, SCRIPT, 220, maxWidth + 60)}px ${SCRIPT}`;
  ctx.fillText(names, W / 2, 1730);
  return c;
}

/** Nền trang 1. Cùng dải màu với .page-card trong styles.css, vẽ trên khổ vuông rồi giãn theo màn hình. */
export function backdropTexture() {
  const [c, ctx] = canvas(256, 256, 1);
  ctx.scale(256, 256);
  ctx.translate(0.32, 0.22);
  ctx.scale(1.2, 0.9);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, '#dfb8ae');
  g.addColorStop(0.5, '#c8978c');
  g.addColorStop(1, '#b47c72');
  ctx.fillStyle = g;
  ctx.fillRect(-2, -2, 4, 4);
  return c;
}

/** Mặt sau phong bì, thấy được khi phong bì xoay: giấy kem viền cành và hoa trong ảnh, in tên hai người và ngày cưới. */
export function backTexture(content, photo) {
  const [c, ctx] = canvas(1551, 1221, scale === 1 ? 1 : photo.naturalWidth / 1551);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, 0, 0, 1551, 1221);
  // Từ đây đo theo khổ giấy bên trong khung cành, rộng 1400
  const w = 1400;
  const h = 1072;
  ctx.translate(95, 95);
  ctx.scale(1362 / w, 1362 / w);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#6e1a30';
  ctx.font = `400 50px ${DISPLAY}`;
  ctx.fillText('Lễ thành hôn', w / 2, h * 0.36);
  const names = `${content.coDau} & ${content.chuRe}`;
  ctx.font = `400 ${fitSize(ctx, names, SCRIPT, 210, w * 0.74)}px ${SCRIPT}`;
  ctx.fillText(names, w / 2, h * 0.56);
  ctx.font = `400 46px ${DISPLAY}`;
  ctx.fillText(dateLine(content), w / 2, h * 0.71);
  return c;
}
