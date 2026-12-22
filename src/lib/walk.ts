export type Fix = {lat:number; lng:number; accuracy:number; time:number; speed?:number|null; course?:number|null};

// WGS84 tangent plane for short successive steps.
export function vector(a: Fix, b: Fix) {
  const rad = Math.PI / 180, lat = (a.lat + b.lat) * rad / 2;
  const e2 = 0.00669437999014, w = 1 - e2 * Math.sin(lat) ** 2;
  const n = 6378137 / Math.sqrt(w);
  const east = ((b.lng - a.lng + 540) % 360 - 180) * rad * n * Math.cos(lat);
  const north = (b.lat - a.lat) * rad * n * (1 - e2) / w;
  return { meters: Math.hypot(east, north), angle: (Math.atan2(east, north) / rad + 360) % 360 };
}

function average(samples: Fix[]): Fix {
  const last = samples[samples.length - 1];
  let lat = 0, lng = 0, weight = 0;
  for (const p of samples) {
    const k = 1 / Math.max(2, p.accuracy) ** 2;
    lat += p.lat * k;
    lng += p.lng * k;
    weight += k;
  }
  return {...last, lat:lat / weight, lng:lng / weight};
}

export class Walk {
  start?: Fix;
  point?: Fix;
  meters = 0;
  heading?: number;
  private samples: Fix[] = [];
  private last?: Fix;
  private seen = 0;
  private pending = 0;
  private inMotion = false;
  private tail = 0;
  private headingBase?: Fix;
  private fallbackActive = false;
  private newLeg = true;

  pause() {
    this.samples = [];
    this.last = undefined;
    this.newLeg = true;
    this.pending = this.tail = 0;
    this.inMotion = false;
    this.headingBase = undefined;
    this.fallbackActive = false;
  }

  add(p: Fix, now = Date.now()) {
    if (![p.lat,p.lng,p.time,p.accuracy].every(Number.isFinite) ||
        Math.abs(p.lat)>90 || Math.abs(p.lng)>180 || p.time <= this.seen ||
        p.time < now-5000 || p.time > now+2000) return 'ignore';
    this.seen = p.time;
    if (p.accuracy <= 0 || p.accuracy > 8) {
      this.pause();
      return 'weak';
    }
    const dt = this.last ? (p.time - this.last.time)/1000 : Infinity;
    if (dt > 5) this.pause();
    if (this.last && dt < 0.45) return 'ignore';
    if (this.last && vector(this.last, p).meters > 5*dt + Math.max(4,p.accuracy)) return 'jump';
    const previous = this.last;
    this.last = p;
    this.samples.push(p);
    if (this.samples.length > 3) this.samples.shift();
    if (this.newLeg) {
      if (this.samples.length < 3) return 'locking';
      const center = average(this.samples);
      if (this.samples.some(s => vector(center,s).meters > Math.max(3,s.accuracy*0.6))) return 'locking';
      if (this.samples.some(s => (s.speed ?? 0) > 0.6)) return 'locking';
      this.headingBase = this.point = center;
      this.start ??= center;
      this.newLeg = false;
      return 'anchor';
    }
    const prev = this.point!;
    const filtered = average(this.samples);
    const step = vector(prev,filtered);
    const accuracy = Math.max(prev.accuracy,p.accuracy);
    const speed = (s?: Fix) => s?.speed != null && s.speed >= 0 && s.speed <= 5
      ? (s.speed < 0.35 ? 0 : s.speed) : null;
    const before = speed(previous), current = speed(p);
    if (before != null && current != null && dt <= 2.5) {
      this.fallbackActive = false;
      // Integrate only confirmed runs. A single speed spike cannot start a walk.
      const distance = (before + current) * dt / 2;
      if (!this.inMotion && current > 0 && before === 0) {
        this.pending = distance;
        return 'still';
      }
      if (current > 0 && before > 0) this.inMotion = true;
      if (this.inMotion) {
        this.meters += distance + this.pending;
        this.tail = 2;
      } else if (this.tail > 0) {
        this.tail--;
      } else {
        this.pending = 0;
        return 'still';
      }
      this.pending = 0;
      if (!current) this.inMotion = false;
    } else {
      this.pending = this.tail = 0;
      this.inMotion = false;
      // No usable velocity: require consistent displacement beyond the noise floor.
      const threshold = Math.max(2.5,accuracy);
      const stable = this.samples.every(s => vector(filtered,s).meters < 0.65);
      const closing = this.fallbackActive && stable;
      if (closing) {
        this.fallbackActive = false;
        if (step.meters < 0.5) return 'still';
      } else {
        if (step.meters + 1e-5 < threshold ||
            this.samples.some(s => vector(prev,s).meters < threshold*0.6)) return 'still';
        this.fallbackActive = !stable;
      }
      this.meters += step.meters;
    }
    const travel = vector(this.headingBase ?? prev,filtered);
    if (this.inMotion && current && current >= 0.7 && p.course != null && p.course >= 0 && p.course < 360) {
      this.heading = p.course;
      this.headingBase = filtered;
    } else if (travel.meters >= Math.max(2,accuracy)) {
      this.heading = travel.angle;
      this.headingBase = filtered;
    }
    this.point = filtered;
    return 'step';
  }
}
