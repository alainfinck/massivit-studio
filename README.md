# Massivit Studio — Massivit 1800

Independent French / English concept for large-format printing. Open index.html directly in a modern WebGL 2 browser. Models stay local. Optional Massi chat uses OpenRouter. Twelve procedural objects are included. Pavilion, Bridge, Dome Lamp and Letter F open with orange preview supports enabled. The gallery uses the same sampling algorithm as the main scene. Drop STL or OBJ files in millimetres. Additional meshes can be dragged on the plate. Estimates and simulation cover the main object only. Sharing omits local meshes, copies and custom orientation. Machine geometry and motion are illustrative. Use PDF to open the browser print dialog.

## Development

Node 22, npm install, npm test, npm run build. Commit index.html with source changes. GitHub Pages serves main at /.

## Scope

Build volume from the original impression3D.xyz profile, 1450 × 1110 × 1800 mm. Source: [Massivit GDP brochure](https://www.massivit3d.com/wp-content/uploads/2023/05/Product-Brochure-%E2%80%93-Massivit-GDP_digital_version-accisble.pdf).
Orientation rows permute axes while preserving scale. Fit maximizes scale in the selected orientation. Contact search is a heuristic. Section counts are bounding-box subdivisions. Animation is a horizontal clipping plane. No toolpaths, actual mesh splitting, production supports, stability guarantee or printer control.

Cost assumptions are editable examples, not manufacturer pricing. Shell mass uses mesh area × thickness × density plus 15%. Print time uses area / layer height / speed. Setup is charged once. Primer and paint use one and two finishing passes respectively. Assembly and taxes excluded. Validate all results with the workshop.

Built with Three.js (see THREE-LICENSE.txt).

## Massi

The two mascot images are bundled into index.html. Local shortcuts read the active estimate without sending data. Free-form chat on GitHub Pages sends the last three AI exchanges and the typed question through the separate Vercel function to OpenRouter (free models only). No automatic model, file name or price uploads. Reload or clear to forget the conversation in the page. Availability and accuracy vary. Local shortcuts also work offline.

Deploy API changes separately from massi-service with vercel --prod. Configure OPENROUTER_API_KEY only in Vercel production. Origin filtering and a per-instance IP throttle are best effort, not authentication.

## Demo print network

The demo includes Fabeon in Illkirch and 34 fictional studios. Use the optional browser location or a starting location to sort by great-circle distance. The demo sends no order or location data to a studio. The map uses [Natural Earth land polygons at 1:110m](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson), projected to a 3600 × 1800 equirectangular SVG path in land.json.

The optional Supports tool samples the first surface above the plate on the main mesh, showing orange posts where the sampled underside lies within 35° of horizontal. This visual heuristic can miss narrow features, internal overhangs or collisions with copies. It is not a manufacturer threshold or a printable support file. Enabled posts count toward gel, machine hours and batch cost even when hidden in split view. Each is approximated by a circular frustum minus its bore, using the current wall thickness radially. The bore stops where the tip becomes solid. Gel includes 15% allowance. Support time uses deposited volume divided by wall width, layer height and speed. No extra finishing, setup, travel or support removal charges are added. These are simulation assumptions only. Validate in Massivit Smart.
