import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { STLExporter } from "three/addons/exporters/STLExporter.js";
import { readModel } from "./model";
import { optimizeOrientation } from "./orientation";
import {
  BED,
  DEFAULT_SETTINGS,
  DEFAULT_RATES,
  estimate,
  placements,
} from "./engine";
const $ = (id) => document.getElementById(id) as any;
let en = false;
const tr = (a, b) => (en ? b : a);
const rates = { ...DEFAULT_RATES };
Object.entries(rates).forEach(([key, v], i) => {
  $("rates").insertAdjacentHTML(
    "beforeend",
    '<label><span data-en="' +
      [
        "Gel €/kg",
        "Density kg/L",
        "Machine €/h",
        "Setup €",
        "Finish €/m² × 1 or 2",
        "Speed mm/s",
      ][i] +
      '">' +
      [
        "Gel €/kg",
        "Densité kg/L",
        "Machine €/h",
        "Préparation €",
        "Finition €/m² × 1 ou 2",
        "Vitesse mm/s",
      ][i] +
      '</span><input id="r' +
      key +
      '" type=number min=.01 max=100000 step=any value="' +
      v +
      '"></label>',
  );
});
const view = $("view"),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.1, 1e7);
const renderer = new T.WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
});
renderer.localClippingEnabled = true;
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
view.append(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.autoRotateSpeed = 2;
const chamber = new T.LineSegments(
  new T.EdgesGeometry(new T.BoxGeometry(1450, 1800, 1110)),
  new T.LineBasicMaterial({
    color: 0x567699,
    transparent: true,
    opacity: 0.46,
  }),
);
chamber.position.y = 900;
const grid = new T.GridHelper(1450, 20, 0x719498, 0xb7ccd4);
grid.scale.z = 1110 / 1450;
const clip = new T.Plane(new T.Vector3(0, -1, 0), 1801);
const mat = new T.MeshStandardMaterial({
  color: $("tint").value,
  roughness: 0.36,
  metalness: 0.18,
  side: T.DoubleSide,
  clippingPlanes: [clip],
});
const mesh = new T.Mesh(new T.BufferGeometry(), mat);
const light = new T.DirectionalLight(0xfff4dd, 3),
  rim = new T.DirectionalLight(0xffffff, 3);
light.position.set(-3, 4, 3);
rim.position.set(1, 2, -3);
scene.add(
  mesh,
  chamber,
  grid,
  light,
  rim,
  new T.HemisphereLight(0xffffff, 0x637993, 1.45),
);
let model,
  dims,
  scale,
  quote,
  rotation = new T.Quaternion(),
  offset = new T.Vector3(),
  axis = "XYZ",
  playing = false;
const draw = () => renderer.render(scene, camera);
controls.addEventListener("change", draw);
function frame(top = false) {
  const d = Math.max(...quote.dimensions, 1200);
  controls.target.set(0, quote.dimensions[2] / 2, 0);
  camera.position
    .copy(controls.target)
    .addScaledVector(
      (top
        ? new T.Vector3(0, 1, 0.0001)
        : new T.Vector3(0.58, 0.38, 1)
      ).normalize(),
      (d * 2.15) / Math.min(1, camera.aspect),
    );
  controls.update();
  draw();
}
new ResizeObserver(() => {
  camera.aspect = view.clientWidth / view.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(view.clientWidth, view.clientHeight, false);
  if (quote) frame();
}).observe(view);
function slice() {
  const f = +$("slice").value / 1000;
  clip.constant = quote.dimensions[2] * f + (f === 1 ? 0.01 : 0);
  $("progress").textContent = Math.round(f * 100) + "%";
  draw();
}
function update() {
  if (!model) return;
  for (const el of document.querySelectorAll("input[type=number]"))
    if (!el.checkValidity() || !el.value) return;
  for (const k in rates) rates[k] = +$("r" + k).value;
  const quantity = +$("qty").value;
  quote = estimate(
    dims,
    model.area,
    {
      ...DEFAULT_SETTINGS,
      height: +$("h").value,
      quantity,
      layer: +$("layer").value,
      wall: +$("wall").value,
      finish: $("finish").value,
    },
    rates,
  );
  scale = quote.scale;
  mesh.quaternion
    .setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
    .multiply(rotation);
  mesh.scale.setScalar(scale);
  mesh.position
    .copy(offset)
    .multiplyScalar(-scale)
    .applyAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
  mesh.position.y += quote.dimensions[2] / 2;
  $("slider").value = $("h").value;
  $("status").style.background = quote.fits ? "#dcf7ed" : "#ffe6ce";
  $("status").innerHTML =
    "<strong>" +
    quote.dimensions.map(Math.round).join(" × ") +
    " mm</strong><br>" +
    (quote.fits
      ? tr("✓ Dans le volume machine", "✓ Within build volume")
      : tr("Découpe indicative", "Estimated split") +
        " · " +
        quote.sections.join(" × ")) +
    "<br><small>1450 × 1110 × 1800 mm</small>";
  $("choices").replaceChildren();
  for (const row of placements(model.size, scale)) {
    const btn = document.createElement("button");
    btn.className = row.axis === axis ? "on" : "";
    btn.innerHTML =
      row.axis +
      "<br><small>" +
      row.parts +
      " × / " +
      Math.floor(row.maxHeight + 1e-8) +
      "</small>";
    btn.onclick = () => {
      const basis = row.order.map((i) => new T.Vector3().setComponent(i, 1));
      const matrix = new T.Matrix4().makeBasis(...basis).transpose();
      if (matrix.determinant() < 0)
        matrix.premultiply(new T.Matrix4().makeScale(-1, 1, 1));
      rotation.setFromRotationMatrix(matrix);
      offset.set(0, 0, 0);
      dims = row.dims;
      axis = row.axis;
      setHeight(scale * dims[2]);
    };
    $("choices").append(btn);
  }
  const { kg, hours, layers, total } = quote;
  $("stats").innerHTML = [
    [tr("Couches / pièce", "Layers / part"), layers],
    [tr("Gel total", "Total gel"), (kg * quantity).toFixed(2) + " kg"],
    [
      tr("Impression totale", "Total print time"),
      (hours * quantity).toFixed(1) + " h",
    ],
    [
      tr("Estimation HT", "Est. excl. tax"),
      Math.round(total).toLocaleString(en ? "en-GB" : "fr-FR") + " €",
    ],
  ]
    .map(
      ([l, v]) =>
        "<div><small>" + l + "</small><strong>" + v + "</strong></div>",
    )
    .join("");
  slice();
}
function setHeight(n) {
  $("h").value = +n.toFixed(7);
  update();
  frame();
}
$("h").step = "any";
$("h").min = "0.0000001";
$("h").removeAttribute("max");
$("fit").onclick = () =>
  setHeight(
    Math.floor(Math.min(...dims.map((n, i) => BED[i] / n)) * dims[2] * 1e5) /
      1e5,
  );
$("auto").onclick = () => {
  try {
    const result = optimizeOrientation(model, {
      ...DEFAULT_SETTINGS,
      height: model.size[2] * scale,
    });
    rotation.fromArray(result.rotation);
    const box = new T.Box3(),
      p = new T.Vector3(),
      a = model.geometry.attributes.position;
    for (let i = 0; i < a.count; i++)
      box.expandByPoint(p.fromBufferAttribute(a, i).applyQuaternion(rotation));
    box.getCenter(offset);
    dims = box.getSize(p).toArray();
    axis = "";
    setHeight(result.height);
  } catch (e) {
    $("error").textContent = e.message;
  }
};
$("slider").oninput = () => setHeight(+$("slider").value);
document
  .querySelectorAll("aside input[type=number], aside select")
  .forEach((el) => {
    el.required = true;
    el.oninput = update;
    el.onchange = () => {
      if (el.id === "h") frame();
    };
  });
$("tint").oninput = () => {
  mat.color.set($("tint").value);
  draw();
};
$("reset").onclick = () => frame();
$("top").onclick = () => frame(true);
$("wire").onclick = () => {
  mat.wireframe = !mat.wireframe;
  draw();
};
$("bed").onclick = () => {
  grid.visible = chamber.visible = !grid.visible;
  draw();
};
$("spin").onclick = () => (controls.autoRotate = !controls.autoRotate);
function pause() {
  playing = false;
  $("play").textContent = tr("▶ Simuler", "▶ Simulate");
}
$("slice").oninput = () => {
  pause();
  slice();
};
$("play").onclick = () => {
  if (playing) return pause();
  if (+$("slice").value === 1000) $("slice").value = 0;
  playing = true;
  $("play").textContent = "Ⅱ Pause";
};
let last = 0,
  fraction = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min(100, time - last);
  last = time;
  if (controls.autoRotate) controls.update(dt / 1000);
  if (playing) {
    fraction += dt / 10;
    $("slice").value = +$("slice").value + Math.floor(fraction);
    fraction %= 1;
    slice();
    if (+$("slice").value === 1000) pause();
  }
});
$("lang").onclick = () => {
  en = !en;
  document.documentElement.lang = en ? "en" : "fr";
  $("lang").textContent = en ? "FR" : "EN";
  document.querySelectorAll("[data-en]").forEach((el) => {
    el.dataset.fr ??= el.textContent;
    el.textContent = en ? el.dataset.en : el.dataset.fr;
  });
  pause();
  update();
};
$("pdf").onclick = () => {
  draw();
  window.print();
};
$("png").onclick = () => {
  draw();
  const a = document.createElement("a");
  a.href = renderer.domElement.toDataURL();
  a.download = "Forma.png";
  a.click();
};
let seq = 0;
async function load(file, title, height) {
  const id = ++seq;
  try {
    const next = await readModel(file);
    if (id !== seq) {
      next.geometry.dispose();
      return;
    }
    mesh.geometry.dispose();
    model = next;
    mesh.geometry = model.geometry;
    dims = model.size;
    rotation.identity();
    offset.set(0, 0, 0);
    axis = "XYZ";
    $("name").textContent = title;
    $("error").textContent = "";
    pause();
    $("slice").value = 1000;
    if (title === file.name) $("demo").selectedIndex = -1;
    setHeight(height);
  } catch (e) {
    $("error").textContent = tr(
      e.message,
      "Invalid STL/OBJ or file too large (60 MB).",
    );
  }
}
function demo() {
  const j = $("demo").selectedIndex;
  const points = [];
  for (let k = 0; k <= 120; k++) {
    const t = k / 120;
    const r = [
      0.23 + 0.085 * Math.sin(2 * Math.PI * t) - 0.055 * Math.sin(Math.PI * t),
      0.26 + 0.07 * Math.cos(6 * Math.PI * t),
      0.15 + 0.22 * Math.sin(Math.PI * t) ** 0.7,
    ][j];
    points.push(new T.Vector2(r, t));
  }
  points.unshift(new T.Vector2(0, 0));
  points.push(new T.Vector2(0, 1));
  const geo = new T.LatheGeometry(points, 192);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      t = p.getY(i);
    const r = 1 + 0.115 * Math.sin(16 * Math.atan2(x, z) + t * [26, 0, -13][j]);
    p.setXYZ(i, x * r, t, z * r);
  }
  geo.rotateX(Math.PI / 2);
  const data = new STLExporter().parse(new T.Mesh(geo), { binary: true });
  load(new File([data], "demo.stl"), $("demo").value, 1500);
  geo.dispose();
}
$("demo").onchange = demo;
$("upload").onclick = () => $("file").click();
$("file").onchange = (e) => {
  const f = e.target.files[0];
  if (f) load(f, f.name, 1000);
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f) load(f, f.name, 1000);
};
demo();
