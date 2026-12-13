import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  Vector3,
} from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
export async function readModel(file: Blob & { name?: string }) {
  if (file.size > 60 * 1024 * 1024)
    throw new Error("Fichier trop volumineux : maximum 60 Mo.");
  let geometry: BufferGeometry;
  if (file.name?.toLowerCase().endsWith(".obj")) {
    const object = new OBJLoader().parse(await file.text());
    object.updateMatrixWorld(true);
    const vertices: number[] = [];
    object.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      const g = child.geometry.index
        ? child.geometry.toNonIndexed()
        : child.geometry.clone();
      g.applyMatrix4(child.matrixWorld);
      const p = g.getAttribute("position");
      for (let i = 0; i < p.count; i++)
        vertices.push(p.getX(i), p.getY(i), p.getZ(i));
      g.dispose();
    });
    geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  } else if (file.name?.toLowerCase().endsWith(".stl"))
    geometry = new STLLoader().parse(await file.arrayBuffer());
  else throw new Error("Choisissez un fichier STL ou OBJ.");
  const p = geometry.getAttribute("position");
  if (!p || p.count < 3 || p.count > 4500000) {
    geometry.dispose();
    throw new Error(
      "Maillage vide ou trop complexe (1,5 million de triangles maximum).",
    );
  }
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  let area = 0;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new Vector3()).toArray();
  if (![...size, area].every((n) => Number.isFinite(n) && n > 0)) {
    geometry.dispose();
    throw new Error("Le modèle doit être un volume 3D valide.");
  }
  geometry.center();
  geometry.computeVertexNormals();
  return { geometry, size, area, triangles: p.count / 3 };
}
export type Model = Awaited<ReturnType<typeof readModel>>;
