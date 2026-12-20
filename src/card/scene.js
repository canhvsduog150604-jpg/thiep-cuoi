import {
  AmbientLight,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three';
import { createButterflies } from './butterflies.js';
import { createEnvelope, mouthShadow } from './envelope.js';
import { loadImages } from './images.js';
import {
  backdropTexture,
  backTexture,
  coverTextures,
  insideLeftTexture,
  insideRightTexture,
  loadCardFonts,
  setTextureScale,
} from './textures.js';

// Khổ thiệp: rộng, cao, dày
const W = 2;
const H = 2.8;
const T = 0.022;
// Phần hành trình tối đa đi được trong một giây: quẹt mạnh thì phong bì vẫn mở từ tốn
const MAX_SPEED = 0.32;

const { clamp, lerp } = MathUtils;
const ease = (t) => t * t * (3 - 2 * t);
const span = (v, a, b) => ease(clamp((v - a) / (b - a), 0, 1));
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * Mép cắt theo mặt nạ. Công thức mặc định của three.js để lại răng cưa trên màn hình thường, nên tính lại:
 * phần mờ dần dài đúng một điểm ảnh, nằm cân hai bên đường cắt, rồi giao cho khử răng cưa của chính WebGL.
 */
const cutoutOptions = {
  alphaTest: 0.5,
  alphaToCoverage: true,
  onBeforeCompile(shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `diffuseColor.a = clamp((diffuseColor.a - 0.5) / max(fwidth(diffuseColor.a), 0.002) + 0.5, 0.0, 1.0);
      if (diffuseColor.a == 0.0) discard;`,
    );
  },
};

/** Phòng chụp nhỏ: nền tối và vài hộp sáng, để nhũ vàng có chỗ mà phản chiếu. */
function studioEnvironment(renderer) {
  const scene = new Scene();
  scene.add(new Mesh(new SphereGeometry(10, 32, 16), new MeshBasicMaterial({ color: '#5b3a36', side: DoubleSide })));
  const box = (w, h, x, y, z, color, power) => {
    const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide });
    const m = new Mesh(new PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  box(7, 4, -5, 5, 5, '#fff1e0', 5);
  box(2, 8, 7, 1, 4, '#ffe3cf', 4);
  box(9, 1.2, 0, -5, 6, '#ffc9b8', 2);
  box(5, 5, 0, 8, -2, '#fff6ea', 3);
  // Hai tấm hắt sáng: một sau lưng người xem cho lúc thiệp hướng thẳng, một bên trái cho tư thế nghiêng ban đầu
  box(9, 6, 2, -1, 9.2, '#ffe9d6', 2.6);
  box(4, 6, -8.4, 0.3, 4.6, '#ffe6d2', 3.6);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.04);
  pmrem.dispose();
  scene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return target.texture;
}

/** Dải lụa ở góc dưới bên trái, phất nhẹ. */
function createRibbon(material) {
  const RATIO = 516 / 738;
  const g = new PlaneGeometry(1, RATIO, 22, 12).translate(0.5, RATIO / 2, 0);
  const flat = g.attributes.position.array.slice();
  const mesh = new Mesh(g, material);
  mesh.castShadow = true;
  return {
    mesh,
    wave(time) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [x, y] = [flat[i * 3], flat[i * 3 + 1]];
        const loose = x * 0.05;
        p.array[i * 3 + 1] = y + Math.sin(time * 0.9 + x * 5) * loose * 0.35;
        p.array[i * 3 + 2] = Math.sin(time * 1.1 + x * 7 + y * 3) * loose;
      }
      p.needsUpdate = true;
    },
  };
}

/**
 * Dựng phong bì và tấm thiệp bên trong. Mọi thứ không phụ thuộc nội dung (ảnh, ánh sáng, shader,
 * mặt trong bên trái) được làm trước, song song với lúc chờ contentReady.
 */
export async function createCard(canvasEl, { contentReady, onProgress }) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // Khung vẽ không trong suốt: mép lá, mép cánh bướm được làm mịn bằng alpha sẽ không bị viền sáng
  const context = canvasEl.getContext('webgl2', { alpha: false, antialias: true, stencil: false, powerPreference: 'high-performance' });
  if (!context) throw new Error('Trình duyệt không có WebGL2');
  // Ảnh tải trong lúc bên dưới dựng cảnh và vẽ các mặt giấy
  const loading = loadImages();
  loading.catch(() => {}); // lỗi, nếu có, sẽ ném ra ở chỗ await
  const renderer = new WebGLRenderer({ canvas: canvasEl, context, antialias: true });
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(dpr);

  // Một mặt thiệp chiếm bao nhiêu điểm ảnh thật trên màn hình này thì vẽ vừa đủ chừng đó
  const isWide = window.innerWidth / window.innerHeight > 1.15;
  const pagePixels = Math.min(window.innerWidth * (isWide ? 0.46 : 0.94), window.innerHeight * 0.58) * dpr;
  setTextureScale(pagePixels > 860 ? 1 : 2 / 3);

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tex = (source, isColor = true) => {
    const t = new Texture(source);
    t.needsUpdate = true;
    if (isColor) t.colorSpace = SRGBColorSpace;
    t.anisotropy = anisotropy;
    return t;
  };

  const scene = new Scene();
  scene.background = tex(backdropTexture());
  scene.environment = studioEnvironment(renderer);
  scene.environmentIntensity = 0.62;
  const camera = new PerspectiveCamera(28, 1, 0.1, 60);

  scene.add(new AmbientLight('#fff6f4', 0.8));
  const key = new DirectionalLight('#fff7f3', 2.1);
  key.position.set(-3.2, 4.4, 7);
  key.castShadow = true;
  key.shadow.radius = 7;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { near: 1, far: 18 });
  scene.add(key);

  const wall = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ color: '#3d0a18', opacity: 0.27 }));
  wall.position.z = -1.5;
  wall.receiveShadow = true;
  scene.add(wall);

  // ── Tấm thiệp ──────────────────────────────────────────────
  const swatch = document.createElement('canvas');
  swatch.width = swatch.height = 4;
  swatch.getContext('2d').fillStyle = '#fff';
  swatch.getContext('2d').fillRect(0, 0, 4, 4);
  const foilMaterial = () => new MeshStandardMaterial({ metalness: 1, roughness: 1, bumpScale: 0.9 });
  const plainMaterial = () => new MeshStandardMaterial({ roughness: 0.94, metalness: 0, envMapIntensity: 0.22 });
  const mats = { cover: foilMaterial(), left: plainMaterial(), right: plainMaterial() };
  // Hai thứ này chỉ có màu trơn, nhưng vẫn cho một ảnh trắng để dùng chung shader với các mặt giấy
  const gilt = new MeshStandardMaterial({ color: '#d2a95f', metalness: 1, roughness: 0.34, map: tex(swatch) });
  const blank = plainMaterial();
  blank.color.set('#f3e0da');
  blank.map = tex(swatch);

  // Đèn trong cảnh hơi ấm; nhân lại chút xanh để giấy và hoa giữ đúng màu kem của ảnh gốc
  const daylight = new Color().setRGB(0.95, 1.09, 1.21);
  /** Một lớp cắt từ ảnh. Tự sáng một phần, để giấy kem không xám đi khi phong bì xoay khỏi đèn. */
  const cutout = ({ map, mask = swatch }) => {
    const color = tex(map);
    return new MeshStandardMaterial({
      map: color,
      color: daylight.clone().multiplyScalar(0.46),
      emissiveMap: color,
      emissive: new Color().setRGB(0.47, 0.455, 0.44),
      alphaMap: tex(mask, false),
      roughness: 0.86,
      shadowSide: DoubleSide, // ảnh chỉ hiện ở mặt phải, còn bóng thì đổ cả hai mặt cho kín
      ...cutoutOptions,
    });
  };
  const wingMaterial = ({ map, mask }) =>
    new MeshBasicMaterial({ map: tex(map), alphaMap: tex(mask, false), side: DoubleSide, toneMapped: false, ...cutoutOptions });
  function setPlain(mat, source) {
    mat.map?.dispose();
    mat.map = tex(source);
    mat.needsUpdate = true;
  }
  function setFoil(mat, { color, matter }) {
    mat.bumpMap?.dispose();
    // Một ảnh dùng cho cả ba: kênh đỏ là độ nổi, xanh lá là độ nhám, xanh dương là kim loại
    mat.bumpMap = mat.roughnessMap = mat.metalnessMap = tex(matter, false);
    setPlain(mat, color);
  }

  const root = new Group();
  const holder = new Group(); // tấm thiệp trượt ra và xoay đứng dậy quanh tâm của nó
  const body = new Group();
  holder.add(body);
  root.add(holder);
  scene.add(root);

  const sheet = (front, back, thickness = T) => {
    const g = new BoxGeometry(W, H, thickness, 28, 1, 1);
    g.userData.flat = g.attributes.position.array.slice();
    const m = new Mesh(g, [gilt, gilt, gilt, gilt, front, back]);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const backSheet = sheet(blank, blank);
  backSheet.position.set(W / 2, 0, -T / 2);
  body.add(backSheet);

  // Tờ ruột in lời chào
  const leafHinge = new Group();
  leafHinge.position.z = 0.004;
  body.add(leafHinge);
  const leaf = sheet(mats.right, blank, 0.003);
  leaf.position.x = W / 2;
  leafHinge.add(leaf);

  const hinge = new Group();
  hinge.position.z = T / 2 + 0.01;
  body.add(hinge);
  const cover = sheet(mats.cover, mats.left);
  cover.position.x = W / 2;
  hinge.add(cover);

  /** Những mặt có chữ: vẽ lại mỗi khi nội dung đổi. */
  function paint(content) {
    setFoil(mats.cover, coverTextures(content));
    setPlain(mats.right, insideRightTexture(content));
  }

  /** Giấy cong nhẹ khi lật, như bìa thật chứ không phải tấm ván. */
  function bend(mesh, amount) {
    if (mesh.userData.bend === amount) return;
    mesh.userData.bend = amount;
    const p = mesh.geometry.attributes.position;
    const { flat } = mesh.geometry.userData;
    for (let i = 0; i < p.count; i++) {
      const u = flat[i * 3] / W + 0.5;
      p.array[i * 3 + 2] = flat[i * 3 + 2] + amount * Math.sin(u * Math.PI * 0.9);
    }
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  // ── Khung hình ─────────────────────────────────────────────
  const view = { aspect: 1, fill: 1, shift: 0 };
  function resize() {
    const w = canvasEl.clientWidth || window.innerWidth;
    const h = canvasEl.clientHeight || window.innerHeight;
    view.aspect = w / h;
    // Chừa chỗ cho dòng nhắc ở đáy, tính theo điểm ảnh để màn hình thấp cũng không bị đè chữ
    const bottom = clamp(h * 0.13, 70, 118) / h;
    const top = 0.06;
    view.fill = 1 / (1 - top - bottom);
    view.shift = (bottom - top) / 2;
    renderer.setSize(w, h, false);
    camera.aspect = view.aspect;
    camera.updateProjectionMatrix();
    fitShadow();
  }
  const unit = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2));
  const distanceFor = (w, h) => Math.max(h / unit, w / (unit * view.aspect));
  // Lúc thiệp trượt lên khỏi phong bì, camera lùi xa nhất
  const farthest = () => distanceFor(view.aspect > 1.15 ? 4.4 : 3.75, 5.1);

  /** Vùng tính bóng đổ ôm vừa phần nhìn thấy được, kẻo bóng bướm ở gần mép màn hình bị cắt ngang. */
  function fitShadow() {
    const { camera: lamp, mapSize } = key.shadow;
    lamp.position.copy(key.position);
    lamp.lookAt(0, 0, 0);
    lamp.updateMatrixWorld();
    const d = farthest();
    const seen = new Box3();
    const corner = new Vector3();
    for (const z of [wall.position.z, 1.8]) {
      const h = (unit * (d - z)) / 2;
      for (const [x, y] of [[-h, -h], [h, -h], [h, h], [-h, h]]) {
        seen.expandByPoint(corner.set(x * view.aspect, y - unit * d * view.shift, z).applyMatrix4(lamp.matrixWorldInverse));
      }
    }
    // Làm tròn tới nửa đơn vị, để thanh địa chỉ trên điện thoại ẩn hiện thì không phải đổi cỡ
    const [left, bottom] = [seen.min.x, seen.min.y].map((n) => Math.floor(n * 2) / 2);
    const [right, top] = [seen.max.x, seen.max.y].map((n) => Math.ceil(n * 2) / 2);
    Object.assign(lamp, { left, right, bottom, top }).updateProjectionMatrix();
    // Cùng mật độ điểm ở mọi cỡ màn hình thì bóng mềm như nhau
    mapSize.set(right - left, top - bottom).multiplyScalar(256).clampScalar(1, 4096);
  }

  // Biên dịch shader ngay trong lúc chờ ảnh: vài mẩu tí hon dùng đúng các loại vật liệu sẽ gặp
  resize();
  setFoil(mats.cover, { color: swatch, matter: swatch });
  for (const side of ['left', 'right']) setPlain(mats[side], swatch);
  const samples = new Group();
  const layer = { map: swatch, mask: swatch };
  // Giấy và hoa, cánh bướm, thân bướm; rồi bóng ở miệng túi, thứ mà lúc nắp mở mới hiện ra
  for (const material of [cutout(layer), wingMaterial(layer), new MeshBasicMaterial()]) {
    const sample = new Mesh(new PlaneGeometry(0.01, 0.01), material);
    sample.castShadow = true;
    samples.add(sample);
  }
  samples.add(mouthShadow());
  scene.add(samples);
  camera.position.z = 9;
  const compiled = renderer.compileAsync(scene, camera).then(() => renderer.render(scene, camera));
  setPlain(mats.left, insideLeftTexture());

  const content = await contentReady;
  await loadCardFonts(content);
  paint(content);

  // ── Phong bì, bướm, dải lụa ────────────────────────────────
  const images = await loading;
  const envelope = createEnvelope(images, cutout);
  root.add(envelope.group);
  /** Mặt sau phong bì cũng in tên, nên vẽ lại khi nội dung đổi. */
  const paintBack = (content) => envelope.setBack(tex(backTexture(content, images.lung.map)));
  paintBack(content);

  // Ba con đậu sẵn trên hoa: vị trí theo điểm ảnh của tấm ảnh gốc, cao hơn mặt hoa bao nhiêu, hướng đầu, cỡ
  const perches = [
    [455, 205, 0.03, 0.5, 0.5],
    [1175, 190, 0.03, -0.65, 0.42],
    [905, 560, 0.03, -0.25, 0.46],
  ].map(([px, py, lift, turn, size]) =>
    Object.assign(envelope.onFlap(px, py, lift), {
      size,
      turn: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turn),
    }),
  );
  const butterflies = createButterflies(wingMaterial(images.buom), { perches, count: isWide ? 10 : 8 });
  scene.add(butterflies.group);

  const ribbon = createRibbon(cutout(images.lua));
  scene.add(ribbon.mesh);
  const dummy = new Object3D();
  const nest = new Vector3();
  // Thiệp và mặt trong nắp còn khuất, nhưng nạp ảnh của chúng ngay bây giờ để lúc nắp mở không bị khựng
  root.traverse(({ material }) => {
    for (const m of [material ?? []].flat()) for (const t of [m.map, m.alphaMap, m.bumpMap]) if (t) renderer.initTexture(t);
  });

  // ── Trạng thái ─────────────────────────────────────────────
  // target: nơi khách đã lăn tới; value: nơi thiệp đang ở, đuổi theo target cho mượt
  // leaf: tờ ruột đã lật tới đâu (0 = đang nằm bên phải, 1 = đã sang trái)
  const state = { target: 0, value: 0, leaf: 0, px: 0, py: 0, tx: 0, ty: 0, time: 0, openedAt: 0 };
  let active = false;
  let drawnByTurn = false;
  let raf = 0;
  let last = 0;

  const spread = () => Math.PI - (view.aspect > 1.15 ? 0.2 : 0.5);
  function poseLeaf(open) {
    leafHinge.rotation.y = -state.leaf * (spread() - 0.05);
    // Giấy mỏng nên cong nhiều khi đang giữa đường lật
    bend(leaf, open * 0.02 + Math.sin(state.leaf * Math.PI) * 0.34);
  }

  function pose(dt) {
    state.time += dt;
    const step = (state.target - state.value) * (1 - Math.exp(-dt * 4.6));
    state.value += clamp(step, -MAX_SPEED * dt, MAX_SPEED * dt);
    if (Math.abs(state.target - state.value) < 0.0004) state.value = state.target;
    state.px += (state.tx - state.px) * (1 - Math.exp(-dt * 3));
    state.py += (state.ty - state.py) * (1 - Math.exp(-dt * 3));

    // Trình tự: xoay một vòng → nắp mở → thiệp trượt lên → xoay đứng dậy, phong bì lui xuống → bìa mở → tiến vào đọc
    const v = state.value;
    const turn = span(v, 0, 0.33);
    const flap = span(v, 0.3, 0.48);
    const rise = span(v, 0.44, 0.63);
    const swing = span(v, 0.61, 0.78);
    const sink = span(v, 0.66, 0.84);
    const open = span(v, 0.77, 0.95);
    const near = span(v, 0.8, 1);
    const calm = 1 - near * 0.75;
    const wide = view.aspect > 1.15;

    // Bóng nhạt bớt khi thiệp mở rộng, để dòng nhắc bên dưới vẫn dễ đọc
    wall.material.opacity = lerp(0.27, 0.12, open);

    root.rotation.y = lerp(-0.26, Math.PI * 2, turn) + (Math.sin(state.time * 0.6) * 0.05 + state.px * 0.2) * calm;
    root.rotation.x = lerp(0.06, 0, near) + (Math.sin(state.time * 0.45 + 1) * 0.02 + state.py * 0.1) * calm;
    root.rotation.z = lerp(-0.03, 0, turn);
    root.position.y = Math.sin(state.time * 0.8) * 0.025 * calm;
    // Lúc xoay ngang, mép gần vọt về phía người xem và to lên; thu nhỏ lại đôi chút để không đè lên dòng nhắc
    root.scale.setScalar(1 - 0.12 * Math.sin(root.rotation.y) ** 2 * (1 - flap));

    const low = lerp(0, -0.95, flap);
    envelope.open(flap);
    envelope.group.position.set(0, low - sink * 5.6, -sink * 0.5);
    envelope.group.visible = sink < 1;

    // Thiệp nằm ngang trong phong bì, ra khỏi miệng túi rồi mới bước lên phía trước
    holder.rotation.z = (Math.PI / 2) * (1 - swing);
    // Về giữa màn hình sớm hơn lúc đứng thẳng, kẻo góc thiệp đang xoay bị mép trên cắt mất
    holder.position.y = lerp(low - 0.08 + rise * 2.2, 0, span(v, 0.61, 0.73));
    holder.position.z = 0.55 * (span(v, 0.6, 0.68) - span(v, 0.84, 0.95));
    holder.visible = flap > 0;

    hinge.rotation.y = -open * spread();
    poseLeaf(open);
    bend(cover, Math.sin(open * Math.PI) * 0.15 + open * 0.035);
    bend(backSheet, open * 0.02);

    body.position.x = wide ? lerp(-W / 2, 0, open) : -W / 2;

    // Màn hình ngang nhìn cả hai mặt giấy; màn hình dọc chỉ nhìn mặt có lời chào
    const closedD = wide ? distanceFor(4.2, 3.6) : distanceFor(3.75, 4);
    const midD = farthest();
    const openD = distanceFor(W * (wide ? 2.14 : 1.07), H * view.fill);
    const d = lerp(lerp(closedD, midD, flap), openD, near);
    const viewH = unit * d;
    const centerY = -viewH * view.shift;
    camera.position.set(0, centerY, d);
    camera.lookAt(0, centerY, 0);

    scene.updateMatrixWorld();
    envelope.facing(camera);
    envelope.group.localToWorld(nest.set(0, 0.2, -0.65));
    butterflies.update(dt, {
      time: state.time,
      v,
      wide,
      turning: span(v, 0.01, 0.06) * (1 - span(v, 0.3, 0.4)),
      opened: flap,
      near,
      halfW: (viewH * view.aspect) / 2,
      halfH: viewH / 2,
      centerY,
      hinge: envelope.hinge,
      nest,
    });

    // Dải lụa neo vào góc dưới bên trái khung nhìn, rút xuống khi camera tiến vào thiệp
    const back = -1.15;
    const k = (d - back) / d;
    const size = Math.min(viewH * view.aspect * 0.44, viewH * 0.46) * k;
    ribbon.mesh.position.set((-viewH * view.aspect * k) / 2 - size * 0.015, centerY - (viewH * k) / 2 - size * (0.03 + near * 0.8), back);
    ribbon.mesh.scale.setScalar(size);
    ribbon.mesh.visible = near < 1;
    if (near < 1) ribbon.wave(state.time);

    if (v > 0.985) state.openedAt ||= performance.now();
    else state.openedAt = 0;
    onProgress(v);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    pose(dt);
    // Lúc lật tờ ruột, turnLeaf đã vẽ khung hình này rồi
    if (!drawnByTurn) renderer.render(scene, camera);
    drawnByTurn = false;
  }

  function setActive(on) {
    if (on === active) return;
    active = on;
    cancelAnimationFrame(raf);
    if (on) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  // ── Khởi động ──────────────────────────────────────────────
  // Có máy không báo được khi nào shader xong; quá hạn thì cứ vẽ, trình duyệt sẽ tự chờ
  await Promise.race([compiled, wait(4000)]);
  scene.remove(samples);
  pose(0);
  renderer.render(scene, camera);

  // Điện thoại có thể thu hồi bộ nhớ đồ hoạ khi khách chuyển sang app khác. Khi quay lại, three.js tự
  // nạp lại ảnh và hình khối, riêng ánh sáng phòng chụp phải dựng lại, nếu không nhũ vàng sẽ bị đen.
  canvasEl.addEventListener('webglcontextrestored', () => (scene.environment = studioEnvironment(renderer)));

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    state.tx = (e.clientX / window.innerWidth) * 2 - 1;
    state.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  return {
    /** Nội dung đang được in trên thiệp. */
    drawn: content,
    add: (delta) => (state.target = clamp(state.target + delta, 0, 1)),
    set: (value) => (state.target = clamp(value, 0, 1)),
    get target() {
      return state.target;
    },
    /** Đã mở hẳn và khách có đủ thời gian nhìn thấy lời chào. */
    isOpen: () => state.target === 1 && state.openedAt > 0 && performance.now() - state.openedAt > 450,
    setActive,
    /**
     * Lật tờ ruột tới t (0–1). Trả về bốn góc trang bên dưới trên màn hình và mép phải của tờ đang lật,
     * để trang ảnh cưới (HTML) hiện ra đúng chỗ tờ giấy vừa nhường.
     */
    turnLeaf(t) {
      state.leaf = t;
      poseLeaf(1);
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      const w = canvasEl.clientWidth;
      const h = canvasEl.clientHeight;
      const toScreen = (mesh, x, y, z) => {
        const p = mesh.localToWorld(dummy.position.set(x, y, z)).project(camera);
        return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
      };
      const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => toScreen(backSheet, (x * W) / 2, (y * H) / 2, T / 2));
      const p = leaf.geometry.attributes.position;
      let edge = -Infinity;
      for (let i = 0; i < p.count; i++) edge = Math.max(edge, toScreen(leaf, p.getX(i), p.getY(i), p.getZ(i))[0]);
      // Vẽ ngay để mép giấy 3D và trang HTML khớp nhau trong cùng một khung hình
      renderer.render(scene, camera);
      drawnByTurn = true;
      return { corners, edge };
    },
    async setContent(next) {
      await loadCardFonts(next);
      paint(next);
      paintBack(next);
    },
  };
}
