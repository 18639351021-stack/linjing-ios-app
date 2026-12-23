import { registerPlugin, type Plugin } from '@capacitor/core';
import type { Sample } from './walk';

interface WalkSensor extends Plugin {
  begin(options:{mode:string;token:string}): Promise<void>;
  finish(options:{token:string}): Promise<void>;
}
const sensor = registerPlugin<WalkSensor>('WalkSensor');
let serial = 0;

export function watchWalk(mode:'ar'|'steps', receive:(s:Sample)=>void, fail:(message:string)=>void) {
  const token = String(++serial);
  let closed = false;
  let remove: (()=>Promise<void>) | undefined;
  let last = Infinity;
  const timer = window.setInterval(()=>{
    if (!closed && performance.now()-last > 6000) fail('未收到传感器数据，请重试或切换模式');
  },1000);
  async function begin() {
    const listener = await sensor.addListener('sample',(s:Sample)=>{
      if (closed || s.token !== token) return;
      last = performance.now();
      if (s.error) fail(s.error);
      else receive(s);
    });
    if (closed) return listener.remove();
    remove = ()=>listener.remove();
    await sensor.begin({token,mode});
    last = performance.now();
  }
  void begin().catch(e=>{if (!closed) fail(e.message || '此设备不支持，请切换模式');});
  return ()=>{
    closed = true;
    window.clearInterval(timer);
    void remove?.().catch(console.error);
    void sensor.finish({token}).catch(console.error);
  };
}