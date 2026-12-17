import { previewSupports } from "./supports";
import { setupOrders } from "./orders";
import { placementIcon } from "./placement-icon";
import hello from "./massi.webp";
import search from "./massi-search.webp";
import { setupMassi } from "./massi";
import QRCode from "qrcode";
import { machine, object } from "./showcase";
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
const orbitSpeed = 0.45; // ~40° across the front during the 15 s demo.
controls.autoRotateSpeed = orbitSpeed;
const chamber = new T.LineSegments(
  new T.EdgesGeometry(new T.BoxGeometry(1450, 1800, 1110)),
  new T.LineBasicMaterial({
    color: 0x91cfdf,
    transparent: true,
    opacity: 0.46,
  }),
);
chamber.position.y = 900;
const grid = new T.GridHelper(1450, 20, 0x49e6e9, 0x605782);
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
const renderSupports = previewSupports(scene, mesh, clip);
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
const rig = machine(),
  split = new T.Group(),
  copies = new T.Group();
scene.add(rig.root, split, copies);
const shift = new T.Vector3();
let doorsOpen = true,
  spread = false,
  current = mesh,
  originalHeight = 0;
const draw = () => renderer.render(scene, camera);
controls.addEventListener("change", () => {
  if (!playing) draw();
});
function frame(top = false) {
  const d =
    Math.max(
      copies.children.length ? 1800 : 0,
      ...quote.dimensions,
      rig.root.visible ? 2150 : 1200,
    ) * (spread ? 1.26 : 1);
  const machineView = rig.root.visible && !top;
  controls.target.set(
    0,
    rig.root.visible ? 940 : quote.dimensions[2] / 2,
    machineView ? 350 : 0,
  );
  camera.position
    .copy(controls.target)
    .addScaledVector(
      (top
        ? new T.Vector3(0, 1, 0.0001)
        : machineView
          ? new T.Vector3(0.37, 0.12, 1)
          : new T.Vector3(0.58, 0.38, 1)
      ).normalize(),
      machineView
        ? Math.max(5050, d * 2.15, 5500 / camera.aspect)
        : (d * 2.15) / Math.min(1, camera.aspect),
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
function helixRadius(t: number) {
  return (
    0.23 + 0.085 * Math.sin(2 * Math.PI * t) - 0.055 * Math.sin(Math.PI * t)
  );
}
function helixFlute(t: number, angle: number) {
  return 1 + 0.115 * Math.sin(16 * angle + 26 * t);
}
function slice() {
  const f = +$("slice").value / 1000;
  // Follow the same fluted profile as Helix 01, using the left nozzle.
  const helix = $("demo").selectedIndex === 0 && axis === "XYZ";
  const angle = Math.PI / 2 - f * Math.PI * 10;
  const radius = quote.dimensions[2] * helixRadius(f) * helixFlute(f, angle);
  const x = helix
    ? mesh.position.x + radius * Math.cos(angle)
    : Math.sin(f * 160) * Math.min(590, quote.dimensions[0] * 0.4);
  const z = helix
    ? mesh.position.z + radius * Math.sin(angle)
    : Math.sin(f * 45) * Math.min(420, quote.dimensions[1] * 0.35);
  rig.head.position.y = Math.min(
    1735,
    quote.dimensions[2] * f + (f === 1 ? 52 : 0),
  );
  rig.gantry.position.z = T.MathUtils.clamp(z, -540, 540);
  rig.carriage.position.x = T.MathUtils.clamp(x + 56, -660, 660);
  rig.head.visible = !spread && quote.dimensions[2] * f <= 1735;
  rig.contact.visible = f < 1;
  clip.constant = quote.dimensions[2] * f + (f === 1 ? 0.01 : 0);
  $("progress").textContent = Math.round(f * 100) + "%";
  draw();
}
function amount(value: number) {
  return value.toLocaleString(en ? "en-GB" : "fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
function update() {
  if (!model) return;
  for (const el of document.querySelectorAll("aside input[type=number]"))
    if (!el.checkValidity() || !el.value) return;
  for (const k in rates) rates[k] = +$("r" + k).value;
  const quantity = +$("qty").value;
  const height = +$("h").value;
  scale = height / dims[2];
  mesh.quaternion
    .setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
    .multiply(rotation);
  mesh.scale.setScalar(scale);
  mesh.position
    .copy(offset)
    .multiplyScalar(-scale)
    .applyAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
  mesh.position.add(shift);
  mesh.position.y += height / 2;
  const posts = renderSupports(
    $("supports").classList.contains("on"),
    +$("supportDensity").value,
    spread,
  );
  quote = estimate(
    dims,
    model.area,
    {
      ...DEFAULT_SETTINGS,
      height,
      quantity,
      layer: +$("layer").value,
      wall: +$("wall").value,
      finish: $("finish").value,
    },
    rates,
    posts === "complex" ? undefined : posts,
  );
  $("supportPanel").hidden = !posts;
  $("supportCount").textContent =
    posts === "complex"
      ? tr("Maillage trop complexe", "Mesh too complex")
      : !posts?.count
        ? tr("Aucun appui détecté", "No support points detected")
        : tr("Appuis par pièce · ", "Posts per part · ") +
          posts.count +
          (spread ? tr(" (masqués)", " (hidden)") : "");
  $("supportBreakdown").textContent = supportSummary(posts, quantity);

  $("slider").value = $("h").value;
  $("status").classList.toggle("outside", !quote.fits);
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
    const maxHeight = Math.floor(row.maxHeight + 1e-8);
    const description =
      row.axis +
      " · " +
      tr(
        "Axe vertical " +
          row.axis[2] +
          " · Sections estimées " +
          row.parts +
          " · Hauteur maxi ",
        "Vertical axis " +
          row.axis[2] +
          " · Estimated sections " +
          row.parts +
          " · Max height ",
      ) +
      maxHeight +
      " mm";
    btn.title = description;
    btn.setAttribute("aria-label", description);
    btn.setAttribute("aria-pressed", String(row.axis === axis));
    btn.innerHTML =
      placementIcon(row.axis, row.dims) +
      "<small>" +
      row.parts +
      " × / " +
      maxHeight +
      " mm</small>";
    btn.onclick = () => {
      const basis = row.order.map((i) => new T.Vector3().setComponent(i, 1));
      const matrix = new T.Matrix4().makeBasis(...basis).transpose();
      if (matrix.determinant() < 0)
        matrix.premultiply(new T.Matrix4().makeScale(-1, 1, 1));
      rotation.setFromRotationMatrix(matrix);
      offset.set(0, 0, 0);
      dims = row.dims;
      axis = row.axis;
      const focused = document.activeElement === btn;
      setHeight(scale * dims[2]);
      if (focused)
        $("choices").querySelector(".on")?.focus({ preventScroll: true });
    };
    $("choices").append(btn);
  }
  const { kg, hours, layers, total } = quote;
  $("stats").innerHTML = [
    [tr("Couches / pièce", "Layers / part"), layers],
    [tr("Gel total", "Total gel"), amount(kg * quantity) + " kg"],
    [
      tr("Impression totale", "Total print time"),
      amount(hours * quantity) + " h",
    ],
    [tr("Estimation HT", "Est. excl. tax"), amount(total) + " €"],
  ]
    .map(
      ([l, v]) =>
        "<div><small>" + l + "</small><strong>" + v + "</strong></div>",
    )
    .join("");
  refresh();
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
    $("error").textContent = tr(
      e.message,
      "No flat face detected. Choose an orientation manually.",
    );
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
  $("surface").selectedIndex = 0;
  $("surface").oninput();
  draw();
};
$("reset").onclick = () => frame();
$("top").onclick = () => frame(true);
function setToggle(id: string, active: boolean) {
  $(id).classList.toggle("on", active);
  $(id).setAttribute("aria-pressed", String(active));
}
function syncMachine() {
  setToggle("machine", rig.root.visible);
  setToggle("door", rig.root.visible && doorsOpen);
}
syncMachine();
setToggle("wire", mat.wireframe);
setToggle("bed", chamber.visible);
setToggle("spin", controls.autoRotate);
setToggle("explode", spread);
setToggle("show", false);
$("wire").onclick = () => {
  mat.wireframe = !mat.wireframe;
  for (const item of [...copies.children, ...split.children]) {
    if (item instanceof T.Mesh) item.material.wireframe = mat.wireframe;
  }
  setToggle("wire", mat.wireframe);
  draw();
};
$("bed").onclick = () => {
  grid.visible = chamber.visible = !grid.visible;
  setToggle("bed", chamber.visible);
  draw();
};
let intro = false;
function spin(active: boolean) {
  controls.autoRotate = active;
  setToggle("spin", active);
}
function manualView() {
  intro = false;
  spin(false);
}
controls.addEventListener("start", manualView);
$("top").addEventListener("click", manualView);
$("reset").addEventListener("click", manualView);
$("spin").onclick = () => {
  intro = false;
  spin(!controls.autoRotate);
};
function pause() {
  playing = false;
  if (intro) spin(false);
  $("play").textContent = tr("▶ Simuler", "▶ Simulate");
}
$("slice").oninput = () => {
  pause();
  intro = false;
  slice();
};
$("play").onclick = () => {
  if (playing) return pause();
  if (spread) $("explode").click();
  if (+$("slice").value === 1000) $("slice").value = 0;
  if (intro) spin(true);
  playing = true;
  $("play").textContent = "Ⅱ Pause";
};
let last = 0,
  fraction = 0;
renderer.setAnimationLoop((time) => {
  const dt = Math.min(100, time - last);
  last = time;
  if (rig.root.visible) {
    const a = doorsOpen ? 1.92 : 0;
    if (Math.abs(rig.doors[0].rotation.y + a) > 0.001) {
      rig.doors[0].rotation.y +=
        (-a - rig.doors[0].rotation.y) * Math.min(1, dt / 150);
      rig.doors[1].rotation.y = -rig.doors[0].rotation.y;
      draw();
    }
  }
  if (controls.autoRotate) controls.update(dt / 1000);
  if (playing) {
    fraction += dt / (intro ? 15 : 10);
    $("slice").value = +$("slice").value + Math.floor(fraction);
    fraction %= 1;
    slice();
    if (+$("slice").value === 1000) {
      pause();
      intro = false;
    }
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
async function load(file, title, height, density = "") {
  const id = ++seq;
  try {
    const next = await readModel(file);
    if (id !== seq) {
      next.geometry.dispose();
      return;
    }
    resetPlate();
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
    intro = false;
    $("slice").value = 1000;
    if (title === file.name) $("demo").selectedIndex = -1;
    applySupportMode(density);
    originalHeight = next.size[2];
    setHeight(height || originalHeight);
    return true;
  } catch (e) {
    $("error").textContent = tr(
      e.message,
      "Invalid STL/OBJ or file too large (60 MB).",
    );
  }
}
function geometry(j) {
  if (j >= 3) return object(j);
  const points = [];
  for (let k = 0; k <= 120; k++) {
    const t = k / 120;
    const r = [
      helixRadius(t),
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
    const angle = Math.atan2(x, z);
    const r =
      j === 0
        ? helixFlute(t, angle)
        : 1 + 0.115 * Math.sin(16 * angle + t * [26, 0, -13][j]);
    p.setXYZ(i, x * r, t, z * r);
  }
  geo.rotateX(Math.PI / 2);
  return geo;
}
function applySupportMode(density: string) {
  const active = ["12", "22", "36"].includes(density);
  setToggle("supports", active);
  $("supportDensity").value = active ? density : "22";
}
async function demo(override?: string | null) {
  const option = $("demo").selectedOptions[0];
  const geo = geometry($("demo").selectedIndex);
  const data = new STLExporter().parse(new T.Mesh(geo), { binary: true });
  await load(
    new File([data], "demo.stl"),
    option.value,
    Number(option.dataset.height) || 1500,
    override ?? option.dataset.supports,
  );
  geo.dispose();
}
$("demo").onchange = () => demo();
$("upload").onclick = () => $("file").click();
const all = () => [mesh, ...copies.children] as T.Mesh[];
function select(m) {
  current = m;
  $("items").replaceChildren(
    ...all().map(
      (o, i) =>
        new Option(
          i + 1 + " · " + (o === mesh ? $("name").textContent : o.name),
          String(i),
        ),
    ),
  );
  $("items").selectedIndex = all().indexOf(m);
  $("mx").value = m.position.x;
  $("my").value = m.position.z;
  $("ms").value = m === mesh ? 100 : (m.scale.x / m.userData.base) * 100;
  for (const k of ["mx", "my", "ms", "turn", "remove"])
    $(k).disabled = m === mesh;
}
function resetPlate() {
  const owned = new Set(copies.children.map((c) => c.geometry));
  for (const g of owned) if (g !== mesh.geometry) g.dispose();
  copies.children.forEach((c) => c.material.dispose());
  copies.clear();
  shift.set(0, 0, 0);
  mesh.position.set(0, 0, 0);
  current = mesh;
  spread = false;
  setToggle("explode", false);
}
function addCopy(m, name) {
  const c = m.clone();
  c.material = m.material.clone();
  c.material.clippingPlanes = [];
  c.name = name;
  c.userData.base = c.scale.x;
  copies.add(c);
  select(c);
}
function arrange() {
  const before = mesh.position.clone();
  const objects = all(),
    boxes = objects.map((o) =>
      new T.Box3().setFromObject(o).getSize(new T.Vector3()),
    );
  let x = -720,
    z = -550,
    row = 0;
  for (let i = 0; i < objects.length; i++) {
    const o = objects[i],
      b = boxes[i];
    if (x + b.x > 725 && row) {
      x = -720;
      z += row + 10;
      row = 0;
    }
    const center = new T.Box3().setFromObject(o).getCenter(new T.Vector3());
    o.position.x += x + b.x / 2 - center.x;
    o.position.z += z + b.z / 2 - center.z;
    x += b.x + 10;
    row = Math.max(row, b.z);
  }
  if (objects.length === 1) {
    mesh.position.sub(shift);
  }
  shift.add(mesh.position.clone().sub(before));
  update();
  frame();
}
const ray = new T.Raycaster(),
  floor = new T.Plane(new T.Vector3(0, 1, 0), 0),
  grab = new T.Vector3();
let dragging = false;
function pointer(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(
    new T.Vector2(
      ((e.clientX - r.left) * 2) / r.width - 1,
      1 - ((e.clientY - r.top) * 2) / r.height,
    ),
    camera,
  );
  return ray.ray.intersectPlane(floor, new T.Vector3());
}
view.addEventListener(
  "pointerdown",
  (e) => {
    if (!copies.children.length || spread) return;
    const p = pointer(e),
      hit = ray.intersectObjects(copies.children)[0];
    if (!p || !hit) return;
    select(hit.object);
    grab.copy(current.position).sub(p);
    dragging = true;
    controls.enabled = false;
    view.setPointerCapture(e.pointerId);
  },
  true,
);
view.onpointermove = (e) => {
  if (!dragging) return;
  const p = pointer(e);
  if (!p) return;
  p.add(grab);
  $("mx").value = p.x;
  $("my").value = p.z;
  $("mx").oninput();
};
view.onlostpointercapture =
  view.onpointercancel =
  view.onpointerup =
    () => {
      dragging = false;
      controls.enabled = true;
    };
function supportSummary(posts, quantity: number) {
  if (posts === "complex")
    return tr(
      "Supports non chiffrés, totaux hors supports.",
      "Supports could not be estimated. Totals exclude them.",
    );
  if (!posts?.count) return "";
  const { kg, hours, cost } = quote.supports;
  const format = (value: number) => amount(value * quantity);
  return (
    tr("Dont supports pour le lot", "Batch supports included") +
    " · " +
    format(kg) +
    " kg · " +
    format(hours) +
    " h · " +
    format(cost) +
    " €"
  );
}
$("supports").onclick = () => {
  const enabled = !$("supports").classList.contains("on");
  setToggle("supports", enabled);
  if (enabled) {
    if (spread) $("explode").click();
    pause();
    $("slice").value = 1000;
  }
  update();
};
$("supportDensity").onchange = update;
function inspect() {
  let overlap = false,
    out = false;
  const boxes = all().map((o) => new T.Box3().setFromObject(o));
  boxes.forEach((b, i) => {
    if (
      b.min.x < -725.01 ||
      b.max.x > 725.01 ||
      b.min.z < -555.01 ||
      b.max.z > 555.01 ||
      b.max.y > 1800.01
    )
      out = true;
    if (boxes.slice(0, i).some((other) => other.intersectsBox(b)))
      overlap = true;
  });
  $("warn").textContent =
    [
      out ? tr("Hors volume", "Outside chamber") : "",
      overlap ? tr("Collision possible", "Possible collision") : "",
    ]
      .filter(Boolean)
      .join(" · ") || tr("✓ Encombrement compatible", "✓ Bounding boxes fit");
  draw();
}
$("items").oninput = null;
$("items").onchange = () => select(all()[$("items").selectedIndex]);
for (const id of ["mx", "my", "ms"])
  $(id).oninput = () => {
    current.position.x = +$("mx").value;
    current.position.z = +$("my").value;
    current.scale.setScalar((current.userData.base * $("ms").value) / 100);
    current.position.y -= new T.Box3().setFromObject(current).min.y;
    inspect();
  };
$("turn").onclick = () => {
  current.rotateOnWorldAxis(new T.Vector3(0, 1, 0), Math.PI / 2);
  inspect();
};
$("remove").onclick = () => {
  copies.remove(current);
  current.material.dispose();
  if (!all().some((m) => m.geometry === current.geometry))
    current.geometry.dispose();
  select(mesh);
  inspect();
};
$("copy").onclick = () => {
  if (spread) $("explode").click();
  addCopy(current, current.name || $("name").textContent);
  arrange();
};
$("pack").onclick = arrange;
$("clear").onclick = () => {
  resetPlate();
  update();
};
async function files(list) {
  const [first, ...rest] = Array.from(list) as File[];
  if (!first || !(await load(first, first.name, 0))) return;
  const id = seq;
  if (rest.length) $("build").open = true;
  for (const f of rest) {
    try {
      const item = await readModel(f);
      if (seq !== id) {
        item.geometry.dispose();
        return;
      }
      const m = new T.Mesh(item.geometry, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = item.size[2] / 2;
      addCopy(m, f.name);
    } catch (e) {
      $("error").textContent =
        f.name +
        " · " +
        tr(e.message, "Invalid STL/OBJ or file too large (60 MB).");
    }
  }
  if (rest.length) arrange();
}
$("file").onchange = (e) => {
  files(e.target.files);
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  files(e.dataTransfer.files);
};
function fragments() {
  split.children.forEach((c) => c.material.dispose());
  split.clear();
  setToggle("explode", spread);
  mesh.visible = !spread;
  if (!spread) return;
  const n = [quote.sections[0], quote.sections[2], quote.sections[1]];
  if (quote.fits) n[1] = 2;
  if (
    n.reduce((a, b) => a * b) > 36 ||
    model.triangles * n.reduce((a, b) => a * b) > 4000000
  ) {
    $("error").textContent = tr("Aperçu trop complexe", "Preview too complex");
    spread = false;
    setToggle("explode", false);
    mesh.visible = true;
    return;
  }
  const box = new T.Box3().setFromObject(mesh),
    size = box.getSize(new T.Vector3());
  for (let x = 0; x < n[0]; x++)
    for (let y = 0; y < n[1]; y++)
      for (let z = 0; z < n[2]; z++) {
        const m = mesh.clone();
        m.material = mat.clone();
        const planes = [];
        [x, y, z].forEach((v, i) => {
          const gap =
            (((v - (n[i] - 1) / 2) * size.getComponent(i)) / n[i]) * 0.22;
          m.position.setComponent(i, m.position.getComponent(i) + gap);
          const normal = new T.Vector3().setComponent(i, 1);
          const step = size.getComponent(i) / n[i],
            low = box.min.getComponent(i) + step * v + gap;
          planes.push(
            new T.Plane(normal, -low),
            new T.Plane(normal.clone().negate(), low + step),
          );
        });
        m.material.clippingPlanes = planes;
        m.visible = true;
        split.add(m);
      }
}
function refresh() {
  const profit = +$("sale").value - quote.total - +$("extra").value,
    saving = +$("alt").value - quote.total - +$("extra").value;
  $("profit").textContent =
    tr("Marge par lot ", "Batch margin ") +
    Math.round(profit) +
    " € · " +
    tr("Économie ", "Savings ") +
    Math.round(saving) +
    " € · " +
    (saving > 0
      ? Math.ceil(+$("invest").value / (saving * $("jobs").value)) +
        tr(" mois", " months")
      : tr("Pas de retour positif", "No positive return"));
  const best = placements(model.size, scale).sort(
    (a, b) => a.parts - b.parts,
  )[0];
  $("advice").textContent = spread
    ? tr(
        "Éclaté visuel · sans découpe du fichier",
        "Exploded preview · no file cuts",
      )
    : quote.fits
      ? tr("✓ Gabarit de la pièce compatible", "✓ Part fits build envelope")
      : best.parts < quote.parts
        ? tr("Orientation conseillée · ", "Suggested orientation · ") +
          best.axis
        : tr("Réduire la taille ou fractionner", "Scale down or split");
  fragments();
  select(current);
  inspect();
}
$("explode").onclick = () => {
  pause();
  spread = !spread;
  update();
  frame();
};
$("machine").onclick = () => {
  rig.root.visible = !rig.root.visible;
  syncMachine();
  frame();
};
$("door").onclick = () => {
  doorsOpen = !rig.root.visible || !doorsOpen;
  if (!rig.root.visible) $("machine").click();
  syncMachine();
};
$("surface").oninput = () => {
  const i = $("surface").selectedIndex;
  mat.color.set(
    [$("tint").value, "#c27d45", "#ffcc57", "#eeeef0", $("tint").value][i],
  );
  mat.roughness = [0.36, 0.31, 0.17, 0.89, 0.1][i];
  mat.metalness = [0.18, 0.52, 0.62, 0, 0.1][i];
  fragments();
  draw();
};
$("show").onclick = () => {
  const on = document.body.classList.toggle("show");
  setToggle("show", on);
  intro = false;
  spin(on);
  $("show").textContent = on ? "✕ Studio" : "Showroom";
  if (on) {
    window.scrollTo(0, 0);
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else if (document.fullscreenElement) document.exitFullscreen();
};
document.onfullscreenchange = () => {
  if (!document.fullscreenElement && document.body.classList.contains("show"))
    $("show").click();
};
function modal(gallery) {
  $("gallery").style.display = gallery ? "grid" : "none";
  $("sharing").hidden = gallery;
  $("heading").textContent = gallery
    ? tr("Bibliothèque", "Library")
    : tr("Partager", "Share");
  $("modal").showModal();
}
$("library").onclick = () => {
  modal(true);
  $("modal").scrollTop = 0;
  if ($("gallery").children.length) return;
  const preview = new T.WebGLRenderer({ alpha: true, antialias: true });
  preview.setSize(240, 200);
  const world = new T.Scene(),
    eye = new T.PerspectiveCamera(36, 1.2, 0.01, 100);
  eye.position.set(1, 0.68, 2);
  eye.lookAt(0, 0, 0);
  world.add(
    light.clone(),
    rim.clone(),
    new T.HemisphereLight(0xffffff, 0x637993, 1.45),
  );
  const m = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshStandardMaterial({ side: T.DoubleSide }),
  );
  m.rotation.x = -Math.PI / 2;
  world.add(m);
  const drawPosts = previewSupports(
    world,
    m,
    new T.Plane(new T.Vector3(0, -1, 0), 10),
  );
  const options = Array.from(($("demo") as HTMLSelectElement).options);
  options.sort(
    (a, b) => Number(!!b.dataset.supports) - Number(!!a.dataset.supports),
  );
  options.forEach((o) => {
    const j = o.index;
    const density = Number(o.dataset.supports) || 0;
    const g = geometry(j);
    g.center();
    g.computeBoundingSphere();
    m.geometry = g;
    m.material.color.setHex(
      density ? 0x15ced1 : [0x48cebc, 0xe6b079, 0x9abbf0][j % 3],
    );
    m.scale.setScalar(0.66 / g.boundingSphere.radius);
    m.position.y = g.boundingBox.max.z * m.scale.x;
    eye.position.set(1, 0.68 + m.position.y, 2);
    eye.lookAt(0, m.position.y, 0);
    drawPosts(!!density, density, false);
    preview.render(world, eye);
    const b = document.createElement("button"),
      img = new Image();
    img.src = preview.domElement.toDataURL();
    img.alt = "";
    b.append(img, o.text);
    if (density) {
      const badge = document.createElement("span");
      badge.className = "supportBadge";
      badge.textContent = "Supports";
      b.append(badge);
    }
    b.onclick = () => {
      $("modal").close();
      $("demo").selectedIndex = j;
      demo();
    };
    $("gallery").append(b);
    g.dispose();
  });
  m.material.dispose();
  world.traverse((node) => {
    if (node instanceof T.InstancedMesh) {
      node.geometry.dispose();
      node.material.dispose();
      node.dispose();
    }
  });
  preview.dispose();
};
const keys = ["h", "wall", "qty", "layer", "finish", "tint", "surface"];
$("share").onclick = () => {
  modal(false);
  const params = new URLSearchParams();
  const custom = $("demo").selectedIndex < 0;
  params.set("d", custom ? "0" : $("demo").selectedIndex);
  params.set("en", en ? "1" : "0");
  params.set("axis", axis);
  if (!custom && $("supports").classList.contains("on"))
    params.set("supports", $("supportDensity").value);
  else if (!custom && $("demo").selectedOptions[0]?.dataset.supports)
    params.set("supports", "0");
  keys.forEach((k) =>
    params.set(k, k === "surface" ? $("surface").selectedIndex : $(k).value),
  );
  const url = location.href.split("#")[0] + "#" + params;
  $("link").value = url;
  QRCode.toCanvas($("qr"), url, { width: 320 });
  $("notice").textContent =
    tr(
      "Pièce principale et réglages uniquement. Fichiers locaux, copies et orientation automatique exclus.",
      "Active part settings only. Local files, copies and auto orientation excluded.",
    ) +
    (custom
      ? tr(" Le destinataire verra Helix.", " Recipient will see Helix.")
      : "");
};
$("copyLink").onclick = async () => {
  $("link").select();
  try {
    await navigator.clipboard.writeText($("link").value);
    $("copyLink").textContent = "✓";
  } catch {
    document.execCommand("copy");
  }
};
async function start() {
  const params = new URLSearchParams(location.hash.slice(1));
  const j = Number(params.get("d"));
  if (Number.isInteger(j) && j >= 0 && j < $("demo").length)
    $("demo").selectedIndex = j;
  await demo(params.get("supports"));
  if (!params.has("d")) {
    if (welcome.open)
      await new Promise<void>((resolve) =>
        welcome.addEventListener("close", () => resolve(), { once: true }),
      );
    if (quote && seq === 1 && welcome.returnValue !== "import") {
      rig.root.visible = true;
      rig.doors[0].rotation.y = -1.92;
      rig.doors[1].rotation.y = 1.92;
      syncMachine();
      frame();
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        intro = true;
        $("play").click();
        slice();
      }
    }
    return;
  }

  const i = placements(model.size, scale).findIndex(
    (p) => p.axis === params.get("axis"),
  );
  if (i >= 0) $("choices").children[i].click();
  for (const key of keys) {
    const el = $(key),
      v = params.get(key),
      old = el.value;
    if (!v) continue;
    if (key === "surface") {
      if (/^[0-4]$/.test(v)) el.selectedIndex = +v;
      continue;
    }
    el.value = v;
    if (!el.value || !el.checkValidity() || (key === "h" && +v > 100000))
      el.value = old;
  }
  $("surface").oninput();
  update();
  frame();
}
function snapshot() {
  if (!model || !quote || document.querySelector("aside input:invalid")) return;
  return {
    quote,
    amount,
    supportNote: $("supportBreakdown").textContent,
    quantity: +$("qty").value,
    placements: placements(model.size, scale),
  };
}
setupMassi(snapshot);
setupOrders(snapshot);

const welcome = $("welcome");
const stage = welcome.querySelector(".stage");
const loader = $("massiLoading");
stage.append(loader);
loader.hidden = false;
const mascot = new Image();
const mascotImages = stage.querySelectorAll<SVGImageElement>(".welcomeMassi");
function mascotReady() {
  clearTimeout(loadLimit);
  mascotImages.forEach((image) => image.setAttribute("href", hello));
  stage.classList.add("ready");
  loader.hidden = true;
}
function mascotFallback() {
  clearTimeout(loadLimit);
  loader.classList.add("fallback");
  const message = loader.querySelector("span");
  if (message) message.textContent = document.documentElement.lang === "fr"
    ? "Impossible de charger Massi. Rechargez la page."
    : "Could not load Massi. Please reload the page.";
}
const loadLimit = window.setTimeout(mascotFallback, 8000);
mascot.onerror = mascotFallback;
mascot.onload = async () => {
  try { await mascot.decode(); } catch { /* The loaded image can still be displayed. */ }
  mascotReady();
};
mascot.src = hello;
$("massiTip").querySelector("img").src = search;
$("massiTip").onclick = () => $("askMassi").click();
$("home").onclick = () => welcome.showModal();
$("skipWelcome").onclick = $("enterStudio").onclick = () => welcome.close();
$("welcomeUpload").onclick = () => {
  welcome.close("import");
  $("upload").click();
};
$("welcomeAsk").onclick = () => {
  welcome.close();
  $("askMassi").click();
};
const shared = new URLSearchParams(location.hash.slice(1));
if (shared.get("en") !== "0") $("lang").click();
else document.documentElement.lang = "fr";
if (!shared.has("d")) welcome.showModal();
start();
