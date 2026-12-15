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
  assert.equal(amap.protocol, platform === 'ios' ? 'iosamap:' : 'androidamap:');
  assert.equal(amap.host, 'navi');
  assert.equal(amap.searchParams.get('lat'), '35.0123457');
  assert.equal(amap.searchParams.get('lon'), '115.7654321');
  assert.equal(amap.searchParams.get('dev'), '1');
  assert.equal(amap.searchParams.get('poiname'), point.name);
  const baidu = new URL(navigationUrl('baidu', platform, point));
  assert.equal(baidu.protocol, 'baidumap:');
  assert.equal(baidu.host + baidu.pathname, 'map/navi');
  assert.equal(baidu.searchParams.get('location'), '35.0123457,115.7654321');
  assert.equal(baidu.searchParams.get('coord_type'), 'wgs84');
  assert.equal(baidu.searchParams.get('query'), point.name);
  assert.equal(baidu.searchParams.get('src'), platform === 'ios' ? 'ios.linjing.docai' : 'andr.linjing.docai');
}
for (const bad of [{lat:NaN},{lng:181},{lat:-91},{lng:null}]) {
  assert.throws(() => navigationUrl('amap', 'android', { ...point, ...bad }));
}
assert.throws(() => navigationUrl('baidu', 'web', point));
console.log('PASS: Android and iOS navigation URLs, destination, WGS84, encoding, invalid coordinates');
