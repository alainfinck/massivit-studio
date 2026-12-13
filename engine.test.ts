import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_RATES as r, DEFAULT_SETTINGS as s, estimate } from "./engine";
import { readModel } from "./model";

test("a one metre cube uses its surface, not its full volume, for a 3 mm shell", () => {
  const q = estimate([1000, 1000, 1000], 6000000, s, r);
  assert.equal(q.surface, 6);
  assert.ok(Math.abs(q.kg - 22.77) < 0.00001);
  assert.equal(q.fits, true);
  assert.equal(q.layers, 770);
});
test("doubling the size quadruples shell consumption and flags the machine envelope", () => {
  const first = estimate([100, 100, 100], 60000, s, r);
  const double = estimate([100, 100, 100], 60000, { ...s, height: 2000 }, r);
  assert.equal(double.kg, first.kg * 4);
  assert.equal(double.fits, false);
  assert.equal(double.parts, 8);
});
test("orientation changes dimensions consistently and batch pricing only charges setup once", () => {
  const q = estimate([200, 400, 100], 100000, { ...s, orientation: "x" }, r);
  assert.deepEqual(q.dimensions, [500, 2000, 1000]);
  const batch = estimate(
    [200, 400, 100],
    100000,
    { ...s, orientation: "x", quantity: 3 },
    r,
  );
  assert.equal(batch.total, r.setup + (q.total - r.setup) * 3);
});
test("finer layers cost more machine time and finishing adds cost", () => {
  const base = estimate([100, 100, 100], 60000, s, r);
  const finer = estimate(
    [100, 100, 100],
    60000,
    { ...s, layer: 0.8, finish: "paint" },
    r,
  );
  assert.ok(finer.hours > base.hours);
  assert.ok(finer.total > base.total);
});
test("invalid numeric values are rejected", () => {
  assert.throws(() => estimate([0, 100, 100], 60000, s, r));
  assert.throws(() =>
    estimate([100, 100, 100], 60000, { ...s, height: NaN }, r),
  );
});
test("OBJ parsing measures real mesh coordinates and rejects flat geometry", async () => {
  const model = await readModel(
    new File(["v 0 0 0\nv 10 0 0\nv 0 20 30\nf 1 2 3"], "test.obj"),
  );
  assert.deepEqual(model.size, [10, 20, 30]);
  assert.equal(model.triangles, 1);
  model.geometry.dispose();
  await assert.rejects(() =>
    readModel(new File(["v 0 0 0\nv 10 0 0\nv 0 20 0\nf 1 2 3"], "flat.obj")),
  );
  await assert.rejects(() => readModel(new File(["invalid"], "bad.stl")));
});
import { placements } from "./engine";
test("six rotations keep scale and identify an oversize depth", () => {
  const rows = placements([1300, 800, 1700], 1);
  assert.equal(new Set(rows.map((r) => r.axis)).size, 6);
  assert.equal(rows[0].parts, 1);
  assert.equal(rows[1].parts, 2);
  assert.equal(rows[0].maxHeight, 1800);
});

import { nearby } from "./network";
test("demo studios are sorted by distance without losing their map ids", () => {
  assert.equal(nearby([48.53, 7.71])[0].shop[1], "Fabéon");
  const results = nearby([45.8, 4.7]);
  assert.equal(results[0].shop[0], "Lyon");
  assert.ok(results[0].km! > 10 && results[0].km! < 13);
  assert.ok(results.every((r, i) => !i || r.km! >= results[i - 1].km!));
  assert.equal(nearby([-37, -179])[0].shop[0], "Auckland");
  assert.equal(nearby().find((r) => r.id === results[0].id)?.shop[0], "Lyon");
});

import { BoxGeometry, Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sampleSupports } from "./supports";

test("preview supports reach the cantilever but never cross its base", () => {
  const base = new BoxGeometry(2, 8, 4).translate(0, 4, 0);
  const ledge = new BoxGeometry(10, 2, 4).translate(0, 9, 0);
  const t = new Matrix4();
  assert.equal(sampleSupports(base, t, 10).points.length, 0);
  const part = mergeGeometries([base, ledge]);
  const { points } = sampleSupports(part, t, 10);
  assert.equal(points.length, 32);
  assert.ok(points.every((p) => Math.abs(p.x) > 1 && p.y === 8));
  assert.equal(sampleSupports(part.toNonIndexed(), t, 20).points.length, 128);
  assert.equal(
    sampleSupports(
      part,
      new Matrix4().makeRotationX(Math.PI).setPosition(0, 10, 0),
      10,
    ).points.length,
    0,
  );
});

import { postVolume } from "./engine";
test("support bore narrows and closes inside a thick-walled tapered post", () => {
  const posts = { count: 1, heightSum: 120, base: 10, tip: 4 };
  // Outer volume = 6240π, 2 mm bore spans 120 mm, 7 mm bore only 60 mm.
  assert.ok(Math.abs(postVolume(posts, 2) - 2880 * Math.PI) < 1e-8);
  assert.ok(Math.abs(postVolume(posts, 7) - 6060 * Math.PI) < 1e-8);
  assert.ok(Math.abs(postVolume(posts, 12) - 6240 * Math.PI) < 1e-8);
});
test("support gel and runtime scale with the batch, without setup or finishing twice", () => {
  const settings = { ...s, quantity: 3, wall: 2, finish: "paint" as const };
  const posts = { count: 2, heightSum: 240, base: 10, tip: 4 };
  const quote = (active?: typeof posts) =>
    estimate([1000, 1000, 1000], 6000000, settings, r, active);
  const base = quote(),
    withPosts = quote(posts);
  const kg = ((5760 * Math.PI) / 1e6) * r.density * 1.15;
  const hours = (5760 * Math.PI) / (2 * s.layer * r.speed * 3600);
  assert.ok(Math.abs(withPosts.kg - base.kg - kg) < 1e-9);
  assert.ok(Math.abs(withPosts.hours - base.hours - hours) < 1e-9);
  assert.ok(
    Math.abs(
      withPosts.total - base.total - 3 * (kg * r.gel + hours * r.machine),
    ) < 1e-9,
  );
  assert.equal(withPosts.finishing, base.finishing);
  assert.equal(withPosts.layers, base.layers);
  assert.deepEqual(quote({ count: 0, heightSum: 0, base: 0, tip: 0 }), base);
});

import { object } from "./showcase";
test("support examples have bed-accessible overhangs at their default densities", () => {
  for (const [index, density] of [
    [5, 22],
    [9, 12],
    [10, 12],
    [11, 12],
  ]) {
    const geometry = object(index).center();
    const transform = new Matrix4()
      .makeRotationX(-Math.PI / 2)
      .setPosition(0, geometry.boundingBox!.max.z, 0);
    const { points } = sampleSupports(geometry, transform, density);
    assert.ok(points.length > 0, "missing supports for example " + index);
    geometry.dispose();
  }
});
