import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { AppData } from './types/data';
import { counts } from './lib/backup';

export type DeleteTarget = { groupId: number; pointId?: string };

export function planDeletion(data: AppData, target: DeleteTarget) {
  const group = data.groups.find(g => g.id === target.groupId);
  const whole = target.pointId === undefined;
  const removed = data.points.filter(p => p.groupId === target.groupId && (whole || p.id === target.pointId));
  if (!group || (!whole && removed.length !== 1)) return null;
  const ids = new Set(removed.map(p => p.id));
  const points = data.points.filter(p => !ids.has(p.id));
  const groups = whole ? data.groups.filter(g => g.id !== group.id) : data.groups;
  const documents = { ...data.documents };
  for (const id of ids) delete documents[id];
  const next = { ...data, points, documents, groups: groups.length ? groups : [{ id: 1, name: '默认分组' }] };
  return { next, group, whole, removed, summary: counts({ points: removed, groups: [group] }) };
}

export function DeleteDialog({ data, target, onCancel, onSave }: {
  data: AppData;
  target: DeleteTarget;
  onCancel: () => void;
  onSave: (next: AppData) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (!busy && e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', escape);
    const back = Capacitor.getPlatform() === 'android'
      ? App.addListener('backButton', () => { if (!busy) onCancel(); }) : null;
    return () => {
      document.removeEventListener('keydown', escape);
      if (back) void back.then(h => h.remove()).catch(() => {});
    };
  }, [busy, onCancel]);

  const plan = planDeletion(data, target);
  if (!plan) return null;
  const { next, group, whole, removed, summary } = plan;
  async function confirm() {
    if (busy) return;
    setBusy(true);
    try {
      await onSave(next);
      onCancel();
    } catch {
      setError(true);
      setBusy(false);
    }
  }
  return createPortal(<div className="navigation-shade" onClick={e => {
    if (!busy && e.target === e.currentTarget) onCancel();
  }}>
    <section className="navigation-sheet delete-sheet" role="alertdialog" aria-modal="true" aria-labelledby="delete-title">
      <div className="navigation-destination">
        <strong id="delete-title">删除{whole ? '分组' : '坐标点'}「{whole ? group.name : removed[0].name}」？</strong>
        <span>{whole ? '将删除整个分组，包括未显示的点位。' : '所属分组 · ' + group.name}</span>
        <span>{summary.points} 个坐标点 · {summary.holes} 个井底 · {summary.files} 条文档记录</span>
        {whole && data.groups.length === 1 && <span>删除后将保留一个空的默认分组。</span>}
        <span>仅删除本机资料，无法撤销。</span>
      </div>
      {error && <div className="navigation-error" role="alert">保存失败，未删除。请检查剩余空间后重试。</div>}
      <button disabled={busy} className="delete-confirm" onClick={confirm}>{busy ? '正在保存…' : whole ? '确认删除整组' : '确认删除此点'}</button>
      <button autoFocus disabled={busy} className="navigation-close" onClick={onCancel}>取消</button>
    </section>
  </div>, document.body);
}
