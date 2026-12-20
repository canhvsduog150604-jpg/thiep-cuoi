// Chuyển trang: lật qua gáy như cuốn thiệp. Mỗi nhịp lăn chuột / vuốt / phím chỉ lật một trang.

const FLIP = 1350; // ms, lật một trang
const OPEN = 1900; // ms, lật tờ ruột trong thiệp 3D rồi ảnh cưới lớn ra đầy màn hình
const PAUSE = 170; // ngừng lăn lâu chừng này (ms) thì lần lăn sau là một nhịp mới

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;

export function createPager({ pages, start, route, card, reduced, onEnter, onLeft }) {
  let current = start;
  let busy = false;
  const scroller = (id) => pages[id].querySelector('.scroll');

  for (const [id, node] of Object.entries(pages)) {
    node.inert = id !== start;
    node.classList.toggle('is-current', id === start);
  }

  const canScroll = (dir) => {
    const s = scroller(current);
    if (!s) return false;
    return dir > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 2 : s.scrollTop > 2;
  };

  const deck = pages[start].parentElement;
  const [back, sheen, shadow] = ['.flip-back', '.flip-sheen', '.flip-shadow'].map((c) => deck.querySelector(c));

  /** Lật như trang bìa cứng: bản lề ở mép trái, cả cuốn lùi ra xa một chút để thấy tờ giấy. */
  async function flip(leaf, under, dir) {
    deck.classList.add('is-flipping');
    leaf.classList.add('is-leaf');
    leaf.style.zIndex = 4;
    under.style.zIndex = 2;
    const frames = (f) =>
      Array.from({ length: 41 }, (_, i) => {
        const p = i / 40;
        const away = Math.sin(Math.PI * p) ** 0.9;
        const book = `translateX(${(15 * away).toFixed(3)}%) scale(${(1 - 0.17 * away).toFixed(4)})`;
        return f(p, book, `rotateY(${(-180 * ease(p)).toFixed(3)}deg)`, ease(p));
      });
    const timing = { duration: FLIP, direction: dir > 0 ? 'normal' : 'reverse', fill: 'both' };
    const running = [
      leaf.animate(frames((p, book, turn) => ({ transform: `${book} ${turn}` })), timing),
      sheen.animate(frames((p, book, turn, e) => ({ transform: `${book} ${turn}`, opacity: Math.min(1, Math.sin(Math.PI * e) * 1.3) })), timing),
      // Mặt sau: cùng tờ giấy nhưng quay lưng lại, nên chỉ thấy khi đã lật qua nửa vòng
      back.animate(frames((p, book, turn) => ({ transform: `${book} ${turn} translateX(100%) rotateY(180deg)` })), timing),
      under.animate(frames((p, book) => ({ transform: book })), timing),
      shadow.animate(frames((p, book, turn, e) => ({ transform: book, opacity: 1 - clamp01(e * 1.5) })), timing),
    ];
    await Promise.race([
      Promise.all(running.map((a) => a.finished)),
      new Promise((done) => setTimeout(done, FLIP + 500)),
    ]);
    running.forEach((a) => a.cancel());
    deck.classList.remove('is-flipping');
    leaf.classList.remove('is-leaf');
    leaf.style.zIndex = under.style.zIndex = '';
  }

  /** Trang 1 ↔ 2: tờ ruột của thiệp 3D lật qua gáy, ảnh cưới nằm sẵn bên dưới rồi lớn ra đầy màn hình. */
  function openFromCard(photo, dir) {
    photo.style.zIndex = 4;
    const W = deck.clientWidth;
    const H = deck.clientHeight;
    const draw = (p) => {
      const { corners, edge } = card().turnLeaf(ease(clamp01(p / 0.64)));
      const grow = ease(clamp01((p - 0.42) / 0.58));
      const xs = corners.map((c) => c[0]);
      const ys = corners.map((c) => c[1]);
      const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      const s = lerp(Math.max(box.w / W, box.h / H), 1, grow);
      const x = lerp(box.x + box.w / 2, W / 2, grow) - (s * W) / 2;
      const y = lerp(box.y + box.h / 2, H / 2, grow) - (s * H) / 2;
      const full = [[0, 0], [W, 0], [W, H], [0, H]];
      const clip = corners.map(([cx, cy], i) => {
        // Hai góc trái bị tờ đang lật che tới đâu thì cắt tới đó
        const left = i === 0 || i === 3;
        const px = lerp(left ? Math.min(Math.max(cx, edge), xs[1]) : cx, full[i][0], grow);
        return `${((px - x) / s).toFixed(1)}px ${((lerp(cy, full[i][1], grow) - y) / s).toFixed(1)}px`;
      });
      photo.style.transformOrigin = '0 0';
      photo.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(4)})`;
      photo.style.clipPath = `polygon(${clip.join(',')})`;
      photo.style.setProperty('--words', clamp01((p - 0.78) / 0.22).toFixed(3));
      photo.style.filter = p < 0.64 ? `brightness(${lerp(0.62, 1, clamp01(p / 0.6)).toFixed(3)})` : '';
    };
    return new Promise((done) => {
      let began = 0;
      const finish = () => {
        clearTimeout(guard);
        draw(dir > 0 ? 1 : 0);
        for (const k of ['zIndex', 'transform', 'transformOrigin', 'clipPath', 'filter']) photo.style[k] = '';
        photo.style.removeProperty('--words');
        began = -1;
        done();
      };
      const guard = setTimeout(finish, OPEN + 1500);
      const tick = (now) => {
        if (began < 0) return;
        began ||= now;
        const t = (now - began) / OPEN;
        if (t >= 1) return finish();
        draw(dir > 0 ? t : 1 - t);
        requestAnimationFrame(tick);
      };
      draw(dir > 0 ? 0 : 1);
      requestAnimationFrame(tick);
    });
  }

  async function animate(from, to, dir) {
    if (reduced()) {
      to.style.zIndex = 4;
      const fade = to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, fill: 'both' });
      await Promise.race([fade.finished, new Promise((done) => setTimeout(done, 400))]);
      fade.cancel();
      to.style.zIndex = '';
      return;
    }
    const [leaf, under] = dir > 0 ? [from, to] : [to, from];
    if (leaf === pages.thiep && card().turnLeaf) await openFromCard(under, dir);
    else await flip(leaf, under, dir);
  }

  async function go(id, dir) {
    if (busy || !id || id === current) return;
    busy = true;
    const from = pages[current];
    const to = pages[id];
    try {
      to.classList.add('is-current');
      const s = scroller(id);
      if (s) s.scrollTop = dir > 0 ? 0 : s.scrollHeight;
      onEnter(id);
      from.inert = true;
      await animate(from, to, dir);
      current = id;
      from.classList.remove('is-current');
      to.inert = false;
      to.querySelector('h2')?.focus({ preventScroll: true });
      onLeft(id);
    } finally {
      busy = false;
      Object.assign(wheel, { hold: true, steady: 0, sum: 0 });
    }
  }

  const next = () => go(route.next(current), 1);
  const prev = () => go(route.prev(current), -1);

  /** Nút bấm và phím: trang thiệp thì mở/đóng trước, rồi mới sang trang. */
  function step(dir) {
    if (busy) return;
    if (current === 'thiep') {
      if (dir > 0 && card().isOpen()) next();
      else card().set(dir > 0 ? 1 : 0);
    } else if (dir > 0) next();
    else prev();
  }

  // ── Lăn chuột ──────────────────────────────────────────────
  // hold: vừa sang trang, chặn phần trôi quán tính còn sót lại.
  // edge: vừa cuộn chạm mép, chờ một nhịp mới rồi mới sang trang.
  // fresh: khách thật sự lăn nhịp mới (ngừng một chút, lăn mạnh hơn, hoặc lăn đều tay).
  const wheel = { quiet: true, stamp: 0, abs: 0, rate: 0, dir: 0, steady: 0, hold: false, edge: false, sum: 0 };

  /**
   * Chờ xem khách đã ngừng lăn chưa. Máy yếu có lúc khựng, sự kiện lăn tới trễ và dồn cục, nên chỉ tính
   * những lúc trang chạy mượt; nhưng quá 600 ms thì chắc chắn là đã ngừng.
   */
  let watch;
  function watchRest() {
    clearInterval(watch);
    const from = performance.now();
    let last = from;
    let calm = 0;
    watch = setInterval(() => {
      const now = performance.now();
      calm = now - last < 60 ? calm + now - last : 0;
      last = now;
      if (calm < PAUSE && now - from < 600) return;
      clearInterval(watch);
      wheel.quiet = true;
    }, 30);
  }

  function onWheel(e) {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
    const dy = e.deltaY * unit;
    if (!dy) return;
    const abs = Math.abs(dy);
    const rate = abs / Math.max(e.timeStamp - wheel.stamp, 4);
    const dir = Math.sign(dy);
    const restart = wheel.quiet || dir !== wheel.dir;
    // Vài nhịp dồn làm một thì to hơn nhưng không nhanh hơn
    const harder = abs > wheel.abs * 1.7 + 10 && rate > wheel.rate * 1.7;
    wheel.steady = !restart && abs >= 50 && abs >= wheel.abs * 0.98 ? wheel.steady + 1 : 0;
    const fresh = restart || harder || wheel.steady >= 4;
    if (restart) wheel.sum = 0;
    Object.assign(wheel, { quiet: false, stamp: e.timeStamp, abs, rate, dir });
    watchRest();

    if (busy) return e.preventDefault();
    if (wheel.hold) {
      if (!fresh) return e.preventDefault();
      wheel.hold = wheel.edge = false;
    }

    if (current === 'thiep') {
      e.preventDefault();
      if (dir > 0 && card().target === 1) {
        if (fresh) wheel.edge = false;
        if (!wheel.edge && card().isOpen()) next();
      } else if (card().add(Math.max(-160, Math.min(160, dy)) / 1500) === 1) {
        wheel.edge = true;
      }
      return;
    }

    const area = e.target.closest?.('textarea');
    if (area && area.scrollHeight > area.clientHeight + 2) return;

    if (canScroll(dir)) {
      wheel.edge = true;
      return;
    }
    if (wheel.edge) {
      if (!fresh) return;
      wheel.edge = false;
      wheel.sum = 0;
    }
    wheel.sum += abs;
    if (wheel.sum < 36) return;
    wheel.sum = 0;
    if (dir > 0) next();
    else prev();
  }

  // ── Vuốt ───────────────────────────────────────────────────
  let touch = null;
  function onTouchStart(e) {
    touch = null;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touch = {
      x: t.clientX,
      y: t.clientY,
      lastY: t.clientY,
      open: current === 'thiep' && card().isOpen(),
      atEnd: !canScroll(1),
      atStart: !canScroll(-1),
      skip: busy || Boolean(e.target.closest?.('textarea')),
    };
  }
  function onTouchMove(e) {
    if (!touch || touch.skip || busy || current !== 'thiep') return;
    e.preventDefault();
    const y = e.touches[0].clientY;
    // Vuốt ngang là lật trang, đừng để độ lệch dọc của ngón tay kéo thiệp khép lại
    if (Math.abs(e.touches[0].clientX - touch.x) > Math.abs(y - touch.y)) return;
    // Thiệp đã mở mà vuốt lên thì để dành cho việc sang trang
    if (!(touch.open && y < touch.y)) card().add((touch.lastY - y) / (window.innerHeight * 1.1));
    touch.lastY = y;
  }
  function onTouchEnd(e) {
    const t = touch;
    touch = null;
    if (!t || t.skip || busy) return;
    const end = e.changedTouches[0];
    const up = t.y - end.clientY;
    const left = t.x - end.clientX;
    // Vuốt ngang như lật trang sách: sang trái là trang sau, sang phải là trang trước
    if (Math.abs(left) > 56 && Math.abs(left) > Math.abs(up) * 1.5) return step(left > 0 ? 1 : -1);
    if (Math.abs(up) < 56 || Math.abs(up) < Math.abs(left) * 1.2) return;
    if (current === 'thiep') {
      if (t.open && up > 0) next();
    } else if (up > 0 && t.atEnd && !canScroll(1)) next();
    else if (up < 0 && t.atStart && !canScroll(-1)) prev();
  }

  // ── Bàn phím ───────────────────────────────────────────────
  function onKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (tag === 'TEXTAREA' || tag === 'INPUT') return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (!e.repeat) step(e.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    const space = e.key === ' ' && !e.shiftKey && tag !== 'BUTTON' && tag !== 'A';
    const down = e.key === 'ArrowDown' || e.key === 'PageDown' || space;
    const up = e.key === 'ArrowUp' || e.key === 'PageUp';
    if (!down && !up) return;
    e.preventDefault();
    if (busy) return;
    const dir = down ? 1 : -1;
    if (canScroll(dir)) {
      const s = scroller(current);
      const amount = e.key.startsWith('Arrow') ? 120 : s.clientHeight * 0.85;
      s.scrollBy({ top: dir * amount, behavior: reduced() ? 'auto' : 'smooth' });
    } else if (!e.repeat) step(dir);
  }

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('touchcancel', () => (touch = null), { passive: true });
  window.addEventListener('keydown', onKey);
  for (const node of Object.values(pages)) {
    node.querySelectorAll('[data-next]').forEach((b) => b.addEventListener('click', () => step(1)));
    node.querySelectorAll('[data-prev]').forEach((b) => b.addEventListener('click', () => step(-1)));
  }

  return {
    go,
    get current() {
      return current;
    },
  };
}
