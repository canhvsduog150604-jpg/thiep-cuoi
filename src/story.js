import { storiesOf } from './content.js';

// Ảnh câu chuyện chỉ bắt đầu tải sau khi tấm thiệp và ảnh cưới đã xong
let photosAllowed = false;
const showPhoto = (img) => (img.src = img.dataset.src);

export function loadStoryPhotos() {
  photosAllowed = true;
  document.querySelectorAll('#milestones img').forEach(showPhoto);
}

function photoFrame(item, li) {
  const figure = document.createElement('figure');
  const img = document.createElement('img');
  // Khung tự theo ảnh để đỡ cắt mất người: ảnh dọc và ảnh vuông vào khung dọc 4:5, ảnh ngang vào khung 3:2
  img.addEventListener('load', () => {
    li.classList.toggle('is-portrait', img.naturalWidth < img.naturalHeight * 1.1);
    paintScene(li.scene, img);
  });
  // Thiếu file ảnh thì bỏ khung ảnh, phần chữ vẫn đọc được
  img.addEventListener('error', () => {
    figure.remove();
    li.classList.add('no-photo');
  });
  img.alt = item.tieuDe ? `Ảnh: ${item.tieuDe}` : '';
  img.decoding = 'async';
  img.style.objectPosition = item.photo.viTri;
  img.dataset.src = item.photo.src;
  if (photosAllowed) showPhoto(img);
  figure.append(img);
  return figure;
}

/** Nền phía sau là chính ảnh của mốc đang đọc, thu nhỏ rồi phóng lên nên mềm như ngoài tiêu cự. */
function paintScene(canvas, img) {
  canvas.width = 240;
  canvas.height = 150;
  const k = Math.max(240 / img.naturalWidth, 150 / img.naturalHeight) * 1.3;
  const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
  canvas.getContext('2d').drawImage(img, (240 - w) / 2, (150 - h) / 2, w, h);
}

export function renderStories(list, content) {
  const scenes = document.querySelector('#scenes');
  scenes.replaceChildren();
  list.replaceChildren(
    ...storiesOf(content).map((item) => {
      const li = document.createElement('li');
      li.scene = document.createElement('canvas');
      li.scene.className = 'scene';
      scenes.append(li.scene);
      if (item.photo) li.append(photoFrame(item, li));
      else li.className = 'no-photo';
      const text = document.createElement('div');
      text.className = 'milestone';
      let order = 0;
      const add = (tag, cls, value) => {
        if (!value) return;
        const node = document.createElement(tag);
        node.className = cls;
        // Tách từng chữ để chúng lần lượt hiện ra khi thẻ trồi lên
        for (const part of value.split(/(\s+)/)) {
          if (!part.trim()) {
            node.append(part);
            continue;
          }
          const word = document.createElement('i');
          word.textContent = part;
          word.style.setProperty('--i', order++);
          node.append(word);
        }
        text.append(node);
      };
      add('p', 'moc', item.moc);
      add('h3', '', item.tieuDe);
      add('p', 'pre', item.noiDung);
      // Chuyện dài thì chữ hiện dồn hơn, cả thẻ luôn đọc được sau khoảng một giây
      text.style.setProperty('--step', `${Math.min(28, 800 / order).toFixed(1)}ms`);
      li.append(text);
      return li;
    }),
  );
}

/** Hai dây hoa ở mép: thân uốn lượn suốt chiều cao, lá và nụ nở dần khi tiến độ đi qua chúng. */
function growVine(svg) {
  const w = svg.clientWidth;
  const h = svg.clientHeight;
  if (!h) return;
  const waves = Math.max(3, Math.round(h / 190));
  const sway = (t) => w * (0.42 + 0.2 * Math.sin(t * waves * Math.PI + 0.6));
  const points = Array.from({ length: waves * 10 + 1 }, (_, i) => i / (waves * 10));
  const stem = points.map((t, i) => `${i ? 'L' : 'M'}${sway(t).toFixed(1)} ${(h * (1 - t)).toFixed(1)}`).join('');
  const size = w / 76;
  const count = waves * 3;
  const sprigs = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.7) / count;
    const side = i % 2 ? 1 : -1;
    const bloom = i % 6 === 4;
    const shape = bloom
      ? 'M0 0C-9-3-12-12-8-19C-5-15-2-15 0-21C2-15 5-15 8-19C12-12 9-3 0 0ZM0 0C-4-5-4-11 0-16C4-11 4-5 0 0Z'
      : 'M0 0C-8-8-7-20 0-30C7-20 8-8 0 0ZM0 0L0-22';
    const place = `translate(${sway(t).toFixed(1)} ${(h * (1 - t)).toFixed(1)}) rotate(${side * (bloom ? 34 : 56)}) scale(${(size * (bloom ? 1.15 : 1)).toFixed(2)})`;
    return `<g class="${bloom ? 'bloom' : ''}" data-at="${t.toFixed(3)}" transform="${place}"><path d="${shape}"/></g>`;
  });
  svg.innerHTML = `<path class="stem" pathLength="1" d="${stem}"/>${sprigs.join('')}`;
}

/** Mọi chuyển động của trang 3 đọc chung một vị trí cuộn: tiến độ, bóng mờ, dây hoa, thẻ hiện và tan. */
export function trackStory(page) {
  const $$ = (selector) => [...page.querySelectorAll(selector)];
  const [scroller] = $$('.story');
  const [list] = $$('#milestones');
  const [bar] = $$('.story-progress span');
  const [hint] = $$('.story-hint');
  const [shadowTop, shadowBottom] = $$('.scroll-shadow');
  const vines = $$('.vine');
  const clamp01 = (n) => Math.min(1, Math.max(0, n));
  // Đo một lần mỗi khi bố cục đổi. Lúc cuộn chỉ tính rồi ghi, để điện thoại yếu vẫn mượt
  let view = 0;
  let max = 0;
  let cards = [];
  let stems = [];
  let sprigs = [];
  let queued = false;

  const update = () => {
    queued = false;
    const top = scroller.scrollTop;
    const progress = max > 0 ? clamp01(top / max) : 0;
    bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    hint.style.opacity = clamp01(1 - top / 120);
    // Bóng đậm dần trong 120px đầu và cuối, biến mất khi không còn gì để cuộn
    shadowTop.style.opacity = clamp01(top / 120);
    shadowBottom.style.opacity = clamp01((max - top) / 120);

    // Thân dây chạy nhanh hơn một chút để lá trên cùng kịp nở trước khi hết trang
    const grown = Math.min(1, progress * 1.07);
    for (const stem of stems) stem.style.strokeDashoffset = 1 - grown;
    for (const { node, at } of sprigs) node.classList.toggle('is-out', grown >= at);

    let reading = 0;
    cards.forEach(({ li, y, h }, i) => {
      const from = y - top;
      li.classList.toggle('is-in', from < view * 0.84);
      li.style.opacity = clamp01(((from + h) / view - 0.1) / 0.26);
      if (from < view * 0.7) reading = i;
    });
    cards.forEach(({ li }, i) => li.scene.classList.toggle('is-on', i === reading));
  };
  const measure = () => {
    view = scroller.clientHeight;
    if (!view) return;
    max = scroller.scrollHeight - view;
    cards = [...list.children].map((li) => ({ li, y: li.offsetTop, h: li.offsetHeight }));
    update();
  };
  scroller.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    },
    { passive: true },
  );
  new ResizeObserver(() => {
    vines.forEach(growVine);
    stems = $$('.vine .stem');
    sprigs = $$('.vine g').map((node) => ({ node, at: Number(node.dataset.at) }));
    measure();
  }).observe(scroller);
  new ResizeObserver(measure).observe(list);
}
