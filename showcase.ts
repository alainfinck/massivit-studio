import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function object(j: number) {
  const parts: T.BufferGeometry[] = [];
  const add = (g: T.BufferGeometry, x = 0, y = 0, z = 0) => {
    const b = g.index ? g.toNonIndexed() : g;
    b.deleteAttribute("uv");
    b.computeVertexNormals();
    parts.push(b.translate(x, y, z));
  };
  const lathe = (profile: number[][]) =>
    add(
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        96,
      ),
    );
  if (j === 3) {
    lathe([
      [0, 0],
      [0.21, 0],
      [0.21, 0.09],
      [0.13, 0.14],
      [0.04, 0.2],
      [0.035, 0.42],
      [0.22, 0.58],
      [0.28, 0.8],
      [0.31, 1],
      [0.28, 1],
      [0.25, 0.8],
      [0.18, 0.61],
      [0, 0.49],
    ]);
    for (const x of [-0.28, 0.28])
      add(
        new T.TorusGeometry(0.15, 0.024, 12, 48).scale(0.82, 1.3, 1),
        x,
        0.76,
      );
  } else if (j === 4) {
    lathe([
      [0, 0],
      [0.3, 0],
      [0.33, 0.06],
      [0.33, 0.57],
      [0.31, 0.65],
      [0.1, 0.74],
      [0.1, 0.8],
      [0.2, 0.8],
      [0.2, 1],
      [0, 1],
    ]);
    parts[0].scale(1, 1, 0.65);
  } else if (j === 5) {
    for (let i = 0; i < 17; i++)
      add(
        new T.TorusGeometry(0.52, 0.026, 10, 64, Math.PI).scale(
          1,
          1.6 + 0.3 * Math.cos(i * 0.38),
          1,
        ),
        0,
        0,
        (i - 8) * 0.055,
      );
    for (const x of [-0.52, 0.52])
      add(new T.BoxGeometry(0.09, 0.08, 1), x, 0.02);
  } else if (j === 6) {
    lathe([
      [0, 0],
      [0.29, 0],
      [0.29, 0.07],
      [0.23, 0.12],
      [0.25, 0.16],
      [0.16, 0.22],
      [0.1, 0.52],
      [0.18, 0.58],
      [0.18, 0.62],
      [0.1, 0.64],
      [0, 0.66],
    ]);
    add(new T.SphereGeometry(0.19, 48, 32), 0, 0.81);
  } else if (j === 7) {
    for (let i = 0; i < 35; i++)
      add(
        new T.BoxGeometry(0.45, 0.029, 0.45).rotateY(i * 0.095),
        0,
        i * 0.029,
      );
  } else if (j === 9 || j === 11) {
    // Front profiles in the XY plane. The bridge has two raised spans.
    const shape = new T.Shape();
    if (j === 9) {
      shape.moveTo(-0.95, 0);
      for (const x of [-0.43, 0.43]) {
        shape.lineTo(x - 0.33, 0);
        shape.lineTo(x - 0.33, 0.56);
        shape.quadraticCurveTo(x - 0.33, 0.72, x - 0.17, 0.72);
        shape.lineTo(x + 0.17, 0.72);
        shape.quadraticCurveTo(x + 0.33, 0.72, x + 0.33, 0.56);
        shape.lineTo(x + 0.33, 0);
      }
      shape.lineTo(0.95, 0);
      shape.lineTo(0.95, 0.94);
      shape.lineTo(-0.95, 0.94);
    } else {
      shape.moveTo(-0.36, 0);
      shape.lineTo(-0.1, 0);
      shape.lineTo(-0.1, 0.37);
      shape.lineTo(0.26, 0.37);
      shape.lineTo(0.26, 0.58);
      shape.lineTo(-0.1, 0.58);
      shape.lineTo(-0.1, 0.78);
      shape.lineTo(0.36, 0.78);
      shape.lineTo(0.36, 1);
      shape.lineTo(-0.36, 1);
    }
    shape.closePath();
    add(
      new T.ExtrudeGeometry(shape, {
        depth: j === 9 ? 0.32 : 0.22,
        bevelThickness: 0.018,
        bevelSize: 0.018,
        bevelSegments: 4,
      }),
      0,
      0,
    );
  } else if (j === 10) {
    lathe([
      [0, 0],
      [0.19, 0],
      [0.19, 0.04],
      [0.17, 0.07],
      [0.085, 0.095],
      [0.066, 0.13],
      [0.066, 0.65],
      [0.46, 0.65],
      [0.46, 0.69],
      [0.45, 0.73],
      [0.42, 0.79],
      [0.37, 0.85],
      [0.3, 0.9],
      [0.21, 0.95],
      [0.1, 0.98],
      [0, 0.99],
    ]);
  } else {
    for (let i = -9; i <= 9; i++)
      add(
        new T.BoxGeometry(0.041, 0.44 + 0.29 * (i / 9) ** 2, 0.7),
        i * 0.044,
        0.22 + 0.145 * (i / 9) ** 2,
      );
    add(new T.BoxGeometry(0.84, 0.72, 0.11).rotateX(-0.18), 0, 0.63, -0.31);
  }
  return mergeGeometries(parts).rotateX(Math.PI / 2);
}
export function machine() {
  const root = new T.Group(),
    head = new T.Group(),
    doors = [];
  const box = (parent, w, h, d, x, y, z, color = 0x363744, opacity = 1) => {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({
        color,
        opacity,
        transparent: opacity < 1,
        depthWrite: opacity === 1,
      }),
    );
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  box(root, 1750, 180, 1360, 0, -94, 0);
  box(root, 1750, 150, 1360, 0, 1960, 0, 0x656571);
  box(root, 1590, 15, 12, 0, 1930, 686, 0xbaf52e);
  for (const s of [-1, 1]) {
    for (const z of [-600, 600])
      box(root, 100, 1880, 110, s * 820, 940, z, 0x9caebb);
    box(root, 16, 1840, 1100, s * 820, 940, 0, 0x7ccada, 0.1);
    const door = new T.Group();
    root.add(door);
    doors.push(door);
    door.position.set(s * 770, 0, 670);
    box(door, 760, 1840, 18, -s * 380, 932, 0, 0x6bbacb, 0.18);
    box(door, 30, 1860, 32, -s * 750, 932, 0);
    box(door, 24, 320, 46, -s * 710, 920, 34, 0xbaf52e);
  }
  root.add(head);
  for (const x of [-768, 768]) {
    box(head, 42, 52, 1240, x, 115, 0, 0x535566);
  }
  const gantry = new T.Group();
  head.add(gantry);
  box(gantry, 1550, 36, 64, 0, 115, 0);
  const carriage = new T.Group();
  gantry.add(carriage);
  for (const x of [-56, 56]) {
    box(carriage, 104, 96, 114, x, 96, 0, 0x242634);
    box(carriage, 92, 65, 12, x, 100, 61, 0x0fbbaa);
    box(carriage, 78, 12, 14, x, 78, 62, 0xbaf52e);
    const nozzle = new T.Mesh(
      new T.CylinderGeometry(33, 10, 48, 16),
      new T.MeshStandardMaterial({
        color: 0xe6eaf0,
        metalness: 0.4,
        roughness: 0.35,
      }),
    );
    nozzle.position.set(x, 24, 0);
    carriage.add(nozzle);
  }
  const contact = new T.Group();
  contact.position.set(-56, 5, 0);
  contact.add(
    new T.Mesh(
      new T.SphereGeometry(13, 16, 10),
      new T.MeshBasicMaterial({ color: 0xffeafa }),
    ),
  );
  const glow = new T.PointLight(0xbe65ff, 12500, 170);
  glow.position.y = 22;
  contact.add(glow);
  carriage.add(contact);
  root.visible = false;
  return { root, doors, head, gantry, carriage, contact };
}
