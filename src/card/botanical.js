// Hoa mẫu đơn kiểu tranh khắc, vẽ bằng canvas.
// Dùng chung cho thiệp 3D và các trang giấy phía sau, nên cả bộ thiệp cùng một nét vẽ.

export function makeRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function petalPath(ctx, L, W, notch, skew) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-W * 0.55, -L * 0.12, -W * 1.02, -L * 0.62, -W * 0.62 + skew, -L * 0.9);
  ctx.bezierCurveTo(-W * 0.46 + skew, -L * 1.02, -W * 0.24 + skew, -L * 1.03, -W * 0.06 + skew, -L * (1 - notch));
  ctx.bezierCurveTo(W * 0.1 + skew, -L * 1.06, W * 0.44 + skew, -L * 1.02, W * 0.62 + skew, -L * 0.88);
  ctx.bezierCurveTo(W * 1.02, -L * 0.6, W * 0.55, -L * 0.12, 0, 0);
  ctx.closePath();
}

function petal(ctx, L, W, rnd, style, depth) {
  const skew = (rnd() - 0.5) * W * 0.3;
  const notch = 0.03 + rnd() * 0.09;
  petalPath(ctx, L, W, notch, skew);
  ctx.fillStyle = style.petal(depth, rnd());
  ctx.fill();

  // Nét khắc toả từ gốc cánh
  ctx.save();
  petalPath(ctx, L, W, notch, skew);
  ctx.clip();
  ctx.strokeStyle = style.hatch;
  ctx.lineWidth = style.line * 0.5;
  const lines = Math.max(5, Math.round(W / style.hatchGap));
  for (let i = 0; i <= lines; i++) {
    const u = (i / lines) * 2 - 1;
    const reach = 0.42 + rnd() * 0.3 + (1 - Math.abs(u)) * 0.06;
    ctx.beginPath();
    ctx.moveTo(u * W * 0.08, 0);
    ctx.quadraticCurveTo(u * W * 0.72, -L * reach * 0.45, u * W * 0.78 + skew * 0.5, -L * reach);
    ctx.stroke();
  }
  // Vài nét ngắn ở mép cánh cho cảm giác cong
  for (let i = 0; i < lines * 0.6; i++) {
    const u = rnd() * 2 - 1;
    const top = 1 - Math.abs(u) * 0.16;
    ctx.beginPath();
    ctx.moveTo(u * W * 0.66 + skew, -L * top);
    ctx.lineTo(u * W * 0.64 + skew, -L * (top - 0.08 - rnd() * 0.1));
    ctx.stroke();
  }
  ctx.restore();

  petalPath(ctx, L, W, notch, skew);
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = style.line;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export function peony(ctx, x, y, r, { seed = 1, tilt = 0, squash = 0.9, style }) {
  const rnd = makeRandom(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(1, squash);
  const layers = [
    { n: 7, L: 1, W: 0.46 },
    { n: 7, L: 0.83, W: 0.4 },
    { n: 6, L: 0.66, W: 0.35 },
    { n: 6, L: 0.5, W: 0.28 },
    { n: 5, L: 0.35, W: 0.21 },
    { n: 4, L: 0.21, W: 0.14 },
  ];
  layers.forEach((layer, depth) => {
    const start = rnd() * Math.PI * 2;
    for (let i = 0; i < layer.n; i++) {
      ctx.save();
      ctx.rotate(start + (i / layer.n) * Math.PI * 2 + (rnd() - 0.5) * 0.22);
      const k = 0.92 + rnd() * 0.16;
      petal(ctx, r * layer.L * k, r * layer.W * (0.92 + rnd() * 0.2), rnd, style, depth / (layers.length - 1));
      ctx.restore();
    }
  });
  // Nhuỵ
  ctx.fillStyle = style.stroke;
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * r * 0.1;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * d, Math.sin(a) * d, Math.max(style.line * 0.8, r * 0.011), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function leafPath(ctx, L, W, bend) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-W * 0.9, -L * 0.24, -W * 0.72 + bend, -L * 0.68, bend, -L);
  ctx.bezierCurveTo(W * 0.72 + bend, -L * 0.66, W * 0.9, -L * 0.24, 0, 0);
  ctx.closePath();
}

export function leaf(ctx, x, y, L, angle, { seed = 1, style, wide = 0.26 }) {
  const rnd = makeRandom(seed);
  const W = L * wide;
  const bend = (rnd() - 0.5) * L * 0.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  leafPath(ctx, L, W, bend);
  ctx.fillStyle = style.leaf;
  ctx.fill();
  ctx.save();
  leafPath(ctx, L, W, bend);
  ctx.clip();
  ctx.strokeStyle = style.hatch;
  ctx.lineWidth = style.line * 0.5;
  for (let i = 1; i < 11; i++) {
    const t = i / 11;
    const cx = bend * t * t;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, -L * t);
      ctx.quadraticCurveTo(cx + side * W * 0.5, -L * (t + 0.06), cx + side * W, -L * (t + 0.17));
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = style.line;
  leafPath(ctx, L, W, bend);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(0, -L * 0.5, bend * 0.9, -L * 0.93);
  ctx.stroke();
  ctx.restore();
}

export function bud(ctx, x, y, r, angle, { seed = 1, style }) {
  const rnd = makeRandom(seed);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (const [a, k, w] of [[-0.42, 0.92, 0.34], [0.42, 0.92, 0.34], [-0.16, 1.05, 0.36], [0.18, 1.02, 0.34], [0, 0.86, 0.3]]) {
    ctx.save();
    ctx.rotate(a);
    petal(ctx, r * k, r * w, rnd, style, 0.5);
    ctx.restore();
  }
  ctx.restore();
  for (const a of [-0.75, 0.75]) leaf(ctx, x, y, r * 0.72, angle + a, { seed: seed + 3, style, wide: 0.22 });
}

function stem(ctx, x0, y0, cx, cy, x1, y1, style) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = style.line * 1.7;
  ctx.lineCap = 'round';
  ctx.stroke();
}

/**
 * Cụm mẫu đơn ôm góc. Gốc toạ độ là góc giấy, cụm hoa mọc về phía +x, -y
 * (góc dưới bên trái). Lật bằng ctx.scale để dùng cho góc khác.
 */
export function cornerSpray(ctx, s, style, seed = 7) {
  const p = (x, y) => [x * s, -y * s];
  const opts = (n) => ({ seed: seed + n, style });

  stem(ctx, ...p(0.2, 0.2), ...p(0.2, 0.75), ...p(0.1, 1.18), style);
  stem(ctx, ...p(0.2, 0.2), ...p(0.6, 0.12), ...p(0.84, 0.2), style);
  stem(ctx, ...p(0.25, 0.3), ...p(0.55, 0.6), ...p(0.64, 0.86), style);

  leaf(ctx, ...p(0.16, 0.84), 0.3 * s, 0.75, opts(1));
  leaf(ctx, ...p(0.18, 0.72), 0.3 * s, -0.7, opts(2));
  leaf(ctx, ...p(0.8, 0.15), 0.32 * s, 0.55, opts(3));
  leaf(ctx, ...p(0.72, 0.15), 0.3 * s, 2.15, opts(4));
  leaf(ctx, ...p(0.45, 0.5), 0.46 * s, 0.62, opts(5));
  leaf(ctx, ...p(0.28, 0.44), 0.5 * s, 0.14, opts(6));
  leaf(ctx, ...p(0.5, 0.3), 0.5 * s, 1.32, opts(7));
  leaf(ctx, ...p(0.12, 0.4), 0.42 * s, -0.5, opts(8));
  leaf(ctx, ...p(0.42, 0.1), 0.4 * s, 1.95, opts(9));

  bud(ctx, ...p(0.1, 1.14), 0.17 * s, -0.12, opts(10));
  bud(ctx, ...p(0.63, 0.84), 0.13 * s, 0.3, opts(11));

  peony(ctx, ...p(0.8, 0.2), 0.24 * s, { ...opts(12), tilt: 0.5, squash: 0.84 });
  peony(ctx, ...p(0.27, 0.3), 0.4 * s, { ...opts(13), tilt: -0.3, squash: 0.92 });
}

/** Bảng màu cho từng nơi dùng. */
export function botanicalStyle(name, line = 3) {
  const styles = {
    // Nhũ vàng trên giấy rượu vang
    foil: {
      petal: (d) => `hsl(345 ${62 + d * 6}% ${15 + d * 9}%)`,
      leaf: 'hsl(346 60% 13%)',
      stroke: '#f0d3a6',
      hatch: 'rgba(240,211,166,.62)',
    },
    // Cùng nét vẽ trên nhưng bằng "màu chất liệu", xem foilPaper trong textures.js
    matter: {
      petal: () => 'rgb(110,200,0)',
      leaf: 'rgb(110,200,0)',
      stroke: 'rgb(255,88,255)',
      hatch: 'rgba(255,88,255,.62)',
    },
    // Mực rượu vang nhạt trên giấy hồng
    blush: {
      petal: (d) => `hsl(${356 - d * 6} ${40 + d * 4}% ${84 - d * 22}%)`,
      leaf: 'hsl(350 20% 78%)',
      stroke: 'rgba(110,26,48,.62)',
      hatch: 'rgba(110,26,48,.26)',
    },
    // Nét rượu vang chìm trên nền hồng đất
    rose: {
      petal: (d) => `hsl(${8 - d * 10} ${38 + d * 2}% ${72 - d * 14}%)`,
      leaf: 'hsl(4 26% 62%)',
      stroke: 'rgba(110,26,48,.5)',
      hatch: 'rgba(110,26,48,.2)',
    },
    // Chìm trên nền rượu vang
    wine: {
      petal: (d) => `hsl(345 ${52 + d * 4}% ${20 + d * 7}%)`,
      leaf: 'hsl(345 48% 18%)',
      stroke: 'rgba(216,160,150,.5)',
      hatch: 'rgba(216,160,150,.2)',
    },
  };
  return { ...styles[name], line, hatchGap: line * 3.4 };
}

/** Vẽ cụm hoa vào một canvas trên trang, sắc nét theo mật độ điểm ảnh. */
export function paintSpray(canvas) {
  const size = canvas.clientWidth || 360;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.translate(size * 0.02, size * 0.98);
  cornerSpray(ctx, size * 0.74, botanicalStyle(canvas.dataset.spray, Math.max(0.8, size / 420)), Number(canvas.dataset.seed || 7));
}
