import { Capacitor, registerPlugin, type Plugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type { Fix } from './walk';

interface AndroidGPS extends Plugin {
  allowWalk(): Promise<void>;
  startWalk(options: {session:string}): Promise<void>;
  stopWalk(options: {session:string}): Promise<void>;
}

export function watchWalk(receive:(p:Fix)=>void, fail:(message:string)=>void) {
  let closed = false;
  const android = Capacitor.getPlatform() === 'android';
  async function begin() {
    if (android) {
      const gps = registerPluginOnce();
      const session = String(Date.now());
      await gps.allowWalk();
      if (closed) return;
      const listener = await gps.addListener('walkFix', (p:Fix & {session:string;error?:string}) => {
        if (!closed && p.session === session) p.error ? fail(p.error) : receive(p);
      });
      if (closed) return listener.remove();
      try { await gps.startWalk({session}); }
      catch (e) { await listener.remove(); throw e; }
      return async () => { await Promise.all([gps.stopWalk({session}),listener.remove()]); };
    }
    const id = await Geolocation.watchPosition({enableHighAccuracy:true, maximumAge:0, timeout:45000}, (position,error) => {
      if (closed) return;
      if (error || !position) return fail('定位失败，请检查精确位置权限并移至室外');
      const {coords, timestamp} = position;
      receive({lat:coords.latitude,lng:coords.longitude,accuracy:coords.accuracy,
        speed:coords.speed,course:coords.heading,time:timestamp < 1e11 ? timestamp*1000 : timestamp});
    });
    return () => Geolocation.clearWatch({id});
  }
  const pending = begin().catch(e => { if (!closed) fail(android && e?.message || '请开启精确定位后重试'); });
  return () => {
    closed = true;
    void pending.then(stop => stop?.()).catch(console.error);
  };
}

let plugin: AndroidGPS | undefined;
function registerPluginOnce() {
  return plugin ??= registerPlugin<AndroidGPS>('SystemLocation');
}