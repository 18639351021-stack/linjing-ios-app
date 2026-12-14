import type { AppData, BottomHole, PointDocument, PointGroup, SurveyPoint } from '../types/data';
import { defaultSystem, distanceKm } from './geo';

type Row = Record<string, unknown>;
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}

function row(value: unknown, label: string): Row {
  check(value && typeof value === 'object' && !Array.isArray(value), label + '格式无效');
  return value as Row;
}

function list(value: unknown, label: string): unknown[] {
  check(Array.isArray(value), label + '应为列表');
  return value;
}

function numeric(value: unknown) {
  return (typeof value === 'number' || (typeof value === 'string' && value.trim())) && Number.isFinite(Number(value));
}

function coords(value: Row, label: string) {
  const lat = Number(value.lat), lng = Number(value.lng);
  check(numeric(value.lat) && numeric(value.lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180, label + '经纬度无效');
  return { lat, lng };
}

function leaf(value: unknown, label: string): string {
  check(typeof value === 'string' && value.trim() && !/[<>:"/\\|?*\x00-\x1f]|[. ]$/.test(value)
    && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(value), label + '无效');
  return value;
}

function documents(values: unknown[], format?: string, folder?: string): PointDocument[] {
  return values.map((value, i) => {
    const d = row(value, '文档');
    const name = format ? leaf(d.name, '文件名') : String(d.name || d.originalName || '未命名文档');
    if (format === 'well-backup-v3')
      check(Number.isSafeInteger(d.size) && Number(d.size) >= 0, '文件大小无效：' + name);
    if (format === 'well-backup-v2')
      check(typeof d.sha256 === 'string' && /^[a-f0-9]{64}$/.test(d.sha256), '文件校验值无效：' + name);
    return {
      ...d, id: String(d.id ?? i + '-' + name), name,
      ...(folder ? { folder } : {}),
      createdAt: String(d.createdAt || d.uploadTime || ''),
      content: String(d.content || ''), note: String(d.note || ''),
      ...(d.size == null ? {} : { size: Number(d.size) || 0 })
    };
  });
}

// A desktop point can also carry a cached document list. Keep manifest metadata and any local text.
export function combineDocuments(...lists: PointDocument[][]) {
  const byName = new Map<string, PointDocument>();
  const ids = new Set<string>();
  for (const doc of lists.flat()) {
    const prev = byName.get(doc.name);
    if (prev) {
      byName.set(doc.name, { ...doc, ...prev, content: prev.content || doc.content, note: prev.note || doc.note });
    } else {
      let id = doc.id;
      while (ids.has(id)) id += '-1';
      ids.add(id);
      byName.set(doc.name, { ...doc, id });
    }
  }
  return [...byName.values()];
}

function holeKey(h: BottomHole) {
  return JSON.stringify([h.name, String(h.x ?? ''), String(h.y ?? ''), h.lat, h.lng]);
}

// Rebuild global hole IDs and the document index after point IDs have been remapped.
function assemble(groups: PointGroup[], points: SurveyPoint[], coordinateSystem?: string) {
  const used = new Set<number>();
  let next = 1, duplicates = 0;
  const indexed: Record<string, PointDocument[]> = Object.create(null);
  const normalized = points.map(point => {
    const seen = new Set<string>();
    const holes: BottomHole[] = [];
    for (const hole of point.holes || []) {
      const key = holeKey(hole);
      if (seen.has(key)) { duplicates++; continue; }
      seen.add(key);
      let id = hole.id;
      if (!Number.isSafeInteger(id) || id <= 0 || used.has(id)) {
        while (used.has(next)) next++;
        id = next++;
      }
      used.add(id);
      holes.push({ ...hole, id });
    }
    indexed[point.id] = point.documents || [];
    return { ...point, holes };
  });
  const data: AppData = { groups, points: normalized, documents: indexed, coordinateSystem };
  return { data, duplicates };
}

export function parseBackup(text: string) {
  let input: unknown;
  try { input = JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw Error('无法解析 JSON，请选择完整的备份清单'); }
  const raw = row(input, '备份');
  const format = raw.format;
  check(format == null || format === 'well-backup-v2' || format === 'well-backup-v3', '不支持的备份版本');
  const groups: PointGroup[] = [];
  const groupIds = new Set<number>();
  for (const item of list(raw.groups ?? [], '分组')) {
    const g = row(item, '分组');
    const id = Number(g.id);
    check(numeric(g.id) && Number.isSafeInteger(id) && !groupIds.has(id), '分组编号无效或重复');
    groups.push({ ...g, id, name: String(g.name || '分组 ' + id) });
    groupIds.add(id);
  }
  if (!groups.length) groups.push({ id: 1, name: '默认分组' });
  const byId = new Map<string, SurveyPoint>();
  const folders = new Set<string>();
  const legacyDocs = format ? {} : row(raw.documents ?? {}, '文档索引');
  let skipped = 0;
  function attach(point: SurveyPoint, value: unknown) {
    const h = row(value, '井底');
    const { pointId, distance, bearing, ...rest } = h;
    const position = coords(h, point.name + ' 的井底');
    point.holes!.push({ ...rest, ...position, id: Number(h.id), name: String(h.name || '') });
  }
  for (const entry of list(format ? raw.wells : raw.points, format ? '逐井记录' : '点位')) {
    const well = row(entry, '逐井记录');
    const p = format ? row(well.point, '井口') : well;
    const id = String(p.id ?? '');
    check((typeof p.id === 'string' || typeof p.id === 'number') && id.trim() && (!format || numeric(p.id)), '井口编号无效');
    leaf(id, '井口编号');
    check(!byId.has(id), '井口编号重复：' + id);
    const name = String(p.name || '井 ' + id);
    const inline = documents(list(p.documents ?? [], name + ' 的文档'));
    let docs: PointDocument[];
    if (format) {
      const folder = leaf(well.folder, name + ' 的目录名');
      check(!folders.has(folder.toLowerCase()), '重复文档目录：' + folder);
      folders.add(folder.toLowerCase());
      const files = documents(list(well.files, name + ' 的文件'), format, folder);
      const names = new Set(files.map(f => f.name));
      docs = combineDocuments(files, inline.filter(d => names.has(d.name) || d.content || d.note));
    } else {
      const records = Object.prototype.hasOwnProperty.call(legacyDocs, id) ? legacyDocs[id] : [];
      docs = combineDocuments(documents(list(records, name + ' 的文档')), inline);
    }
    const point: SurveyPoint = {
      ...p, id, name, ...coords(p, name), attachedText: String(p.attachedText || ''),
      aliases: Array.isArray(p.aliases) ? p.aliases.map(String) : [],
      groupId: groupIds.has(Number(p.groupId)) ? Number(p.groupId) : groups[0].id,
      iconColor: typeof p.iconColor === 'string' ? p.iconColor : undefined,
      iconSize: Number(p.iconSize) || undefined, documents: docs, holes: []
    };
    byId.set(id, point);
    if (format) for (const h of list(well.holes, name + ' 的井底')) attach(point, h);
  }
  if (!format) for (const value of list(raw.bottomHoles ?? [], '井底')) {
    try {
      const owner = byId.get(String(row(value, '井底').pointId));
      if (owner) attach(owner, value);
      else skipped++;
    } catch { skipped++; }
  }
  const system = typeof raw.coordinateSystem === 'string' && raw.coordinateSystem.trim() || undefined;
  return { ...assemble(groups, [...byId.values()], system), format: format || '旧版 JSON', skipped };
}

export function counts(data: AppData) {
  let holes = 0, files = 0;
  for (const p of data.points) {
    holes += p.holes?.length || 0;
    files += p.documents?.length || 0;
  }
  return { groups: data.groups.length, points: data.points.length, holes, files };
}

export function nameKey(text: string) {
  return text.trim().normalize('NFKC').toLowerCase();
}

export function restoreBackup(current: AppData, incoming: AppData, merge: boolean) {
  const system = merge && current.points.length ? current.coordinateSystem || defaultSystem
    : incoming.coordinateSystem || current.coordinateSystem || defaultSystem;
  if (!merge || !current.points.length) {
    return { data: { ...incoming, coordinateSystem: system, aiConfig: current.aiConfig }, matched: 0, duplicates: 0 };
  }
  const groups = current.groups.slice();
  const mapping = new Map<number, number>();
  for (const g of incoming.groups) {
    let dest = groups.find(v => v.name === g.name);
    if (!dest) {
      let id = g.id;
      while (groups.some(v => v.id === id)) id = id === Number.MAX_SAFE_INTEGER ? 1 : id + 1;
      dest = { ...g, id };
      groups.push(dest);
    }
    mapping.set(g.id, dest.id);
  }
  const points = current.points.slice();
  const used = new Set(points.map(p => p.id));
  const reserved = new Set(incoming.points.map(p => p.id));
  const byName = new Map<string, number[]>();
  points.forEach((p, i) => {
    const key = nameKey(p.name);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key)!.push(i);
  });
  const demand = new Map<number, number>();
  const candidates = incoming.points.map(p => {
    const hits = byName.get(nameKey(p.name))?.filter(i => distanceKm(points[i], p) <= 0.001);
    if (hits?.length !== 1) return undefined;
    demand.set(hits[0], (demand.get(hits[0]) || 0) + 1);
    return hits[0];
  });
  let matched = 0, next = Date.now();
  incoming.points.forEach((p, i) => {
    const index = candidates[i];
    if (index !== undefined && demand.get(index) === 1) {
      const prev = points[index];
      const aliases = new Set([...(prev.aliases || []), p.name, ...(p.aliases || [])]);
      aliases.delete(prev.name);
      const note = p.attachedText?.trim();
      points[index] = {
        ...prev, aliases: [...aliases],
        attachedText: note && !prev.attachedText?.includes(note) ? [prev.attachedText, note].filter(Boolean).join('\n') : prev.attachedText,
        documents: combineDocuments(prev.documents || [], p.documents || []),
        holes: [...(prev.holes || []), ...(p.holes || [])]
      };
      matched++;
    } else {
      let id = p.id;
      if (used.has(id)) {
        while (used.has(String(next)) || reserved.has(String(next))) next++;
        id = String(next++);
      }
      used.add(id);
      points.push({ ...p, id, groupId: mapping.get(p.groupId)! });
    }
  });
  return { ...assemble(groups, points, system), matched };
}

// The flat layout also works with the desktop legacy reader. Never export connection settings.
export function serialize(data: AppData, local = false) {
  const documents: Record<string, PointDocument[]> = Object.create(null);
  const bottomHoles = [];
  const points = [];
  for (const { holes, documents: docs, ...point } of data.points) {
    points.push(point);
    if (docs?.length) documents[point.id] = docs;
    for (const hole of holes || []) bottomHoles.push({ ...hole, pointId: point.id });
  }
  return JSON.stringify({ groups: data.groups, points, bottomHoles, documents, coordinateSystem: data.coordinateSystem,
    ...(local ? { aiConfig: data.aiConfig } : {}) }, null, local ? 0 : 2);
}
