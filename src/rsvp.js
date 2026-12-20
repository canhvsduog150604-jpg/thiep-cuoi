import { config } from './config.js';

const KEY = 'thiep-cuoi:khach:v1';
const MAX_GUESTS = 10;
const SEND_ERROR = 'Chưa gửi được, có thể do mạng. Những gì bạn nhập vẫn còn đây, bạn bấm gửi lại nhé.';

const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

function loadGuest() {
  const blank = { id: newId(), ten: '', ben: '', thamDu: '', soNguoi: 1, loiChuc: '', daGui: null, loiChucDaGui: '' };
  try {
    return { ...blank, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return blank;
  }
}

/** Gửi lên Google Sheet. Gửi lại vẫn an toàn: mỗi khách một mã, Sheet cập nhật đúng dòng cũ. */
async function send(guest, withWish) {
  if (!config.sheetUrl) {
    await new Promise((done) => setTimeout(done, 450));
    return;
  }
  const payload = {
    id: guest.id,
    ten: guest.ten,
    ben: guest.ben,
    thamDu: guest.thamDu,
    soNguoi: guest.thamDu === 'co' ? guest.soNguoi : 0,
  };
  if (withWish) payload.loiChuc = guest.loiChuc;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 20000);
  try {
    // text/plain để trình duyệt không gửi yêu cầu OPTIONS, thứ mà Apps Script không trả lời
    const res = await fetch(config.sheetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: abort.signal,
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.loi || 'Sheet từ chối');
  } finally {
    clearTimeout(timer);
  }
}

export function createRsvp({ onGuestChange, go }) {
  const $ = (selector, root = document) => root.querySelector(selector);
  const guest = loadGuest();
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(guest));
    } catch {
      /* không lưu được thì chỉ mất khi tải lại trang */
    }
  };

  const setError = (node, message, field) => {
    node.textContent = message;
    if (message) field?.setAttribute('aria-invalid', 'true');
    else field?.removeAttribute('aria-invalid');
  };

  async function withButton(button, task) {
    const label = $('.button-label', button);
    const before = label.textContent;
    button.disabled = true;
    label.textContent = 'Đang gửi…';
    try {
      await task();
    } finally {
      button.disabled = false;
      label.textContent = before;
    }
  }

  // ── Trang 4: tên và là bạn của ai ──────────────────────────
  const formMoi = $('#form-moi');
  const inputTen = $('#ten');
  const errTen = $('#err-ten');
  const errBen = $('#err-ben');
  // Đo bề rộng thật của tên rồi thu chữ vừa dòng, để tên dài vẫn hiện đủ trên màn hình nhỏ
  const ruler = document.createElement('canvas').getContext('2d');
  const fitName = () => {
    inputTen.style.setProperty('--shrink', 1);
    const { fontSize, fontFamily } = getComputedStyle(inputTen);
    ruler.font = `${fontSize} ${fontFamily}`;
    const fits = (inputTen.clientWidth * 0.9) / ruler.measureText(inputTen.value).width;
    inputTen.style.setProperty('--shrink', Math.max(0.4, Math.min(1, fits)).toFixed(3));
  };
  document.fonts.addEventListener?.('loadingdone', fitName);
  window.addEventListener('resize', fitName);
  inputTen.value = guest.ten;
  fitName();
  if (guest.ben) formMoi.elements.ben.value = guest.ben;

  inputTen.addEventListener('input', () => {
    guest.ten = inputTen.value.replace(/\s+/g, ' ').trim();
    if (guest.ten) setError(errTen, '', inputTen);
    fitName();
    save();
    onGuestChange(guest);
  });
  formMoi.addEventListener('change', (e) => {
    if (e.target.name !== 'ben') return;
    guest.ben = e.target.value;
    setError(errBen, '');
    save();
    onGuestChange(guest);
  });
  function validateInvite() {
    setError(errTen, guest.ten ? '' : 'Bạn viết tên vào dòng này giúp chúng mình nhé.', inputTen);
    setError(errBen, guest.ben ? '' : 'Bạn tích chọn một bên nhé.');
    if (!guest.ten) inputTen.focus();
    else if (!guest.ben) formMoi.elements.ben[0].focus();
    return Boolean(guest.ten && guest.ben);
  }
  formMoi.addEventListener('submit', (e) => {
    e.preventDefault();
    if (validateInvite()) go('hoiAm', 1);
  });

  // ── Trang 5: có đến không, mấy người ───────────────────────
  const formHoiAm = $('#form-hoiAm');
  const party = $('#party');
  const errThamDu = $('#err-thamDu');
  const errGui = $('#err-gui');
  const renderReply = () => {
    const coming = guest.thamDu === 'co';
    party.classList.toggle('is-open', coming);
    party.inert = !coming;
    $('#soNguoi').textContent = guest.soNguoi;
    $('[data-step="-1"]', party).disabled = guest.soNguoi <= 1;
    $('[data-step="1"]', party).disabled = guest.soNguoi >= MAX_GUESTS;
  };
  if (guest.thamDu) formHoiAm.elements.thamDu.value = guest.thamDu;
  renderReply();

  formHoiAm.addEventListener('change', (e) => {
    if (e.target.name !== 'thamDu') return;
    guest.thamDu = e.target.value;
    setError(errThamDu, '');
    renderReply();
    save();
  });
  party.addEventListener('click', (e) => {
    const step = Number(e.target.closest('[data-step]')?.dataset.step);
    if (!step) return;
    guest.soNguoi = Math.min(MAX_GUESTS, Math.max(1, guest.soNguoi + step));
    renderReply();
    save();
  });

  const signature = () =>
    JSON.stringify([guest.ten, guest.ben, guest.thamDu, guest.thamDu === 'co' ? guest.soNguoi : 0]);
  const replyPage = () => (guest.thamDu === 'co' ? 'chiTiet' : 'tamBiet');
  let sending = false;

  async function submitReply() {
    if (sending) return;
    if (!guest.thamDu) {
      setError(errThamDu, 'Bạn tích một câu trả lời nhé.');
      formHoiAm.elements.thamDu[0].focus();
      return;
    }
    const target = replyPage();
    const sent = signature();
    // Không có gì thay đổi thì sang trang luôn, khỏi gửi lại
    if (guest.daGui?.signature === sent) return go(target, 1);

    // Cùng một máy nhưng tên khác: người khác trong nhà trả lời, không ghi đè người trước
    if (guest.daGui && guest.daGui.ten.toLowerCase() !== guest.ten.toLowerCase()) {
      Object.assign(guest, { id: newId(), daGui: null, loiChuc: '', loiChucDaGui: '' });
      save();
    }
    sending = true;
    setError(errGui, '');
    formHoiAm.inert = true;
    const button = $('.button', formHoiAm);
    try {
      await withButton(button, () => send(guest, false));
      guest.daGui = { signature: sent, ten: guest.ten };
      save();
      go(target, 1);
    } catch (error) {
      console.warn(error);
      formHoiAm.inert = false;
      setError(errGui, SEND_ERROR);
      button.focus();
    } finally {
      formHoiAm.inert = false;
      sending = false;
    }
  }
  formHoiAm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitReply();
  });

  // ── Trang 7 và 8: lời chúc ─────────────────────────────────
  const wishes = [...document.querySelectorAll('[data-wish]')].map((host) => {
    host.append($('#wish-template').content.cloneNode(true));
    const form = $('form', host);
    const area = $('textarea', host);
    const error = $('.error', host);
    const done = $('.wish-done', host);
    const thanks = $('.wish-thanks', host);

    const render = () => {
      const isDone = Boolean(guest.loiChucDaGui);
      form.hidden = isDone;
      done.hidden = !isDone;
      area.value = guest.loiChuc;
      thanks.textContent = `Chúng mình nhận được rồi. Cảm ơn ${guest.ten || 'bạn'} nhiều lắm!`;
      $('blockquote', done).textContent = guest.loiChucDaGui;
    };
    area.addEventListener('input', () => {
      guest.loiChuc = area.value;
      if (area.value.trim()) setError(error, '', area);
      save();
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = area.value.trim();
      if (!text) {
        setError(error, 'Bạn viết vài chữ rồi hãy gửi nhé.', area);
        area.focus();
        return;
      }
      guest.loiChuc = text;
      setError(error, '', area);
      area.readOnly = true;
      try {
        await withButton($('.button', form), () => send(guest, true));
        guest.loiChucDaGui = text;
        save();
        wishes.forEach((w) => w.render());
        thanks.focus({ preventScroll: true });
      } catch (reason) {
        console.warn(reason);
        setError(error, SEND_ERROR);
      } finally {
        area.readOnly = false;
      }
    });
    $('.quiet', done).addEventListener('click', () => {
      form.hidden = false;
      done.hidden = true;
      area.focus();
    });
    render();
    return { render };
  });

  return { guest, validateInvite, submitReply, refreshWishes: () => wishes.forEach((w) => w.render()) };
}
