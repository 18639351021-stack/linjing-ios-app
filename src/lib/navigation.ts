import type { SurveyPoint } from '../types/data';

export const maps = { amap: '高德地图', baidu: '百度地图' };
export type MapProvider = keyof typeof maps;
type Destination = Pick<SurveyPoint, 'name' | 'lat' | 'lng'>;

// Both apps can receive WGS84. Never pass projected originalX/originalY or convert twice.
export function navigationUrl(provider: MapProvider, platform: string, point: Destination) {
  if (platform !== 'android' && platform !== 'ios') throw Error('请在手机应用中规划路线');
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)
    || Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) throw Error('该点的经纬度无效');
  const lat = point.lat.toFixed(7);
  const lng = point.lng.toFixed(7);
  const name = point.name.trim() || '目的地';
  // Open route planners. Driving is the initial tab only, never start guidance.
  if (provider === 'amap') {
    const planner = platform === 'ios' ? 'iosamap://path' : 'amapuri://route/plan/';
    return planner + '?sourceApplication=linjing&dlat=' + lat + '&dlon=' + lng
      + '&dname=' + encodeURIComponent(name) + '&dev=1&t=0';
  }
  const source = platform === 'ios' ? 'ios.linjing.docai' : 'andr.linjing.docai';
  // Baidu parses the pipe inside the decoded destination as a field separator.
  const destination = 'name:' + name.split('|').join('｜') + '|latlng:' + lat + ',' + lng;
  return 'baidumap://map/direction?origin=' + encodeURIComponent('我的位置')
    + '&destination=' + encodeURIComponent(destination)
    + '&coord_type=wgs84&mode=driving&src=' + source;
}
