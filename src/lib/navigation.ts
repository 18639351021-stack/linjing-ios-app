import type { SurveyPoint } from '../types/data';

export const maps = { amap: '高德地图', baidu: '百度地图' };
export type MapProvider = keyof typeof maps;
type Destination = Pick<SurveyPoint, 'name' | 'lat' | 'lng'>;

// Both apps can receive WGS84. Never pass projected originalX/originalY or convert twice.
export function navigationUrl(provider: MapProvider, platform: string, point: Destination) {
  if (platform !== 'android' && platform !== 'ios') throw Error('请在手机应用中打开导航');
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)
    || Math.abs(point.lat) > 90 || Math.abs(point.lng) > 180) throw Error('该点的经纬度无效');
  const lat = point.lat.toFixed(7);
  const lng = point.lng.toFixed(7);
  const name = encodeURIComponent(point.name.trim() || '目的地');
  if (provider === 'amap') {
    const scheme = platform === 'ios' ? 'iosamap' : 'androidamap';
    return scheme + '://navi?sourceApplication=linjing&poiname=' + name
      + '&lat=' + lat + '&lon=' + lng + '&dev=1&style=0';
  }
  const source = platform === 'ios' ? 'ios.linjing.docai' : 'andr.linjing.docai';
  return 'baidumap://map/navi?location=' + lat + ',' + lng
    + '&coord_type=wgs84&query=' + name + '&src=' + source;
}
