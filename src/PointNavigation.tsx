import { useEffect, useRef, useState } from 'react';
import { App } from '@capacitor/app';
import { AppLauncher } from '@capacitor/app-launcher';
import { Capacitor } from '@capacitor/core';
import { createPortal } from 'react-dom';
import type { SurveyPoint } from './types/data';
import { maps, navigationUrl, type MapProvider } from './lib/navigation';
import './navigation.css';

export default function PointNavigation({ point, onFocus }: { point: SurveyPoint; onFocus: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<MapProvider | null>(null);
  const [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const back = Capacitor.getPlatform() === 'android'
      ? App.addListener('backButton', () => setOpen(false)) : null;
    return () => {
      document.removeEventListener('keydown', onKey);
      if (back) void back.then(handle => handle.remove()).catch(() => {});
      trigger.current?.focus();
    };
  }, [open]);

  async function launch(provider: MapProvider) {
    if (busy) return;
    setError('');
    setBusy(provider);
    try {
      const url = navigationUrl(provider, Capacitor.getPlatform(), point);
      const { completed } = await AppLauncher.openUrl({ url });
      if (completed) setOpen(false);
      else setError('无法打开' + maps[provider] + '，请确认已安装，或选择另一款地图。');
    } catch (err) {
      setError(!Capacitor.isNativePlatform() && err instanceof Error ? err.message
        : '未能启动' + maps[provider] + '，请检查应用安装和跳转权限。');
    } finally {
      setBusy(null);
    }
  }

  return <>
    <div className="focus-card">
      <button className="point-focus" onClick={onFocus}>
        <b>{point.name}</b>
        <span>{point.lng.toFixed(6)}, {point.lat.toFixed(6)}</span>
      </button>
      <button ref={trigger} className="navigation-trigger" aria-haspopup="dialog" aria-expanded={open}
        onClick={() => { setError(''); setOpen(true); }}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path fill="currentColor" d="M21 3 3 10.8l7.5 2.7L13.2 21z"/>
        </svg>路线
      </button>
    </div>
    {open && createPortal(
      <div className="navigation-shade" onClick={event => {
        if (event.target === event.currentTarget) setOpen(false);
      }}>
        <section className="navigation-sheet" role="dialog" aria-modal="true" aria-label="选择路线规划地图">
          <div className="navigation-destination">
            <small>在地图中选择驾车、骑行或步行</small>
            <strong>{point.name}</strong>
            <span>经度 {point.lng.toFixed(6)}　纬度 {point.lat.toFixed(6)}</span>
          </div>
          {(Object.keys(maps) as MapProvider[]).map(provider =>
            <button key={provider} ref={provider === 'amap' ? first : undefined}
              disabled={!!busy} onClick={() => launch(provider)}>
              {maps[provider]}{busy === provider ? ' · 正在打开' : ''}
              <span aria-hidden="true">›</span>
            </button>)}
          {error && <div className="navigation-error" role="alert">{error}</div>}
          <button className="navigation-close" onClick={() => setOpen(false)}>取消</button>
        </section>
      </div>, document.body)}
  </>;
}
