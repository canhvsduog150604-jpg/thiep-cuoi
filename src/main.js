import './fonts.css';
import './styles.css';

import { config } from './config.js';
import { daysUntil, fillTokens, loadContent, parseWeddingDate } from './content.js';
import { paintSpray } from './card/botanical.js';
import { createPager } from './pager.js';
import { createRsvp } from './rsvp.js';
import { loadStoryPhotos, renderStories, trackStory } from './story.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => reducedQuery.matches;
const isTouch = matchMedia('(pointer: coarse)').matches;
const pages = Object.fromEntries([...$$('.page')].map((p) => [p.id.slice(2), p]));

let content;
let card;
let rsvp;

// ── Đổ nội dung vào trang ──────────────────────────────────────
// Luôn dùng textContent: chữ từ Sheet không bao giờ chạy như mã.
function renderGuest(guest) {
  $$('[data-guest]').forEach((n) => (n.textContent = fillTokens(n.dataset.guest, guest, content)));
  $$('[data-guest-key]').forEach((n) => (n.textContent = fillTokens(content[n.dataset.guestKey], guest, content)));
}

function dateTexts() {
  const { ngay, gio } = content;
  const d = parseWeddingDate(ngay, gio);
  // Ngày gõ lạ kiểu "Chủ nhật 14/3": hiện nguyên văn, không đoán
  const join = (...parts) => parts.filter(Boolean).join(', ');
  if (!d) return { raw: ngay, time: gio, dots: ngay, long: join(gio, ngay) };
  const pad = (n) => String(n).padStart(2, '0');
  const left = daysUntil(d);
  return {
    weekday: d.weekday,
    day: d.day,
    month: `Tháng ${d.month}`,
    time: gio ? `${gio}, năm ${d.year}` : `Năm ${d.year}`,
    dots: `${pad(d.day)}.${pad(d.month)}.${d.year}`,
    long: join(gio, `${d.weekday} ngày ${d.day} tháng ${d.month} năm ${d.year}`),
    countdown: left > 0 ? `Còn ${left} ngày nữa` : left === 0 ? 'Chính là hôm nay!' : '',
  };
}

/** Bản đồ nhúng chỉ tải khi khách tới trang 6, trước đó địa chỉ nằm chờ trong data-src. */
function renderMap(place) {
  const link = $('[data-map-link]');
  const directions = $('[data-directions]');
  const map = $('#map');
  link.hidden = directions.hidden = !place;
  link.href = `https://www.google.com/maps/search/?api=1&query=${place}`;
  directions.href = `https://www.google.com/maps/dir/?api=1&destination=${place}`;
  map.dataset.src = place && `https://www.google.com/maps?q=${place}&hl=vi&z=16&output=embed`;
  if (map.src) showMap();
}
function showMap() {
  const map = $('#map');
  if (map.dataset.src && map.src !== map.dataset.src) map.src = map.dataset.src;
}

function renderContent(next) {
  content = next;
  document.title = `${content.coDau} & ${content.chuRe}`;
  $$('[data-t]').forEach((n) => (n.textContent = content[n.dataset.t]));
  $('.names').style.setProperty('--len', Math.max(content.coDau.length, content.chuRe.length));
  $('#hero-photo').alt = `Ảnh cưới của ${content.coDau} và ${content.chuRe}`;

  const dates = dateTexts();
  $$('[data-date]').forEach((n) => (n.textContent = dates[n.dataset.date] ?? ''));
  $('.date-parts').hidden = !dates.weekday;

  renderMap(encodeURIComponent(content.banDo || content.diaChi || content.diaDiem));

  renderStories($('#milestones'), content);
  if (rsvp) renderGuest(rsvp.guest);
}

/** Thiệp hiện xong mới tải ảnh cưới, rồi tới ảnh câu chuyện, để chúng không giành mạng của nhau. */
async function loadPhotos() {
  const { src, dienThoai, viTri } = config.photos.anhCuoi;
  const hero = $('#hero-photo');
  hero.addEventListener('error', () => (hero.hidden = true));
  hero.style.objectPosition = viTri;
  if (dienThoai) $('#hero-portrait').srcset = dienThoai;
  hero.src = src;
  await hero.decode().catch(() => {});
  loadStoryPhotos();
}

// ── Tấm thiệp ──────────────────────────────────────────────────
/** Thiệp phẳng: dùng khi máy không có WebGL hoặc khách bật giảm chuyển động. */
function flatCard() {
  pages.thiep.classList.add('is-flat');
  $('#card-hint').textContent = isTouch ? 'Vuốt lên để xem ảnh cưới' : 'Cuộn để xem ảnh cưới';
  return { target: 1, isOpen: () => true, add: () => 1, set() {}, setActive() {}, setContent() {} };
}

async function buildCard(contentReady) {
  if (reduced()) return flatCard();
  try {
    const { createCard } = await import('./card/scene.js');
    const hint = $('#card-hint');
    let shown = '';
    return await createCard($('#card-canvas'), {
      contentReady,
      onProgress(v) {
        const text =
          v > 0.97
            ? `${isTouch ? 'Vuốt' : 'Cuộn'} tiếp để xem ảnh cưới`
            : `${isTouch ? 'Vuốt lên' : 'Cuộn'} để mở thiệp`;
        if (text !== shown) hint.textContent = shown = text;
      },
    });
  } catch (error) {
    console.warn('Không dựng được thiệp 3D, dùng thiệp phẳng.', error);
    return flatCard();
  }
}

// ── Khởi động ──────────────────────────────────────────────────
async function start() {
  const contentReady = loadContent((late) => {
    renderContent(late);
    card?.setContent(late);
  }).then((initial) => {
    // Bản mới có thể tới ngay sau khi hết giờ chờ: không ghi đè nó bằng bản cũ
    if (!content) renderContent(initial);
    $('.loader-names').append(`${content.coDau} & ${content.chuRe}`);
    return content;
  });

  card = await buildCard(contentReady);
  await contentReady;
  if (card.drawn && card.drawn !== content) card.setContent(content);
  loadPhotos();

  let pager;
  rsvp = createRsvp({ onGuestChange: renderGuest, go: (id, dir) => pager.go(id, dir) });
  renderGuest(rsvp.guest);

  const links = {
    thiep: { next: () => 'anh' },
    anh: { prev: () => 'thiep', next: () => 'chuyen' },
    chuyen: { prev: () => 'anh', next: () => 'moi' },
    moi: { prev: () => 'chuyen', next: () => (rsvp.validateInvite() ? 'hoiAm' : null) },
    // Trang hồi âm chỉ sang trang khi đã gửi xong; submitReply tự gọi go()
    hoiAm: { prev: () => 'moi', next: () => void rsvp.submitReply() },
    chiTiet: { prev: () => 'hoiAm', next: () => 'henGap' },
    tamBiet: { prev: () => 'hoiAm' },
    henGap: { prev: () => 'chiTiet' },
  };

  const painted = new Set();
  pager = createPager({
    pages,
    start: 'thiep',
    route: { next: (id) => links[id].next?.(), prev: (id) => links[id].prev?.() },
    card: () => card,
    reduced,
    onEnter(id) {
      if (id === 'thiep') card.setActive(true);
      if (id === 'chiTiet') showMap();
      if (id === 'tamBiet' || id === 'henGap') rsvp.refreshWishes();
      if (painted.has(id)) return;
      painted.add(id);
      pages[id].querySelectorAll('canvas[data-spray]').forEach(paintSpray);
    },
    onLeft(id) {
      if (id !== 'thiep') card.setActive(false);
    },
  });

  if (isTouch) {
    pages.anh.querySelector('.turn').textContent = 'Vuốt lên để xem chuyện của chúng mình';
    pages.chuyen.querySelector('.turn').textContent = 'Vuốt tiếp để mở lời mời';
    pages.chuyen.querySelector('.story-hint').textContent = 'Vuốt lên để đọc chuyện chúng mình';
    pages.chiTiet.querySelector('.turn').textContent = 'Vuốt tiếp để gửi lời chúc';
  }

  trackStory(pages.chuyen);
  // Mặt sau tờ giấy chỉ hiện khi lật, nên vẽ sẵn với cỡ tạm đo được
  const back = $('.flip-back');
  back.style.display = 'block';
  paintSpray(back.firstElementChild);
  back.style.display = '';
  card.setActive(true);
  $('#demo-note').hidden = Boolean(config.sheetUrl);
  document.body.classList.add('is-ready');
  setTimeout(() => $('#loader').remove(), 900);
}

start().catch((error) => {
  console.error(error);
  $('#loader').classList.add('has-failed');
  $('.loader-names').textContent = 'Thiệp chưa mở được. Bạn tải lại trang giúp chúng mình nhé.';
});
