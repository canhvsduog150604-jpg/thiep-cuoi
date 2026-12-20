import { CapsuleGeometry, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { makeRandom } from './botanical.js';

const KINDS = 4; // trắng, kem, xanh đậm, xanh nhạt
const { clamp, lerp, euclideanModulo } = MathUtils;
const span = (v, a, b) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Một bên cánh: nửa ô ảnh, gập quanh trục thân ở x = 0. */
function wingGeometry(kind, side) {
  const g = new PlaneGeometry(0.5, 1, 5, 6).translate(0.25 * side, 0, 0);
  const { position, uv } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    uv.setX(i, (kind + 0.5 + x) / KINDS);
    position.setZ(i, -0.5 * x * x);
  }
  return g;
}

/**
 * Đàn bướm gồm bốn nhóm: bay phía sau, lượn khắp màn hình; bay phía trước, chỉ lượn ở rìa để không che
 * phong bì và chữ trên thiệp; đậu trên hoa, bay lên khi khách bắt đầu cuộn; và nấp sau phong bì, nắp mở thì ùa ra.
 */
export function createButterflies(wingMaterial, { perches, count }) {
  const group = new Group();
  const rnd = makeRandom(42);
  const bodyMaterial = new MeshBasicMaterial({ color: '#3d3532' });
  const bodyGeometry = new CapsuleGeometry(0.012, 0.22, 3, 8);
  const wings = Array.from({ length: KINDS }, (_, k) => [wingGeometry(k, -1), wingGeometry(k, 1)]);

  const total = count + perches.length + 6;
  const ranks = { '-1': 0, 1: 0 };
  const flock = Array.from({ length: total }, (_, i) => {
    const kind = [0, 2, 1, 3][i % KINDS];
    const perch = perches[i - count];
    const hidden = i - count - perches.length; // âm nghĩa là không thuộc nhóm nấp
    const front = Boolean(perch) || (hidden < 0 && i % 3 === 0);
    // Màn hình ngang: trái (-1), phải (1); màn hình dọc: dưới, trên. Phong bì xoay sang phải nên ba con đậu trên hoa
    // cũng dạt sang phải, không bị mép giấy quét trúng; các con khác chia bù cho hai bên cân nhau
    const side = perch ? 1 : [-1, 1, -1, -1, 1, -1, 1, -1, 1, -1][(hidden < 0 ? i : hidden) % 10];
    const rank = ranks[side]++;
    const node = new Group();
    // Vật liệu riêng cho từng con để mỗi con sáng tối theo nhịp vỗ của nó; ảnh thì dùng chung.
    // clone() của three.js bỏ sót onBeforeCompile, phải chép tay thì mép cánh mới mịn
    const material = Object.assign(wingMaterial.clone(), { onBeforeCompile: wingMaterial.onBeforeCompile });
    const left = new Mesh(wings[kind][0], material);
    const right = new Mesh(wings[kind][1], material);
    node.add(left, right, new Mesh(bodyGeometry, bodyMaterial));
    group.add(node);
    return {
      node,
      left,
      right,
      perch,
      hidden,
      front,
      side,
      // Chỗ bay quen thuộc: home từ phong bì (0) ra mép màn hình (1), along dọc theo mép. Dãy số này rải đều mà không thẳng hàng
      home: (0.3 + rank * 0.7549) % 1,
      along: ((0.2 + rank * 0.5698) % 1) * 2 - 1,
      z: front ? 0.75 + rnd() * 0.5 : -1.05 + rnd() * 0.4,
      // Cùng một bên thì cùng trôi một hướng, gần bằng tốc độ, để cả đàn giữ được khoảng cách
      drift: side * 0.05 * (0.9 + rnd() * 0.2),
      sway: 0.24 + rnd() * 0.2,
      phase: rnd() * 20,
      beat: 21 + rnd() * 9,
      size: 0.52 + rnd() * 0.16,
      heading: rnd() - 0.5,
      shadow: null,
    };
  });

  const here = new Vector3();
  const from = new Vector3();
  const euler = new Euler(0, 0, 0, 'ZXY');
  const flying = new Quaternion();
  const resting = new Quaternion();

  /** Nhịp lượn: hai sóng lệch nhau chồng lên, nên không bao giờ lặp lại y hệt. [dọc làn, ngang làn] */
  function wander(p, t) {
    const a = t * 0.55 + p.phase;
    return [
      p.drift * t + (Math.sin(a) + 0.45 * Math.sin(a * 2.3 + 1)) * p.sway,
      (Math.sin(a * 1.3 + 2) + 0.5 * Math.sin(a * 2.9)) * p.sway * 0.45,
    ];
  }

  /**
   * v: hành trình 0–1; turning: phong bì đang xoay (0–1); opened: nắp đã mở tới đâu; near: camera đã tiến vào
   * lời chào tới đâu; hinge: nắp phong bì; nest: chỗ nấp sau phong bì; halfW, halfH: nửa khung nhìn.
   */
  function update(dt, { time, v, wide, turning, opened, near, halfW, halfH, centerY, hinge, nest }) {
    // Làn bay: màn hình ngang thì hai bên phong bì, màn hình dọc thì phía trên và phía dưới
    const run = (wide ? halfH : halfW) + 0.45;
    const clear = wide ? 2 : lerp(1.8, 2.6, opened);

    flock.forEach((p, i) => {
      const [along, across] = wander(p, time);
      const [nextAlong, nextAcross] = wander(p, time + 0.08);
      // Con bay trước luôn ở ngoài rìa, và rời khung hình khi khách đọc lời chào. Con bay sau được lấn vào phía sau
      // phong bì, chỉ dạt ra trong lúc phong bì xoay. Màn hình dọc thì làn dưới dừng sớm, chừa dòng nhắc ở đáy
      const reach = wide ? halfW : halfH * (p.side > 0 ? 0.94 : 0.74);
      const inner = p.front ? clear + near * (wide ? 2 : 3.2) : lerp(reach * 0.5, clear, turning);
      const base = p.side * (inner + p.home * (reach - Math.min(inner, clear)));
      const a = euclideanModulo(p.along * run + along + run, run * 2) - run;
      const b = base + across;
      here.set(wide ? b : a, (wide ? a : b) + centerY, p.z + Math.sin(time * 0.44 + p.phase) * 0.12);

      const [dx, dy] = wide ? [nextAcross - across, nextAlong - along] : [nextAlong - along, nextAcross - across];
      const aim = clamp(Math.atan2(-dx, dy), -1.9, 1.9);
      p.heading += (aim - p.heading) * (1 - Math.exp(-dt * 2.6));
      const glide = span(Math.sin(time * 0.7 + p.phase * 3), 0.35, 0.9);
      const beat = Math.sin(time * p.beat + p.phase);
      let phi = lerp(0.42 + 0.78 * beat, 0.2 + 0.08 * beat, glide);
      here.y -= beat * 0.02 * (1 - glide);
      flying.setFromEuler(euler.set(-0.62, Math.sin(time * 0.9 + p.phase) * 0.3, p.heading));

      let { size } = p;
      let visible = true;
      // Con đậu trên hoa đổ bóng xuống hoa; con bay sau đổ bóng lên tường. Con bay trước thì không, kẻo bóng lấm lên giấy
      let shadow = !p.front;
      if (p.perch) {
        const free = span(v, 0.004 + (i - count) * 0.006, 0.12 + (i - count) * 0.012);
        shadow = free < 0.1;
        if (free < 1) {
          hinge.localToWorld(from.copy(p.perch));
          hinge.getWorldQuaternion(resting).multiply(p.perch.turn);
          from.lerp(here, free);
          from.z += Math.sin(free * Math.PI) * 0.6;
          here.copy(from);
          flying.copy(resting.slerp(flying, span(free, 0, 0.5)));
          // Đậu: khép mở cánh thong thả
          phi = lerp(0.78 + 0.3 * Math.sin(time * 1.3 + p.phase), phi, span(free, 0, 0.12));
          size = lerp(p.perch.size, size, free);
        }
      } else if (p.hidden >= 0) {
        const free = span(v, 0.36 + p.hidden * 0.012, 0.56 + p.hidden * 0.012);
        visible = shadow = v > 0.335;
        from.copy(nest);
        from.x += (p.hidden - 2.5) * 0.3;
        from.lerp(here, free);
        from.y += Math.sin(free * Math.PI) * 0.8;
        here.copy(from);
      }

      p.node.visible = visible;
      p.node.position.copy(here);
      p.node.quaternion.copy(flying);
      p.node.scale.setScalar(size);
      p.left.rotation.y = phi;
      p.right.rotation.y = -phi;
      p.left.material.color.setScalar(1 - 0.16 * Math.abs(Math.sin(phi)));
      if (shadow !== p.shadow) {
        p.shadow = shadow;
        for (const m of p.node.children) m.castShadow = shadow;
      }
    });
  }

  return { group, update };
}
