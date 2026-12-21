import L from 'leaflet';
import type { SurveyPoint } from '../types/data';

function textLabel(name: string) {
  const span = document.createElement('span');
  span.textContent = name;
  return span;
}

function radius(point: SurveyPoint) {
  return Math.min(9, Math.max(4, (point.iconSize || 16) / 2.5));
}

// Retain canvas paths across selection changes. Only the labels need DOM nodes.
export function createWellMap(map: L.Map, points: SurveyPoint[], open: (id: string) => void) {
  const heads = L.layerGroup().addTo(map);
  const bottoms = L.layerGroup();
  const markers = new Map<string, L.CircleMarker>();
  const lines = new Map<string, L.Polyline[]>();
  const targets = new Map<string, L.CircleMarker[]>();
  const labels = new Map<string, L.Tooltip>();
  let selected = '';
  let showing = false;
  let frame = 0;

  for (const point of points) {
    const choose = () => open(point.id);
    const start: L.LatLngTuple = [point.lat, point.lng];
    const head = L.circleMarker(start, {
      radius: radius(point), color: '#fff', weight: 2,
      fillColor: point.iconColor || '#e74c3c', fillOpacity: 1
    }).on('click', choose).addTo(heads);
    markers.set(point.id, head);
    if (!point.holes?.length) continue;
    const paths: L.Polyline[] = [];
    const holes: L.CircleMarker[] = [];
    for (const hole of point.holes) {
      const end: L.LatLngTuple = [hole.lat, hole.lng];
      paths.push(L.polyline([start, end], {
        color: '#ea580c', weight: 2, dashArray: '6 5', interactive: false
      }).addTo(bottoms));
      holes.push(L.circleMarker(end, {
        radius: 5, color: '#fff', weight: 1.5, fillColor: '#f97316', fillOpacity: 1
      }).on('click', choose).bindTooltip(textLabel(hole.name || point.name + ' 井底'),
        { className: 'point-label' }).addTo(bottoms));
    }
    lines.set(point.id, paths);
    targets.set(point.id, holes);
  }

  const byId = new Map(points.map(p => [p.id, p]));
  function refreshLabels() {
    frame = 0;
    const bounds = map.getBounds().pad(0.15);
    const wanted = new Set<string>();
    if (points.length < 80 || map.getZoom() >= 14) {
      for (const p of points) if (bounds.contains([p.lat, p.lng])) wanted.add(p.id);
    }
    if (byId.has(selected)) wanted.add(selected);
    for (const [id, label] of labels) {
      if (!wanted.has(id)) { label.remove(); labels.delete(id); }
    }
    for (const id of wanted) {
      if (labels.has(id)) continue;
      const p = byId.get(id)!;
      const label = L.tooltip({ permanent: true, direction: 'top', offset: [0, -10], className: 'point-label' })
        .setLatLng([p.lat, p.lng]).setContent(textLabel(p.name)).addTo(map);
      labels.set(id, label);
    }
  }
  function scheduleLabels() {
    if (!frame) frame = requestAnimationFrame(refreshLabels);
  }
  map.on('moveend resize', scheduleLabels);
  scheduleLabels();

  function highlight(id: string, enabled: boolean) {
    const point = byId.get(id);
    if (!point) return;
    const marker = markers.get(id)!;
    marker.setRadius(enabled ? 10 : radius(point)).setStyle({ color: enabled ? '#0f172a' : '#fff' });
    if (enabled) marker.bringToFront();
    lines.get(id)?.forEach(line => line.setStyle({ weight: enabled ? 3 : 2 }));
    targets.get(id)?.forEach(hole => {
      if (enabled && showing) hole.openTooltip();
      else hole.closeTooltip();
    });
  }

  return {
    select(id: string) {
      if (id === selected) return;
      highlight(selected, false);
      selected = id;
      highlight(id, true);
      scheduleLabels();
    },
    showHoles(value: boolean) {
      if (showing === value) return;
      showing = value;
      if (value) {
        bottoms.addTo(map);
        for (const id of targets.keys()) markers.get(id)?.bringToFront();
        highlight(selected, true);
      } else bottoms.remove();
    },
    destroy() {
      map.off('moveend resize', scheduleLabels);
      if (frame) cancelAnimationFrame(frame);
      labels.forEach(label => label.remove());
      bottoms.remove();
      heads.remove();
    }
  };
}
