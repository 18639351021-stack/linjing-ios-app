import {useEffect, useRef, useState} from 'react';
import L from 'leaflet';
import {Walk, vector} from './lib/walk';
import {watchWalk} from './lib/watchWalk';
import {directionName} from './lib/geo';
import './walk.css';

function angle(v?: number) {
  return v == null ? '待确认' : directionName(v) + ' ' + Math.round(v)%360 + '°';
}

export default function WalkMeter({map, close, restart}:{map:L.Map;close:()=>void;restart:()=>void}) {
  const walk = useRef(new Walk()).current;
  const layers = useRef(L.layerGroup()).current;
  const marker = useRef<L.CircleMarker|null>(null);
  const [mode,setMode] = useState<'run'|'pause'|'end'>('run');
  const [status,setStatus] = useState('请在室外站稳，正在获取精确位置…');
  const [accuracy,setAccuracy] = useState<number>();
  const [,refresh] = useState(0);
  useEffect(() => {
    layers.addTo(map);
    return () => { layers.remove(); };
  },[map,layers]);

  useEffect(() => {
    if (mode !== 'run') return;
    let line:L.Polyline | undefined;
    let timer:number;
    const timeout = () => {
      walk.pause();
      setAccuracy(undefined);
      setStatus('信号不足，暂不计距，请移至开阔处');
    };
    const resetTimer = (ms:number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(timeout,ms);
    };
    resetTimer(30000);
    const pause = (message:string) => { setStatus(message); setMode('pause'); };
    const hide = () => { if (document.hidden) pause('离开前台，测距已暂停'); };
    document.addEventListener('visibilitychange',hide);
    const stop = watchWalk(p => {
      const result = walk.add(p);
      if (result === 'ignore' || result === 'jump') return;
      resetTimer(5500);
      setAccuracy(p.accuracy > 0 ? Math.ceil(p.accuracy) : undefined);
      if (result === 'weak') return setStatus('定位精度不足，暂不计距');
      if (result === 'locking') return setStatus('请站稳，正在确认位置…');
      setStatus('可行走 · 保持亮屏，停稳 3 秒再结束');
      if (result === 'still') return;
      const {lat,lng} = walk.point!;
      const xy:L.LatLngTuple = [lat,lng];
      if (result === 'anchor') {
        if (!marker.current) {
          L.circleMarker(xy,{radius:9,color:'white',weight:2,fillColor:'#008163',fillOpacity:1,interactive:false}).addTo(layers);
        }
        line = L.polyline([xy],{color:'#2dd4bf',weight:5,interactive:false}).addTo(layers);
        map.setView(xy,18,{animate:false});
      } else {
        line?.addLatLng(xy);
        if (!map.getBounds().pad(-0.24).contains(xy)) map.panTo(xy,{animate:false});
      }
      marker.current ??= L.circleMarker(xy,{radius:6,color:'white',fillColor:'#1463ed',fillOpacity:1,interactive:false}).addTo(layers);
      marker.current.setLatLng(xy).bringToFront();
      refresh(n=>n+1);
    },pause);
    return () => {
      stop();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',hide);
      walk.pause();
    };
  },[map,mode,walk,layers]);

  const offset = walk.start && walk.point && vector(walk.start,walk.point);
  return <section className="walk" aria-label="步行测距">
    <div className="walk-values">
      <div>估算路程<strong>{walk.meters.toFixed(1)} 米</strong></div>
      <div>最近行进方向<strong>{angle(walk.heading)}</strong></div>
      <button onClick={close} aria-label="关闭测距">关闭</button>
    </div>
    <div>距起点约 {Math.round(offset?.meters ?? 0)} 米　方位 {angle(offset && offset.meters >= Math.max(2,walk.point!.accuracy) ? offset.angle : undefined)}</div>
    <div className="walk-note" role="status">{mode === 'end' ? '测距结束' : status}
      {mode === 'run' && accuracy && ' · 定位 ±' + accuracy + ' 米'}</div>
    <div className="walk-actions">
      {mode !== 'end' && <button onClick={()=>{
        if (mode === 'run') {setStatus('已暂停，暂停期间不计距');setMode('pause');}
        else {setStatus('请站稳，正在重新定位…');setAccuracy(undefined);setMode('run');}
      }}>{mode === 'run' ? '暂停' : '继续'}</button>}
      {mode !== 'end' && <button onClick={()=>setMode('end')}>结束</button>}
      {mode === 'end' && <button onClick={restart}>重新测距</button>}
      <button disabled={!walk.point} onClick={()=>{if (walk.point) map.setView([walk.point.lat,walk.point.lng],18,{animate:false});}}>回到测点</button>
    </div>
  </section>;
}