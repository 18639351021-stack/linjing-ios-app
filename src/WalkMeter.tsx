import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Track, Steps, calibrate } from './lib/walk';
import { watchWalk } from './lib/watchWalk';
import './walk.css';

const key = 'walk.stepLength.v1';
function savedLength() {
  const value = Number(localStorage.getItem(key));
  return value >= .25 && value <= 1.5 ? value : 0;
}

type Mode = 'ar' | 'steps';
type Phase = 'idle' | 'prepare' | 'run' | 'paused' | 'done';

export default function WalkMeter({close}:{close:()=>void}) {
  const [mode,setMode] = useState<Mode>(localStorage.getItem('walk.mode') === 'steps' ? 'steps' : 'ar');
  const ar = mode === 'ar';
  const [phase,setPhase] = useState<Phase>('idle');
  const [length,setLength] = useState(savedLength);
  const [count,setCount] = useState(0);
  const [error,setError] = useState('');
  const [cal,setCal] = useState(false);
  const [meters,setMeters] = useState('10');
  const [num,setNum] = useState('');
  const [signal,setSignal] = useState(false);
  const [,refresh] = useState(0);
  const track = useRef(new Track());
  const running = useRef(false);
  const busy = phase === 'prepare' || phase === 'run';
  const hasResult = phase === 'done' || phase === 'paused';
  const proposed = calibrate(Number(meters),Number(num));

  function reset(next:Mode) {
    setMode(next);
    localStorage.setItem('walk.mode',next);
    setPhase('idle');
    setError('');
    setCount(0);
    setCal(false);
    setSignal(false);
    track.current = new Track();
    running.current = false;
  }

  useEffect(()=>{
    if (!busy) return;
    const steps = new Steps();
    let lastCount = 0;
    let ended = false;
    const stop = (message:string)=>{
      if (ended) return;
      ended = true;
      setError(message);
      setPhase(running.current ? 'done' : 'idle');
      running.current = false;
    };
    const onHide = ()=>{if (document.hidden) stop('已离开前台，测量中止');};
    document.addEventListener('visibilitychange',onHide);
    const release = watchWalk(mode,s=>{
      if (ended) return;
      if (ar) {
        const valid = track.current.push(s);
        if (!valid && running.current) return stop('跟踪中断，仅保留中断前的读数，请重测');
        setSignal(valid);
        refresh(n=>n+1);
      } else {
        setSignal(true);
        steps.push(s);
        if (steps.count !== lastCount) {
          const delta = steps.count-lastCount;
          lastCount = steps.count;
          setCount(n=>n+delta);
        }
      }
    },stop);
    return ()=>{
      ended = true;
      document.removeEventListener('visibilitychange',onHide);
      release();
    };
  },[busy,mode,ar]);

  function begin() {
    if (phase !== 'paused') reset(mode);
    setError('');
    setSignal(false);
    running.current = !ar;
    setPhase(ar ? 'prepare' : 'run');
  }

  const data = track.current;
  const status = phase === 'prepare' ? !signal ? '对准有纹理的地面，缓慢左右移动手机' :
    data.stable ? '跟踪稳定，可在起点开始测量' : '已跟踪，请在起点拿稳手机' :
    phase === 'run' ? ar ? data.stable ? '手机已稳，可结束测量' : '跟踪中，终点请保持起点握姿并停稳' :
    signal ? '正常步行，头两步确认后一起计入' : '正在连接传感器…' :
    phase === 'paused' ? '已暂停，可核对步数' : phase === 'done' ? '测量结束' : '';

  return <section className="walk" aria-label="步行测距">
    <div className="walk-head"><strong>离线测距</strong><button onClick={close} aria-label="关闭测距">关闭</button></div>
    <div className="walk-actions walk-tabs">
      <button disabled={busy} aria-pressed={ar} onClick={()=>{if(!ar)reset('ar');}}>相机测距</button>
      <button disabled={busy} aria-pressed={!ar} onClick={()=>{if(ar)reset('steps');}}>步长测距</button>
    </div>
    <div className="walk-values">
      <div>{ar ? '水平直线' : '估算路程'}<strong>{ar ? data.straight.toFixed(2) : (count*(length || .7)).toFixed(1)} 米</strong></div>
      <div>{ar ? '累计路程' : '步数'}<strong>{ar ? data.path.toFixed(2)+' 米' : count+' 步'}</strong></div>
    </div>
    {phase === 'idle' && ar && <p>用后置相机跟踪手机移动，不保存影像。请保持镜头朝向前下方，避开暗处、反光和纯色地面。行走时留意脚下。</p>}
    {ar && phase === 'idle' && Capacitor.getPlatform()==='android' && <p>需要 Google Play AR 服务（ARCore）。Google 按<a href="https://policies.google.com/privacy?hl=zh-CN" target="_blank" rel="noreferrer">隐私政策</a>处理相关数据。未安装可用步长测距。</p>}
    {!ar && <>
      <p>{length ? '已校准 · 每步 '+(length*100).toFixed(1)+' 厘米' : '未校准 · 暂按每步 70 厘米估算'}{!busy && '。将手机贴近腰部，保持自然步幅。'}</p>
      {!busy && <div className="walk-actions">
        {hasResult && <><button disabled={!count} onClick={()=>setCount(n=>n-1)}>减一步</button><button onClick={()=>setCount(n=>n+1)}>加一步</button></>}
        <button onClick={()=>{setNum(count ? String(count):'');setCal(!cal);}}>{cal?'取消':'校准步长'}</button>
      </div>}
      {cal && <div className="walk-cal">
        <p>沿已知距离正常走一遍，建议 10 至 20 米。填入实际距离和步数，左右脚每次落地各算一步。也可先计步，结束后再校准。</p>
        <label>实际距离（米）<input type="number" inputMode="decimal" value={meters} onChange={e=>setMeters(e.target.value)}/></label>
        <label>实际步数<input type="number" inputMode="numeric" value={num} onChange={e=>setNum(e.target.value)}/></label>
        <button disabled={!proposed} onClick={()=>{
          if (!proposed) return;
          localStorage.setItem(key,String(proposed));
          setLength(proposed);
          setCal(false);
        }}>{proposed ? '保存每步 '+(proposed*100).toFixed(1)+' 厘米' : '至少 3 米、5 步，请核对数据'}</button>
      </div>}
    </>}
    <div className={'walk-note'+(error?' warn':'')} role="status">{error || status}</div>
    {!cal && <div className="walk-actions walk-main">
      {!busy && <button onClick={begin}>{phase==='paused'?'继续':phase==='done'?'重新测量':ar?'启用相机':'开始计步'}</button>}
      {phase==='prepare' && <button disabled={!signal || !data.stable} onClick={()=>{
        if (data.start()) {running.current=true;setPhase('run');}
      }}>设为起点</button>}
      {phase==='run' && !ar && <button onClick={()=>{running.current=false;setPhase('paused');}}>暂停</button>}
      {(phase==='run'||phase==='paused') && <button disabled={ar && !data.stable} onClick={()=>{running.current=false;setPhase('done');}}>结束测量</button>}
      {busy && <button onClick={()=>reset(mode)}>取消</button>}
    </div>}
  </section>;
}