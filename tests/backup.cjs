// Run with node tests/backup.cjs from the mobile project.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const bundle = buildSync({
  stdin: { contents: "export * from './src/lib/backup'; export * from './src/lib/geo';", resolveDir: process.cwd() },
  write: false, bundle: true, platform: 'node', format: 'cjs'
});
const api = {};
new Function('module', 'require', bundle.outputFiles[0].text)(api, require);
const { parseBackup, counts, serialize, restoreBackup, systems, normalizeEasting, lngLatToGauss, gaussToLngLat } = api.exports;
const read = value => parseBackup('\uFEFF' + JSON.stringify(value));
const point = { id: 12.125, name: 'Ａ井', groupId: 0, lat: '35', lng: '115', aliases: ['旧名'], documents: [{name:'报告.txt'}] };
const hole = { id: 4, name: '一号', lat: '35.01', lng: 115, pointId: 42, x: 350000, y: 3870000, distance: 42 };
const well = { point, folder: '12.125', holes: [hole, hole, { ...hole, name: '二号' }], files: [{ name: '报告.txt', size: 100 }] };
const input = { format: 'well-backup-v3', groups: [{id: 0, name: '现场'}], wells: [well], coordinateSystem: 'cgcs2000_3d_39' };
const result = read(input);
const { data } = result;
assert.deepEqual(counts(data), { groups: 1, points: 1, holes: 2, files: 1 });
assert.equal(data.points[0].groupId, 0);
assert.equal(data.points[0].lat, 35);
assert.equal(data.documents['12.125'][0].size, 100);
assert.equal(data.documents['12.125'][0].folder, '12.125');
assert.equal(result.duplicates, 1);
const saved = JSON.parse(serialize(data));
assert.equal(saved.bottomHoles[0].pointId, '12.125');
assert.equal(saved.bottomHoles[0].distance, undefined);
assert.notEqual(saved.bottomHoles[0].id, saved.bottomHoles[1].id);
assert.deepEqual(read(saved).data, data);
const hash = '1'.repeat(64);
const v2 = read({ ...input, format: 'well-backup-v2', wells: [{ ...well, folder: '井_A', files: [{name: '报告.txt', sha256: hash}] }] });
assert.equal(v2.data.points[0].documents[0].sha256, hash);
const old = read({ points: [point], bottomHoles: [hole, { ...hole, pointId: point.id }],
  documents: { '12.125': [{ name: '报告.txt', content: '真实文本' }] } });
assert.equal(old.skipped, 1);
assert.equal(old.data.points[0].holes.length, 1);
const local = { ...old.data, aiConfig: { apiKey: 'secret' }, coordinateSystem: 'wgs84' };
assert(!serialize(local).includes('secret'));
assert(serialize(local, true).includes('secret'));
const merged = restoreBackup(local, data, true);
assert.equal(merged.matched, 1);
assert.equal(merged.data.points[0].documents[0].content, '真实文本');
assert.equal(merged.data.points[0].holes.length, 2);
assert.equal(merged.data.coordinateSystem, 'wgs84');
assert.equal(restoreBackup(local, data, false).data.aiConfig.apiKey, 'secret');
assert.equal(restoreBackup(local, data, false).data.coordinateSystem, input.coordinateSystem);
const far = read({ ...input, wells: [{ ...well, point: { ...point, lat: 36 } }] }).data;
const appended = restoreBackup(data, far, true).data;
assert.equal(appended.points.length, 2);
assert.notEqual(appended.points[0].id, appended.points[1].id);
assert.deepEqual(JSON.parse(serialize(appended)).bottomHoles.map(h => h.pointId), appended.points.flatMap(p => [p.id,p.id]));
const near = read({ ...input, wells: [{ ...well, point: { ...point, name: 'a井', lat: 35.000005 } }] }).data;
assert.equal(restoreBackup(data, near, true).matched, 1);
const ambiguous = read({ points: [point, {...point,id:2}] }).data;
assert.equal(restoreBackup(ambiguous, data, true).matched, 0);
assert.equal(restoreBackup(data, ambiguous, true).matched, 0);
for (const bad of [{}, { ...input, format: 'well-backup-v4' }, { ...input, wells: [well, well] },
  ...[{ folder:'..' }, { files:[{name:'a',size:-1}] }, { holes:[{...hole,lat:91}] }, { point:{...point,lng:''} },
      { point:{...point,id:null} }, { files:[{ name:'../x', size: 1 }] }].map(delta => ({...input,wells:[{...well,...delta}]}))]) {
  assert.throws(() => read(bad));
}
assert.throws(() => parseBackup('{'));
assert.equal(Object.keys(systems).length, 32);
for (const [system, def] of Object.entries(systems)) {
  const lng = Number(def.proj.match(/lon_0=(\d+)/)?.[1]) || (system.startsWith('wgs84_utm') ? Number(system.slice(-2))*6-183 : 117);
  const { x, y } = lngLatToGauss(lng, 35, system);
  const back = gaussToLngLat(x, y, system);
  assert(Math.abs(back.lng-lng)<0.000001 && Math.abs(back.lat-35)<0.000001, system);
}
assert.deepEqual(normalizeEasting(39350000, 'cgcs2000_6d_20'), {x:350000,system:'cgcs2000_3d_39'});
console.log('PASS: v2, v3, legacy, round trip, isolation, merge, validation, projections');

// Optional integration test against the sibling desktop source. All writes stay in memory.
const desktop = '../软件/main.js';
if (fs.existsSync(desktop)) {
  const src = fs.readFileSync(desktop, 'utf8');
  const between = (start, end) => src.slice(src.indexOf('function '+start+'('), src.indexOf('function '+end+'('));
  const code = between('cleanUnmatchedBottomHoles','loadData') + between('validateBackupPointIds','normalizeAnalysisWellName')
    + between('backupLeaf','backupDigest') + between('writeQuickWellBackup','restoreWellBackup');
  let manifest;
  const factory = new Function('fs', 'checkedManagedPointDocsDir', 'scanPointDocumentsFromDisk', 'uploadsRootDir',
    code + '\nreturn { cleanUnmatchedBottomHoles, writeQuickWellBackup, readWellBackup };');
  const fixtures = [point];
  const backupDir = '../软件/backups';
  const sample = fs.readdirSync(backupDir).find(f => /^data-before-bottom-hole-cleanup.*\.json$/.test(f));
  const original = sample ? JSON.parse(fs.readFileSync(path.join(backupDir,sample),'utf8')) : {points:fixtures,groups:input.groups,bottomHoles:[]};
  const index = new Map(original.points.map(p=>[p.id,p.documents||[]]));
  const pc = factory({writeFileSync:(_,s)=>{manifest=s}, renameSync:()=>{}, existsSync:()=>false}, ()=>{},
    id => index.get(id).map(d=>({name:d.name, size:d.size||0})), '');
  const cleaned = pc.cleanUnmatchedBottomHoles(original);
  const legacy = read(original);
  assert.equal(legacy.skipped, cleaned.unmatched);
  pc.writeQuickWellBackup('test.json',{...original,bottomHoles:cleaned.holes},'beijing54_6d_20');
  const current = parseBackup(manifest).data;
  assert.equal(counts(current).points, original.points.length);
  assert.equal(counts(current).holes, cleaned.holes.length);
  const back = pc.readWellBackup(JSON.parse(serialize(current)));
  assert.equal(back.wells.length, original.points.length);
  assert.equal(back.orphan, 0);
  assert.deepEqual(counts(parseBackup(serialize(current)).data), counts(current));
  console.log('PASS: desktop quick export -> mobile -> desktop', counts(current), 'legacy orphans', legacy.skipped);
}
