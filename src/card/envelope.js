import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Phong bì dựng từ nhiều lớp cắt ra từ một tấm ảnh. Số đo dưới đây là điểm ảnh trên bản gốc 1551 × 1221.
const UNIT = 0.0022;
const X = (px) => (px - 776) * UNIT;
const Y = (py) => (617 - py) * UNIT;
const FOLD = 100; // nếp gấp của nắp
const FOLD_INSIDE = 950; // cũng nếp gấp đó, trong ảnh mặt trong nắp (vẽ ở tư thế nắp đã mở)

// box: lớp này chiếm chỗ nào trên ảnh gốc; tall: độ nổi ứng với màu trắng của tệp "-noi"
const FRONT = { box: [0, 0, 1551, 1221], tall: 0.14 };
const BACK = { box: [0, 0, 1551, 1221], tall: 0.28 };
const RAIL = { box: [20, 26, 1532, 134], tall: 0.08 };
const FLAP = { box: [40, 28, 1520, 1016], tall: 0.28 };
const FLAP_INSIDE = { box: [80, 104, 1480, 984], tall: 0.16 };

// Trục của hai cột và cành dưới, rồi của cành trên
const POSTS = [
  [[98, 41], [93, 130], [89, 215], [81, 310], [80, 400], [82, 560], [77, 700], [74, 800], [80, 870], [88, 1040], [95, 1120], [97, 1190]],
  [[1453, 45], [1459, 100], [1464, 190], [1470, 280], [1476, 400], [1478, 500], [1471, 700], [1474, 850], [1476, 920], [1468, 1080], [1455, 1190]],
  [[36, 1112], [200, 1126], [420, 1132], [560, 1136], [700, 1146], [860, 1142], [1000, 1138], [1200, 1142], [1450, 1124], [1516, 1117]],
];
const TOP = [[26, 101], [200, 97], [400, 93], [560, 104], [640, 102], [750, 83], [850, 78], [1000, 93], [1050, 98], [1200, 88], [1300, 84], [1400, 94], [1528, 108]];

const clamp01 = (t) => Math.min(1, Math.max(0, t));

/** Các vạch lưới từ mốc này sang mốc kia: lines(đầu, bước, mốc, bước, mốc, …). Chỗ nào cong nhiều thì đặt bước nhỏ. */
function lines(first, ...rest) {
  const out = [first];
  for (let i = 0; i < rest.length; i += 2) {
    const from = out[out.length - 1];
    const n = Math.round((rest[i + 1] - from) / rest[i]);
    for (let k = 1; k <= n; k++) out.push(from + ((rest[i + 1] - from) * k) / n);
  }
  return out;
}

/**
 * Thu ảnh độ nổi và ảnh hình cắt về lưới thưa, mỗi ô bốn điểm ảnh gốc, rồi đọc cả hai trong một lượt:
 * mỗi lần đọc ngược từ canvas ra là một lần máy yếu phải chờ.
 */
function survey({ noi, mask }, [x0, y0, x1, y1]) {
  const w = Math.round((x1 - x0) / 4);
  const h = Math.round((y1 - y0) / 4);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h * 2;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(noi, 0, 0, w, h);
  ctx.drawImage(mask, 0, h, w, h);
  const { data } = ctx.getImageData(0, 0, w, h * 2);
  return {
    /** Độ nổi (0–1) tại một điểm trên ảnh gốc, đã nội suy cho mượt. */
    height(px, py) {
      const u = Math.min(w - 1.001, Math.max(0, ((px - x0) / (x1 - x0)) * w - 0.5));
      const v = Math.min(h - 1.001, Math.max(0, ((py - y0) / (y1 - y0)) * h - 0.5));
      const i = (Math.floor(v) * w + Math.floor(u)) * 4;
      const [a, b] = [u % 1, v % 1];
      const top = data[i] * (1 - a) + data[i + 4] * a;
      const low = data[i + w * 4] * (1 - a) + data[i + w * 4 + 4] * a;
      return (top * (1 - b) + low * b) / 255;
    },
    /** Ô này có chạm tới hình cắt không. */
    used(left, top, right, bottom) {
      const last = { col: Math.min(w - 1, Math.floor((right - x0) / 4) + 1), row: Math.min(h - 1, Math.floor((bottom - y0) / 4) + 1) };
      for (let row = Math.max(0, Math.floor((top - y0) / 4) - 1); row <= last.row; row++) {
        for (let col = Math.max(0, Math.floor((left - x0) / 4) - 1); col <= last.col; col++) {
          if (data[((h + row) * w + col) * 4] > 8) return true;
        }
      }
      return false;
    },
  };
}

/** Lưới phẳng được đẩy nổi theo ảnh độ nổi: hoa thành vòm, cành và lá gồ lên. Ô nào nằm ngoài hình cắt thì bỏ. */
function relief(layer, { box, tall }, xs, ys) {
  const [x0, y0, x1, y1] = box;
  const { height, used } = survey(layer, box);
  const [position, normal, uv, index] = [[], [], [], []];
  const n = xs.length;
  const z = ys.flatMap((py) => xs.map((px) => height(px, py) * tall));
  for (let r = 0; r < ys.length; r++) {
    const up = Math.max(r - 1, 0);
    const down = Math.min(r + 1, ys.length - 1);
    for (let c = 0; c < n; c++) {
      const left = Math.max(c - 1, 0);
      const right = Math.min(c + 1, n - 1);
      position.push(X(xs[c]), Y(ys[r]), z[r * n + c]);
      // Ảnh đã có sẵn sáng tối, nên mặt cong chỉ bắt sáng một nửa độ dốc thật
      const nx = (z[r * n + left] - z[r * n + right]) / (2 * UNIT * (xs[right] - xs[left]));
      const ny = (z[down * n + c] - z[up * n + c]) / (2 * UNIT * (ys[down] - ys[up]));
      const l = Math.hypot(nx, ny, 1);
      normal.push(nx / l, ny / l, 1 / l);
      uv.push((xs[c] - x0) / (x1 - x0), (y1 - ys[r]) / (y1 - y0));
      if (r === down || c === right || !used(xs[c], ys[r], xs[right], ys[down])) continue;
      const a = r * n + c;
      index.push(a, a + n, a + 1, a + n, a + n + 1, a + 1);
    }
  }
  const g = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(position, 3))
    .setAttribute('normal', new Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new Float32BufferAttribute(uv, 2))
    .setIndex(index);
  g.userData.height = height;
  return g;
}

/**
 * Mặt trái của phần rìa một nửa vỏ: lá thò ra ngoài khung thì nhìn từ phía sau vẫn là chiếc lá nguyên vẹn.
 * Chỉ lấy phần rìa, vì tô cả tờ giấy nằm khuất phía sau thì phí sức máy. Lật ngược lưới chứ không đặt BackSide,
 * để dùng chung vật liệu với mặt phải, khỏi bắt máy biên dịch thêm một loại nữa lúc mở trang.
 */
function rim({ geometry, material }) {
  const { position, normal, uv } = geometry.attributes;
  const all = geometry.index.array;
  const index = [];
  for (let i = 0; i < all.length; i += 3) {
    const y = position.getY(all[i]);
    if (Math.abs(position.getX(all[i])) > X(1440) || y > Y(100) || y < Y(1100)) index.push(all[i], all[i + 2], all[i + 1]);
  }
  const edge = new BufferGeometry()
    .setAttribute('position', position)
    .setAttribute('normal', new Float32BufferAttribute(normal.array.map((n) => -n), 3))
    .setAttribute('uv', uv)
    .setIndex(index);
  const mesh = new Mesh(edge, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Cành tròn chạy theo đường path, vỏ cây quấn quanh thân, hai đầu bịt kín. z: trục cành cách mặt phẳng giữa bao nhiêu.
 * Ảnh vỏ cây gồm bốn dải nối đuôi nhau, mỗi dải lấy từ một cạnh khung. strip: 0 trái, 1 phải, 2 dưới, 3 trên.
 */
function twig(path, strip, z, radius = 0.0245, depth = 1.38) {
  const curve = new CatmullRomCurve3(path.map(([x, y]) => new Vector3(X(x), Y(y), 0)));
  const g = new TubeGeometry(curve, 64, radius, 12);
  const { position, uv } = g.attributes;
  // Cột lấy vỏ theo chiều dọc ảnh gốc, cành ngang theo chiều ngang, nên mắt gỗ nằm đúng chỗ cũ
  for (let i = 0; i < uv.count; i++) {
    const along = strip < 2 ? (Y(30) - position.getY(i)) / (Y(30) - Y(1200)) : (position.getX(i) - X(20)) / (X(1536) - X(20));
    uv.setX(i, (strip + along) / 4);
  }
  const ring = 13;
  const last = position.count - ring;
  for (const [end, next, at] of [[0, ring, 0], [last, last - ring, 1]]) {
    const tip = curve.getPointAt(at);
    const shift = tip.clone().sub(curve.getPointAt(at ? 63 / 64 : 1 / 64)).multiplyScalar(0.94);
    for (let i = 0; i < ring; i++) {
      uv.setX(end + i, uv.getX(next + i) + (at ? -0.003 : 0.003)); // kẻo đầu cành có vân xoè như nan quạt
      position.setXYZ(end + i, tip.x, tip.y, 0);
      position.setXYZ(next + i, position.getX(next + i) + shift.x, position.getY(next + i) + shift.y, position.getZ(next + i));
    }
  }
  // Dày hơn rộng một chút, để cành mặt trước và cành mặt sau ôm khít vào nhau
  return g.scale(1, 1, depth).translate(0, 0, z);
}

/** Nẹp mỏng bằng vỏ cây lót dưới chỗ giấy giáp cành, để nhìn xéo không lọt khe. top: nẹp bắt đầu từ đâu trở xuống. */
const seams = (top, z) =>
  [
    [[118, top], [104, 400], [98, 800], [118, 1120]],
    [[1435, top], [1452, 400], [1449, 800], [1439, 1118]],
    [[98, 1094], [420, 1108], [760, 1119], [1200, 1116], [1454, 1100]],
  ].map((path, strip) => twig(path, strip, z, 0.05, 0.03));

/** Tờ giấy phẳng có mép trên luồn dưới cành trên và uốn theo cành. bottom: từ mép trên suy ra mép dưới. */
function tucked(l, r, z, bottom) {
  const n = 60;
  const g = new PlaneGeometry(X(r) - X(l), 1, n, 1).translate((X(l) + X(r)) / 2, 0, z);
  for (let i = 0; i <= n; i++) {
    const px = l + ((r - l) * i) / n;
    const k = TOP.findIndex(([x]) => x > px);
    const [[x0, y0], [x1, y1]] = [TOP[k - 1], TOP[k]];
    const top = y0 + ((y1 - y0) * (px - x0)) / (x1 - x0);
    g.attributes.position.setY(i, Y(top));
    g.attributes.position.setY(i + n + 1, Y(bottom(top)));
  }
  return g;
}

/** Cả tấm lấy màu ở đúng một điểm trên ảnh, là chỗ giấy trơn. */
function plain(geometry, u, v) {
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  return geometry;
}

/** Bóng mềm ngay trên miệng túi, nơi tấm thiệp và giấy lót chui xuống sau mặt trước. */
export function mouthShadow() {
  const [cols, rows] = [64, 5];
  const g = new PlaneGeometry(1, 1, cols, rows);
  const color = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const t = (i % (cols + 1)) / cols;
    const up = 1 - Math.floor(i / (cols + 1)) / rows;
    const u = 1 - Math.abs(2 * t - 1);
    const lip = 172 + 470 * (u - 0.11 * u ** 6);
    g.attributes.position.setXYZ(i, X(104 + 1344 * t), Y(lip + 6 - up * 52), 0.0345);
    color.push(0.1, 0.05, 0.03, 0.4 * (1 - up) ** 2);
  }
  g.setAttribute('color', new Float32BufferAttribute(color, 4));
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
}

/** cutout(layer): vật liệu cho một lớp ảnh, chỉ hiện ở mặt phải của ảnh. */
export function createEnvelope(images, cutout) {
  const group = new Group();
  const hinge = new Group();
  hinge.position.y = Y(FOLD);
  group.add(hinge);
  const add = (parent, geometry, material) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const bark = cutout(images.vo);

  // Hai nửa vỏ, mỗi nửa có khung cành riêng; hai khung ôm khít nhau nên nhìn từ cạnh vẫn kín và tròn
  const front = add(group, relief(images.than, FRONT, lines(0, 5, 136, 14, 1416, 5, 1551), lines(0, 10, 60, 14, 1084, 5, 1221)), cutout(images.than));
  const back = add(
    group,
    relief(images.lung, BACK, lines(0, 5, 136, 10, 1416, 5, 1551), lines(0, 6, 144, 10, 1084, 5, 1221)).translate(0, 0, 0.006).rotateY(Math.PI),
    cutout(images.lung),
  );
  group.add(rim(front), rim(back));
  const turned = (geometry) => geometry.rotateY(Math.PI);
  const frame = [
    ...POSTS.flatMap((path, strip) => [twig(path, strip, 0.031), turned(twig(path, strip, 0.031))]),
    // Nẹp mặt trước khuất dưới miệng túi, nẹp mặt sau khuất sau giấy lót
    ...seams(196, 0.03),
    ...seams(104, 0.0375).map(turned),
    // Cành trên của mặt sau lùi thêm để chừa lối cho tấm thiệp, và chỉ cần hai đầu thò ra ngoài cột
    ...[[[24, 101], [60, 100], [104, 99]], [[1446, 99], [1490, 104], [1528, 108]]].map((path) => turned(twig(path, 3, 0.056))),
  ];
  add(group, mergeGeometries(frame), bark);

  // Lòng túi, chỉ cần vẽ khi nắp đã hé
  const pocket = new Group();
  group.add(pocket);
  add(pocket, tucked(96, 1458, -0.0345, () => 640), cutout(images.lot));
  pocket.add(mouthShadow());

  // Sống phong bì: dải giấy nối mặt sau với nếp gấp của nắp, khép kín phía trên khi nắp còn đóng
  const strip = new PlaneGeometry(X(1450) - X(104), 1).rotateX(-Math.PI / 2).translate(0, Y(FOLD + 6), 0.5);
  const spine = add(group, plain(strip, 0.35, 0.35), front.material);
  spine.position.z = -0.038;

  // Cành trên xoay được quanh nếp gấp, nên lấy nếp gấp làm gốc
  const rail = new Group();
  add(rail, relief(images.canh, RAIL, lines(20, 7, 1532), lines(26, 6, 134)).translate(0, -Y(FOLD), 0), cutout(images.canh));
  add(rail, twig(TOP, 3, 0).translate(0, -Y(FOLD), 0), bark);
  group.add(rail);

  // Nắp hai mặt: ngoài là hoa và dấu sáp, trong là giấy in chìm
  const outer = add(hinge, relief(images.nap, FLAP, lines(40, 8, 1520), lines(28, 8, 1016)).translate(0, -Y(FOLD), 0), cutout(images.nap));
  // Giấy nắp dừng ngay dưới cành trên; dải này nối tiếp nó lên tới sau thân cành, để giữa hai thứ không hở
  add(outer, plain(tucked(112, 1443, -0.004, (top) => top + 24).translate(0, -Y(FOLD), 0), 0.243, 0.911), outer.material);
  const inner = add(
    hinge,
    relief(images.trong, FLAP_INSIDE, lines(80, 9, 1480), lines(104, 9, 984)).translate(0, -Y(FOLD_INSIDE), 0.006).rotateX(Math.PI),
    cutout(images.trong),
  );

  const { height: flapHeight } = outer.geometry.userData;
  const eye = new Vector3();
  return {
    group,
    hinge,
    /** Thay ảnh mặt sau, vì trên đó có in tên. */
    setBack(texture) {
      back.material.map.dispose();
      back.material.map = back.material.emissiveMap = texture;
    },
    /** Nắp mở tới t (0–1). Nếp gấp và cành trên lùi ra sau lúc mở, để tấm thiệp trượt lên phía trước chúng. */
    open(t) {
      const behind = clamp01((t - 0.45) / 0.4);
      const free = MathUtils.smoothstep(t, 0.22, 0.46);
      inner.visible = pocket.visible = t > 0;
      hinge.rotation.x = -t * Math.PI * 1.02;
      hinge.position.z = 0.046 - 0.106 * behind;
      spine.scale.z = Math.max(hinge.position.z - spine.position.z, 0.001);
      rail.scale.z = 1 - 0.65 * behind;
      // Nắp mới hé thì cành trên ngả theo, để những chiếc lá vắt qua cành không bị cành cắt ngang
      rail.rotation.x = hinge.rotation.x * (1 - free);
      // Sau đó cành hạ xuống dưới nếp gấp một chút, kẻo bị mặt nắp đang lật che mất nửa thân
      rail.position.set(0, Y(FOLD) - 0.05 * Math.sin(t * Math.PI) * free, 0.052 - 0.0895 * behind);
    },
    /** Hoa và dấu sáp nổi cao hơn giấy, nên phải ẩn hẳn khi nắp quay lưng lại, kẻo chúng ló ra ngoài mép nắp. */
    facing(camera) {
      outer.visible = hinge.worldToLocal(eye.copy(camera.position)).z > 0;
    },
    /** Một điểm trên mặt hoa của nắp, theo điểm ảnh gốc, cao hơn mặt hoa chừng lift. */
    onFlap: (px, py, lift) => new Vector3(X(px), Y(py) - Y(FOLD), flapHeight(px, py) * FLAP.tall + lift),
  };
}
