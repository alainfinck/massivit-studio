import type { Posts } from "./engine";
import * as T from "three";

// Project triangles onto the bed and keep ONLY the first surface seen from below.
// This avoids columns running through the lower shell of a closed object.
// The angle and sampling grid are illustration parameters, not GDP settings.
export function sampleSupports(
  geometry: T.BufferGeometry,
  transform: T.Matrix4,
  density: number,
) {
  const pos = geometry.getAttribute("position");
  const index = geometry.index;
  const box = new T.Box3(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  for (let i = 0; i < pos.count; i++)
    box.expandByPoint(a.fromBufferAttribute(pos, i).applyMatrix4(transform));
  const size = box.getSize(new T.Vector3());
  const step = Math.max(size.x, size.z) / density;
  if (!step) return { points: [], step };
  const nx = Math.max(1, Math.floor(size.x / step)),
    nz = Math.max(1, Math.floor(size.z / step));
  const x0 = box.min.x + (size.x - (nx - 1) * step) / 2,
    z0 = box.min.z + (size.z - (nz - 1) * step) / 2;
  const y = new Float64Array(nx * nz).fill(Infinity),
    candidate = new Uint8Array(nx * nz);
  const limit = Math.cos((35 * Math.PI) / 180);
  function vertex(v: T.Vector3, i: number) {
    v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(
      transform,
    );
  }
  let budget = 18000000;
  for (let i = 0; i + 2 < (index?.count ?? pos.count); i += 3) {
    vertex(a, i);
    vertex(b, i + 1);
    vertex(c, i + 2);
    const l = Math.max(
      0,
      Math.ceil((Math.min(a.x, b.x, c.x) - x0) / step - 1e-8),
    );
    const r = Math.min(
      nx - 1,
      Math.floor((Math.max(a.x, b.x, c.x) - x0) / step + 1e-8),
    );
    const t = Math.max(
      0,
      Math.ceil((Math.min(a.z, b.z, c.z) - z0) / step - 1e-8),
    );
    const bottom = Math.min(
      nz - 1,
      Math.floor((Math.max(a.z, b.z, c.z) - z0) / step + 1e-8),
    );
    if (r < l || bottom < t) continue;
    b.sub(a);
    c.sub(a);
    const det = b.x * c.z - b.z * c.x;
    if (!det) continue;
    budget -= (r - l + 1) * (bottom - t + 1);
    if (budget < 0) throw new Error("Support preview too complex");
    const flat =
      Math.abs(det) >=
      limit * Math.hypot(det, b.y * c.z - b.z * c.y, b.x * c.y - b.y * c.x);
    for (let j = t; j <= bottom; j++)
      for (let k = l; k <= r; k++) {
        const dx = x0 + k * step - a.x,
          dz = z0 + j * step - a.z;
        const u = (dx * c.z - dz * c.x) / det,
          v = (dz * b.x - dx * b.z) / det;
        if (u < -1e-8 || v < -1e-8 || u + v > 1 + 1e-8) continue;
        const h = a.y + u * b.y + v * c.y,
          cell = j * nx + k;
        if (h < y[cell]) {
          y[cell] = h;
          candidate[cell] = Number(flat);
        }
      }
  }
  const points: T.Vector3[] = [];
  for (let i = 0; i < y.length; i++) {
    if (candidate[i] && y[i] > size.y * 0.005)
      points.push(
        new T.Vector3(
          x0 + (i % nx) * step,
          y[i],
          z0 + Math.floor(i / nx) * step,
        ),
      );
  }
  return { points, step };
}

export function previewSupports(scene: T.Scene, mesh: T.Mesh, clip: T.Plane) {
  const taper = 0.42;
  const posts = new T.InstancedMesh(
    new T.CylinderGeometry(taper, 1, 1, 10),
    new T.MeshStandardMaterial({ color: 0xff963a, clippingPlanes: [clip] }),
    36 * 36,
  );
  posts.visible = false;
  scene.add(posts);
  let key = "";
  let result: Posts | "complex";
  return function refresh(enabled: boolean, density: number, split: boolean) {
    posts.visible = enabled && !split;
    if (!enabled) return undefined;
    mesh.updateMatrixWorld();
    const next = [
      mesh.geometry.uuid,
      density,
      ...mesh.matrixWorld.elements,
    ].join(",");
    if (key === next) return result;
    key = next;
    posts.count = 0;
    try {
      const { points, step } = sampleSupports(
        mesh.geometry,
        mesh.matrixWorld,
        density,
      );
      const matrix = new T.Matrix4(),
        radius = step * 0.135;
      for (const p of points) {
        matrix.makeScale(radius, p.y, radius).setPosition(p.x, p.y / 2, p.z);
        posts.setMatrixAt(posts.count++, matrix);
      }
      posts.instanceMatrix.needsUpdate = true;
      posts.computeBoundingSphere();
      result = {
        count: points.length,
        heightSum: points.reduce((sum, p) => sum + p.y, 0),
        base: radius,
        tip: radius * taper,
      };
    } catch (error) {
      if (!(
        error instanceof Error &&
        error.message === "Support preview too complex"
      ))
        throw error;
      result = "complex";
    }
    return result;
  };
}
