export type Sample = {token:string;t:number;a?:number;x?:number;z?:number;ok?:boolean;error?:string};
type Point = {x:number;z:number;t:number};
const dist = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);

// Both AR providers use gravity-aligned metres. Ignore vertical hand motion.
export class Track {
  private window: Point[] = [];
  private origin?: Point;
  private corner?: Point;
  private committed = 0;
  private last?: Point;
  current?: Point;
  straight = 0;
  path = 0;
  stable = false;

  start() {
    if (!this.current || !this.stable) return false;
    this.origin = this.corner = this.current;
    return true;
  }

  push(s: Sample) {
    const {x,z,t} = s;
    const dt = this.last ? t-this.last.t : 0;
    if (!s.ok || x == null || z == null || ![x,z,t].every(Number.isFinite) ||
        (this.last && (dt > 500 || dt < 0 || dist(this.last,{x,z,t}) > 0.12+dt*0.004))) {
      this.stable = false;
      this.window = [];
      this.last = undefined;
      return false;
    }
    this.last = {x,z,t};
    this.window.push(this.last);
    while (this.window[0].t < t-350) this.window.shift();
    const n = this.window.length;
    const center = {x:this.window.reduce((v,p)=>v+p.x,0)/n,z:this.window.reduce((v,p)=>v+p.z,0)/n,t};
    this.stable = t-this.window[0].t >= 240 && this.window.every(p=>dist(p,center)<0.035);
    this.current = center;
    if (this.origin && this.corner) {
      this.straight = dist(this.origin,center);
      const d = dist(this.corner,center);
      // Do not integrate frame-to-frame jitter at rest.
      if (d >= 0.55 || (this.stable && d > 0.10)) {
        this.committed += d;
        this.corner = center;
      }
      this.path = this.committed + (this.corner !== center && d > 0.06 ? d : 0);
    }
    return true;
  }
}

// Filter the magnitude to remove gravity independently of phone orientation.
// A trough and a recurring peak are required to reject a single hand movement.
export class Steps {
  private base = 9.80665;
  private smooth = 0;
  private previous = 0;
  private peak = -Infinity;
  private confirmed = false;
  private armed = false;
  private trough = 0;
  private last = 0;
  count = 0;
  push({a,t}: Sample) {
    if (a == null || !Number.isFinite(a) || !Number.isFinite(t) || t <= this.last) return;
    const dt = Math.min(100,t-this.last);
    this.last = t;
    this.base += (a-this.base)*(1-Math.exp(-dt/800));
    const value = this.smooth + (a-this.base-this.smooth)*(1-Math.exp(-dt/50));
    if (value < -0.42) {
      this.armed = true;
      this.trough = t;
    }
    if (this.armed && this.smooth > 0.65 && this.smooth >= this.previous && value < this.smooth &&
        t-this.trough < 520 && t-this.peak >= 305) {
      if (t-this.peak <= 1150) {
        this.count += this.confirmed ? 1 : 2;
        this.confirmed = true;
      } else this.confirmed = false;
      this.peak = t;
      this.armed = false;
    }
    this.previous = this.smooth;
    this.smooth = value;
  }
}

export function calibrate(meters:number, steps:number) {
  const length = meters/steps;
  return Number.isInteger(steps) && steps >= 5 && meters >= 3 && length >= 0.25 && length <= 1.5 ? length : null;
}