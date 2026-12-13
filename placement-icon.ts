// Orthographic view of the part envelope. Keep narrow faces legible even for sheets.
export function placementIcon(axis: string, dims: number[]) {
  const max = Math.max(...dims);
  const [width, depth, height] = dims.map((n) => 16 + (14 * n) / max);
  const x = 36 + (width - depth) / 2;
  const y = 33 + (height - (width + depth) * 0.46) / 2;
  const colors = { X: "#56e9ec", Y: "#b9a2ff", Z: "#c5f660" };
  function face(letter: string, points: number[][]) {
    const [cx, cy] = [0, 1].map(
      (i) => points.reduce((sum, p) => sum + p[i], 0) / 4,
    );
    return `<polygon points="${points.join(" ")}" fill="${colors[letter]}"/>
      <text x="${cx}" y="${cy + 3.5}" text-anchor="middle" fill="#141724" stroke="none" font-size="11" font-weight="800">${letter}</text>`;
  }
  const front = [x, y],
    left = [x - width, y - width * 0.46],
    right = [x + depth, y - depth * 0.46];
  const down = ([a, b]: number[]) => [a, b + height];
  return `<svg viewBox="0 0 72 66" aria-hidden="true" stroke="#131520" stroke-width="1.5" stroke-linejoin="round">
    ${face(axis[0], [front, left, down(left), down(front)])}
    ${face(axis[1], [front, right, down(right), down(front)])}
    ${face(axis[2], [front, left, [left[0] + depth, left[1] - depth * 0.46], right])}
  </svg>`;
}
