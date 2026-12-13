# Massivit Studio — Massivit 1800

Independent French / English concept for large-format printing. Open index.html directly in a modern WebGL 2 browser. No external service, tracking or model upload. Nine procedural objects are included. Drop STL or OBJ files in millimetres. Additional meshes can be dragged on the plate. Estimates and simulation cover the main object only. Sharing omits local meshes, copies and custom orientation. Machine geometry and motion are illustrative. Use PDF to open the browser print dialog.

## Development

Node 22, npm install, npm test, npm run build. Commit index.html with source changes. GitHub Pages serves main at /.

## Scope

Build volume from the original impression3D.xyz profile, 1450 × 1110 × 1800 mm. Source: [Massivit GDP brochure](https://www.massivit3d.com/wp-content/uploads/2023/05/Product-Brochure-%E2%80%93-Massivit-GDP_digital_version-accisble.pdf).
Orientation rows permute axes while preserving scale. Fit maximizes scale in the selected orientation. Contact search is a heuristic. Section counts are bounding-box subdivisions. Animation is a horizontal clipping plane. No toolpaths, actual mesh splitting, supports, stability guarantee or printer control.

Cost assumptions are editable examples, not manufacturer pricing. Shell mass uses mesh area × thickness × density plus 15%. Print time uses area / layer height / speed. Setup is charged once. Primer and paint use one and two finishing passes respectively. Assembly and taxes excluded. Validate all results with the workshop.

Built with Three.js (see THREE-LICENSE.txt).
