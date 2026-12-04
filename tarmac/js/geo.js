// Shared geometry helpers: local projection, web-mercator tile math, sun position.

export const EARTH_R = 6371008.8;
export const DEG = Math.PI / 180;
export const FT = 0.3048;
export const KT = 0.514444;
export const NM = 1852;

// Flat local frame centred on the airport: +x east, +y up, +z south (metres).
// The server uses the same formula for OpenStreetMap coordinates.
export class Projection {
  constructor(lat0, lon0) {
    this.lat0 = lat0;
    this.lon0 = lon0;
    this.kx = EARTH_R * Math.cos(lat0 * DEG) * DEG;
    this.kz = EARTH_R * DEG;
  }
  x(lon) { return (lon - this.lon0) * this.kx; }
  z(lat) { return -(lat - this.lat0) * this.kz; }
  lon(x) { return this.lon0 + x / this.kx; }
  lat(z) { return this.lat0 - z / this.kz; }
}

export const tileX = (lon, z) => (lon + 180) / 360 * 2 ** z;
export const tileY = (lat, z) => (1 - Math.asinh(Math.tan(lat * DEG)) / Math.PI) / 2 * 2 ** z;
export const tileLon = (x, z) => x / 2 ** z * 360 - 180;
export const tileLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) / DEG;

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// Signed shortest difference b - a, in radians.
export function angleDiff(a, b) {
  let d = (b - a) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI;
  if (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
export const lerpAngle = (a, b, t) => a + angleDiff(a, b) * t;

// Sun azimuth (clockwise from north) and elevation, radians. Accurate to a fraction of a degree.
export function sunPosition(dateMs, lat, lon) {
  const d = dateMs / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * DEG;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * DEG;
  const e = (23.439 - 0.00000036 * d) * DEG;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = (18.697374558 + 24.06570982441908 * d) % 24;
  const H = (gmst * 15 + lon) * DEG - ra;
  const la = lat * DEG;
  const el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { az: (az + 2 * Math.PI) % (2 * Math.PI), el };
}
