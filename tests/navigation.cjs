const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const bundle = buildSync({
  entryPoints: ['src/lib/navigation.ts'], write: false, bundle: true, platform: 'node', format: 'cjs'
});
const api = {};
new Function('module', bundle.outputFiles[0].text)(api);
const { navigationUrl } = api.exports;
const point = { name: '示例 1#井 & 东侧+A/2', lat: 35.01234567, lng: 115.7654321, originalX: 1, originalY: 2 };
for (const platform of ['android', 'ios']) {
  const amap = new URL(navigationUrl('amap', platform, point));
  assert.equal(amap.protocol, platform === 'ios' ? 'iosamap:' : 'amapuri:');
  assert.equal(amap.host + amap.pathname, platform === 'ios' ? 'path' : 'route/plan/');
  assert.equal(amap.searchParams.get('t'), '0');
  assert(!amap.searchParams.has('slat') && !amap.searchParams.has('slon'));
  assert.equal(amap.searchParams.get('dlat'), '35.0123457');
  assert.equal(amap.searchParams.get('dlon'), '115.7654321');
  assert.equal(amap.searchParams.get('dev'), '1');
  assert.equal(amap.searchParams.get('dname'), point.name);
  const baidu = new URL(navigationUrl('baidu', platform, point));
  assert.equal(baidu.protocol, 'baidumap:');
  assert.equal(baidu.host + baidu.pathname, 'map/direction');
  assert.equal(baidu.searchParams.get('origin'), '我的位置');
  assert.equal(baidu.searchParams.get('mode'), 'driving');
  assert.equal(baidu.searchParams.get('destination'), 'name:' + point.name + '|latlng:35.0123457,115.7654321');
  assert.equal(baidu.searchParams.get('coord_type'), 'wgs84');
  const tricky = new URL(navigationUrl('baidu', platform, {...point, name:'南|井&mode=navigation'}));
  assert.equal(tricky.searchParams.get('destination'), 'name:南｜井&mode=navigation|latlng:35.0123457,115.7654321');
  assert.deepEqual(tricky.searchParams.getAll('mode'), ['driving']);
  assert.equal(new URL(navigationUrl('amap', platform, {...point, name:' '})).searchParams.get('dname'), '目的地');
  assert.equal(baidu.searchParams.get('src'), platform === 'ios' ? 'ios.linjing.docai' : 'andr.linjing.docai');
}
for (const bad of [{lat:NaN},{lng:181},{lat:-91},{lng:null}]) {
  assert.throws(() => navigationUrl('amap', 'android', { ...point, ...bad }));
}
assert.throws(() => navigationUrl('baidu', 'web', point));
console.log('PASS: Android and iOS route planner URLs, destination, WGS84, encoding, invalid coordinates');
