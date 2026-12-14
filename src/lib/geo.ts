import proj4 from 'proj4';
import type { SurveyPoint } from '../types/data';

const wgs84 = 'EPSG:4326';
// Projection definitions from desktop 4.0.1. originalX is easting (Y), originalY is northing (X).
export const systems: Record<string, { proj: string; name: string }> = {
  beijing54_6d_13: { proj: '+proj=tmerc +lat_0=0 +lon_0=75 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (13带 75°E)' },
  beijing54_6d_14: { proj: '+proj=tmerc +lat_0=0 +lon_0=81 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (14带 81°E)' },
  beijing54_6d_15: { proj: '+proj=tmerc +lat_0=0 +lon_0=87 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (15带 87°E)' },
  beijing54_6d_16: { proj: '+proj=tmerc +lat_0=0 +lon_0=93 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (16带 93°E)' },
  beijing54_6d_17: { proj: '+proj=tmerc +lat_0=0 +lon_0=99 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (17带 99°E)' },
  beijing54_6d_18: { proj: '+proj=tmerc +lat_0=0 +lon_0=105 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (18带 105°E)' },
  beijing54_6d_19: { proj: '+proj=tmerc +lat_0=0 +lon_0=111 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (19带 111°E)' },
  beijing54_6d_20: { proj: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (20带 117°E)' },
  beijing54_6d_21: { proj: '+proj=tmerc +lat_0=0 +lon_0=123 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (21带 123°E)' },
  beijing54_6d_22: { proj: '+proj=tmerc +lat_0=0 +lon_0=129 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (22带 129°E)' },
  beijing54_6d_23: { proj: '+proj=tmerc +lat_0=0 +lon_0=135 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 6度带 (23带 135°E)' },
  beijing54_3d_36: { proj: '+proj=tmerc +lat_0=0 +lon_0=108 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 3度带 (36带 108°E)' },
  beijing54_3d_37: { proj: '+proj=tmerc +lat_0=0 +lon_0=111 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 3度带 (37带 111°E)' },
  beijing54_3d_38: { proj: '+proj=tmerc +lat_0=0 +lon_0=114 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 3度带 (38带 114°E)' },
  beijing54_3d_39: { proj: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 3度带 (39带 117°E)' },
  beijing54_3d_40: { proj: '+proj=tmerc +lat_0=0 +lon_0=120 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 3度带 (40带 120°E)' },
  beijing54_3d_41: { proj: '+proj=tmerc +lat_0=0 +lon_0=123 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 3度带 (41带 123°E)' },
  beijing54_3d_42: { proj: '+proj=tmerc +lat_0=0 +lon_0=126 +k=1 +x_0=500000 +y_0=0 +ellps=krass +towgs84=15.8,-154.4,-82.3,0,0,0,0 +units=m +no_defs', name: '北京54 / 3度带 (42带 126°E)' },
  xian80_6d_19: { proj: '+proj=tmerc +lat_0=0 +lon_0=111 +k=1 +x_0=500000 +y_0=0 +ellps=IAU76 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: '西安80 / 6度带 (19带 111°E)' },
  xian80_6d_20: { proj: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=500000 +y_0=0 +ellps=IAU76 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: '西安80 / 6度带 (20带 117°E)' },
  xian80_6d_21: { proj: '+proj=tmerc +lat_0=0 +lon_0=123 +k=1 +x_0=500000 +y_0=0 +ellps=IAU76 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: '西安80 / 6度带 (21带 123°E)' },
  xian80_3d_38: { proj: '+proj=tmerc +lat_0=0 +lon_0=114 +k=1 +x_0=500000 +y_0=0 +ellps=IAU76 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: '西安80 / 3度带 (38带 114°E)' },
  xian80_3d_39: { proj: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=500000 +y_0=0 +ellps=IAU76 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: '西安80 / 3度带 (39带 117°E)' },
  xian80_3d_40: { proj: '+proj=tmerc +lat_0=0 +lon_0=120 +k=1 +x_0=500000 +y_0=0 +ellps=IAU76 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: '西安80 / 3度带 (40带 120°E)' },
  cgcs2000_6d_20: { proj: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: 'CGCS2000 / 6度带 (20带 117°E)' },
  cgcs2000_6d_21: { proj: '+proj=tmerc +lat_0=0 +lon_0=123 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: 'CGCS2000 / 6度带 (21带 123°E)' },
  cgcs2000_3d_39: { proj: '+proj=tmerc +lat_0=0 +lon_0=117 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: 'CGCS2000 / 3度带 (39带 117°E)' },
  cgcs2000_3d_40: { proj: '+proj=tmerc +lat_0=0 +lon_0=120 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs', name: 'CGCS2000 / 3度带 (40带 120°E)' },
  wgs84_utm_48: { proj: '+proj=utm +zone=48 +datum=WGS84 +units=m +no_defs', name: 'WGS84 / UTM 48带 (102°-108°E)' },
  wgs84_utm_49: { proj: '+proj=utm +zone=49 +datum=WGS84 +units=m +no_defs', name: 'WGS84 / UTM 49带 (108°-114°E)' },
  wgs84_utm_50: { proj: '+proj=utm +zone=50 +datum=WGS84 +units=m +no_defs', name: 'WGS84 / UTM 50带 (114°-120°E)' },
  wgs84: { proj: '+proj=longlat +datum=WGS84 +no_defs', name: 'WGS84 / 经纬度' }
};
export const defaultSystem = 'beijing54_6d_20';

export function systemName(system = defaultSystem) {
  return Object.hasOwnProperty.call(systems, system) ? systems[system].name : '未知坐标系 ' + system;
}

export function normalizeEasting(x: number, system = defaultSystem) {
  const zone = Math.floor(Math.abs(x) / 1000000);
  const stripped = Math.abs(x) % 1000000;
  if (zone < 10 || stripped < 100000 || stripped > 900000) return { x, system };
  const band = zone < 36 ? '6d' : '3d';
  for (const family of [system.split('_')[0], 'beijing54', 'xian80', 'cgcs2000']) {
    const candidate = [family, band, zone].join('_');
    if (systems[candidate]) return { x: Math.sign(x) * stripped, system: candidate };
  }
  throw Error('无法识别横坐标带号，请核对输入');
}

export function gaussToLngLat(x: number, y: number, system = defaultSystem) {
  const [lng, lat] = proj4(systems[system].proj, wgs84, [x, y]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lng) > 180 || Math.abs(lat) > 90)
    throw Error('坐标超出范围，请检查坐标系和输入顺序');
  return { lng, lat };
}

export function lngLatToGauss(lng: number, lat: number, system = defaultSystem) {
  const [x, y] = proj4(wgs84, systems[system].proj, [lng, lat]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw Error('无法换算，请切换坐标系');
  return { x, y };
}

export function distanceKm(a: Pick<SurveyPoint, 'lat' | 'lng'>, b: Pick<SurveyPoint, 'lat' | 'lng'>): number {
  const radius = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}

export function bearingDeg(a: Pick<SurveyPoint, 'lat' | 'lng'>, b: Pick<SurveyPoint, 'lat' | 'lng'>): number {
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function directionName(bearing: number): string {
  const names = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  return names[Math.round(bearing / 45) % 8];
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}
