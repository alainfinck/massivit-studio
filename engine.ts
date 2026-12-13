// Machine specifications: Massivit GDP brochure (2023), Massivit 1800 column.
export const BED = [1450, 1110, 1800] as const;
export type Settings = {
  height: number;
  layer: number;
  wall: number;
  quantity: number;
  finish: "raw" | "primer" | "paint";
  orientation: "z" | "x" | "y";
  rotation?: [number, number, number, number];
  unit: number;
};
export type Rates = {
  gel: number;
  density: number;
  machine: number;
  setup: number;
  finish: number;
  speed: number;
};
// Simulation assumptions, NOT a published commercial price list or guaranteed machine throughput.
export const DEFAULT_RATES: Rates = {
  gel: 45,
  density: 1.1,
  machine: 35,
  setup: 90,
  finish: 65,
  speed: 150,
};
export const DEFAULT_SETTINGS: Settings = {
  height: 1000,
  layer: 1.3,
  wall: 3,
  quantity: 1,
  finish: "raw",
  orientation: "z",
  unit: 1,
};
export function estimate(size: number[], area: number, s: Settings, r: Rates) {
  if (
    [
      ...size,
      area,
      s.height,
      s.wall,
      s.quantity,
      s.layer,
      r.gel,
      r.density,
      r.machine,
      r.setup,
      r.finish,
      r.speed,
    ].some((n) => !Number.isFinite(n) || n <= 0)
  )
    throw new Error("Valeurs positives requises.");
  const oriented =
    s.orientation === "x"
      ? [size[2], size[1], size[0]]
      : s.orientation === "y"
        ? [size[0], size[2], size[1]]
        : size;
  const scale = s.height / oriented[2];
  const dimensions = oriented.map((n) => n * scale);
  const surface = (area * scale ** 2) / 1e6;
  const kg = surface * s.wall * r.density * 1.15;
  const hours = (area * scale ** 2) / s.layer / r.speed / 3600;
  const material = kg * r.gel;
  const printing = hours * r.machine;
  const finishing =
    surface *
    r.finish *
    (s.finish === "raw" ? 0 : s.finish === "primer" ? 1 : 2);
  const sections = dimensions.map((n, i) =>
    Math.max(1, Math.ceil(n / BED[i] - 1e-10)),
  );
  return {
    dimensions,
    scale,
    surface,
    kg,
    hours,
    layers: Math.ceil(s.height / s.layer),
    material,
    printing,
    finishing,
    total: r.setup + (material + printing + finishing) * s.quantity,
    sections,
    fits: dimensions.every((n, i) => n <= BED[i] + 1e-8),
    parts: sections.reduce((a, b) => a * b, 1),
  };
}
export function placements(size: number[], scale: number) {
  return ["XYZ", "YXZ", "XZY", "ZXY", "YZX", "ZYX"].map((axis) => {
    const order = Array.from(axis, (c) => "XYZ".indexOf(c));
    const dims = order.map((i) => size[i]);
    const max = Math.min(...dims.map((n, i) => BED[i] / n));
    return {
      axis,
      order,
      dims,
      maxHeight: dims[2] * max,
      parts: dims.reduce(
        (p, n, i) => p * Math.max(1, Math.ceil((n * scale) / BED[i] - 1e-10)),
        1,
      ),
    };
  });
}
