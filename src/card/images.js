// Ảnh cắt lớp của phong bì, bướm và dải lụa. Mỗi lớp gồm: <tên>.webp là màu, <tên>-mask.webp là hình cắt
// (trắng = giữ lại), <tên>-noi.webp là độ nổi (một điểm cho mỗi 4 điểm ảnh gốc).
//   than: mặt trước    canh: cành trên        lung: mặt sau    lot: giấy lót trong lòng túi
//   nap: mặt ngoài nắp trong: mặt trong nắp   vo: vỏ cây bọc quanh cành
//   buom: cánh bướm    lua: dải lụa
const urls = import.meta.glob('./assets/*.webp', { eager: true, import: 'default' });

async function load(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

/** Trả về { than: { map, mask, noi }, nap: { … }, … } */
export async function loadImages() {
  const layers = {};
  await Promise.all(
    Object.entries(urls).map(async ([path, url]) => {
      const [, name, kind = 'map'] = path.match(/([^/-]+)(?:-([^/]+))?\.webp$/);
      const image = await load(url);
      (layers[name] ??= {})[kind] = image;
    }),
  );
  return layers;
}
