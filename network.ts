export type Point = [number, number];
export type Shop = [string, string, number, number];
// Demo studios, latitude then longitude.
export const fabeonIllkirch: Shop = ["Illkirch", "Fabéon", 48.52174, 7.742132];
export const shops: Shop[] = [
  ["Paris", "Atelier Seine", 48.86, 2.35],
  fabeonIllkirch,
  ["Lyon", "Rhône Form", 45.76, 4.84],
  ["London", "Thames Works", 51.51, -0.13],
  ["Berlin", "Spree Layers", 52.52, 13.4],
  ["Madrid", "Sol Forma", 40.42, -3.7],
  ["Milan", "Nodo Studio", 45.46, 9.19],
  ["Warsaw", "Vistula Lab", 52.23, 21.01],
  ["Stockholm", "Nord Form", 59.33, 18.07],
  ["Istanbul", "Bosphorus Print", 41, 28.98],
  ["Dubai", "Dune Objects", 25.2, 55.27],
  ["Casablanca", "Atlas Form", 33.57, -7.59],
  ["Cairo", "Nile Layers", 30.04, 31.24],
  ["Lagos", "Lagoon Print", 6.52, 3.38],
  ["Nairobi", "Rift Studio", -1.29, 36.82],
  ["Cape Town", "Cape Scale", -33.92, 18.42],
  ["Mumbai", "Monsoon Works", 19.08, 72.88],
  ["Singapore", "Strait Form", 1.35, 103.82],
  ["Shanghai", "Bund Lab", 31.23, 121.47],
  ["Tokyo", "Kumo Objects", 35.68, 139.69],
  ["Seoul", "Han Layers", 37.57, 126.98],
  ["Sydney", "Harbour Print", -33.87, 151.21],
  ["Perth", "West Coast Form", -31.95, 115.86],
  ["Auckland", "Pacific Works", -36.85, 174.76],
  ["Vancouver", "Cedar Layers", 49.28, -123.12],
  ["Los Angeles", "Sunset Form", 34.05, -118.24],
  ["Chicago", "Lakeside Lab", 41.88, -87.63],
  ["New York", "Hudson Objects", 40.71, -74.01],
  ["Montréal", "Atelier Boréal", 45.5, -73.57],
  ["Mexico City", "Valle Print", 19.43, -99.13],
  ["Miami", "Coral Studio", 25.76, -80.19],
  ["Bogotá", "Andes Form", 4.71, -74.07],
  ["Lima", "Costa Layers", -12.05, -77.04],
  ["São Paulo", "Forma Sul", -23.55, -46.63],
  ["Buenos Aires", "Plata Print", -34.6, -58.38],
];
export function distance([lat, lon]: Point, [, , y, x]: Shop) {
  const r = Math.PI / 180;
  const a =
    Math.sin(((y - lat) * r) / 2) ** 2 +
    Math.cos(lat * r) * Math.cos(y * r) * Math.sin(((x - lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, a)));
}
export function nearby(point?: Point) {
  return shops
    .map((shop, id) => ({
      shop,
      id,
      km: point ? distance(point, shop) : undefined,
    }))
    .sort((a, b) =>
      point ? a.km! - b.km! : a.shop[0].localeCompare(b.shop[0]),
    );
}
