import { Box3, Quaternion, Vector3 } from "three";
import type { Model } from "./model";
import { BED, type Settings } from "./engine";
export function orientationQuaternion(settings: Settings) {
  if (settings.rotation) return new Quaternion(...settings.rotation);
  return settings.orientation === "x"
    ? new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2)
    : settings.orientation === "y"
      ? new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)
      : new Quaternion();
}
export function orientedSize(model: Model, settings: Settings) {
  const box = new Box3(),
    point = new Vector3(),
    rotation = orientationQuaternion(settings);
  const positions = model.geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++)
    box.expandByPoint(
      point.fromBufferAttribute(positions, i).applyQuaternion(rotation),
    );
  return box.getSize(new Vector3()).toArray();
}
// Evaluate dominant mesh faces and six axis directions. This is a placement heuristic,
// not a support-generation or structural-stability calculation.
export function optimizeOrientation(model: Model, settings: Settings) {
  const positions = model.geometry.getAttribute("position");
  const groups = new Map<string, { normal: Vector3; area: number }>();
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    n = new Vector3();
  for (let i = 0; i < positions.count; i += 3) {
    a.fromBufferAttribute(positions, i);
    b.fromBufferAttribute(positions, i + 1);
    c.fromBufferAttribute(positions, i + 2);
    n.crossVectors(b.sub(a), c.sub(a));
    const area = n.length() / 2;
    if (!area) continue;
    n.normalize();
    const key = n
      .toArray()
      .map((v) => Math.round(v * 20))
      .join(",");
    const group = groups.get(key);
    if (group) group.area += area;
    else groups.set(key, { normal: n.clone(), area });
  }
  const normals = [...groups.values()]
    .sort((a, b) => b.area - a.area)
    .slice(0, 6)
    .map((g) => g.normal);
  normals.push(
    ...[
      new Vector3(1, 0, 0),
      new Vector3(-1, 0, 0),
      new Vector3(0, 1, 0),
      new Vector3(0, -1, 0),
      new Vector3(0, 0, 1),
      new Vector3(0, 0, -1),
    ],
  );
  const scale = settings.height / orientedSize(model, settings)[2];
  let best: {
    rotation: [number, number, number, number];
    size: number[];
    score: number;
    contact: number;
  } | null = null;
  for (const normal of normals) {
    const base = new Quaternion().setFromUnitVectors(
      normal,
      new Vector3(0, 0, -1),
    );
    for (const yaw of [0, Math.PI / 2]) {
      const rotation = new Quaternion()
        .setFromAxisAngle(new Vector3(0, 0, 1), yaw)
        .multiply(base);
      const box = new Box3();
      for (let i = 0; i < positions.count; i++)
        box.expandByPoint(
          a.fromBufferAttribute(positions, i).applyQuaternion(rotation),
        );
      const size = box.getSize(new Vector3()).toArray();
      const tolerance = Math.max(...size) * 0.0001;
      let contact = 0;
      for (let i = 0; i < positions.count; i += 3) {
        a.fromBufferAttribute(positions, i).applyQuaternion(rotation);
        b.fromBufferAttribute(positions, i + 1).applyQuaternion(rotation);
        c.fromBufferAttribute(positions, i + 2).applyQuaternion(rotation);
        if (Math.max(a.z, b.z, c.z) > box.min.z + tolerance) continue;
        contact += n.crossVectors(b.sub(a), c.sub(a)).length() / 2;
      }
      if (!contact) continue;
      const fits = size.every((v, i) => v * scale <= BED[i] + 0.001);
      // Prioritize a fit, then a broad contact face and reduced height.
      const score =
        (fits ? 1000 : 0) +
        (contact / model.area) * 100 -
        size[2] / Math.max(...model.size);
      if (!best || score > best.score)
        best = {
          rotation: rotation.toArray() as [number, number, number, number],
          size,
          score,
          contact,
        };
    }
  }
  if (!best)
    throw new Error(
      "Aucune face plane détectée. Choisissez une orientation manuelle.",
    );
  return {
    rotation: best.rotation,
    height: best.size[2] * scale,
    contact: best.contact * scale ** 2,
  };
}
