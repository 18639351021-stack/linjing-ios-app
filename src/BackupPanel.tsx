import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import type { AppData } from './types/data';
import { counts, parseBackup, restoreBackup, serialize } from './lib/backup';
import { defaultSystem, systemName } from './lib/geo';

function Summary({ data }: { data: AppData }) {
  const summary = counts(data);
  return <div className="backup-stats">
    {Object.entries({ 分组: summary.groups, 井口: summary.points, 井底: summary.holes, 文档: summary.files }).map(([key, value]) =>
      <div key={key}><strong>{value}</strong>{key}</div>)}
  </div>;
}

export default function BackupPanel({ data, onImport }: { data: AppData; onImport: (data: AppData) => Promise<void> }) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<ReturnType<typeof parseBackup> | null>(null);
  const [merge, setMerge] = useState(true);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const plan = useMemo(() => preview && restoreBackup(data, preview.data, merge), [data, preview, merge]);

  function prepare(content: string) {
    setMessage('');
    setPreview(null);
    setMerge(true);
    try {
      const result = parseBackup(content);
      if (!result.data.points.length) throw Error('备份没有井口，已保留本机数据');
      setPreview(result);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '无法读取备份');
    }
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setText('');
    setMessage('正在读取文件…');
    try { prepare(await file.text()); }
    catch { setMessage('文件读取失败，请先将文件保存到手机'); }
    finally { setBusy(false); }
  }

  async function commit() {
    if (!plan || busy) return;
    setBusy(true);
    try {
      await onImport(plan.data);
      setMessage('导入完成，已保存到本机。可在「点位」搜索井名、别名或备注。');
      setPreview(null);
      setText('');
    } catch { setMessage('保存失败，请检查手机剩余空间后重试。本次导入未应用。'); }
    finally { setBusy(false); }
  }

  return <>
    <div className="sheet-header"><strong>{preview ? '核对备份' : '数据备份'}</strong>
      <span>{preview ? preview.format : '本机数据'}</span></div>
    <Summary data={preview?.data || data} />
    {message && <p role="status" className="import-message">{message}</p>}
    {preview && plan ? <>
      <div className="backup-note">
        {preview.data.coordinateSystem ? systemName(preview.data.coordinateSystem) : '未标注坐标系，沿用本机设置'}
        {preview.skipped > 0 && <strong>跳过 {preview.skipped} 条无所属井口或无效的旧井底</strong>}
        {(preview.duplicates + plan.duplicates) > 0 && <strong>去除 {preview.duplicates + plan.duplicates} 条重复井底</strong>}
        <div>电脑清单只含文件信息。可在「文档」补充正文。</div>
      </div>
      {data.points.length > 0 && <>
        <div className="backup-mode">
          <button aria-pressed={merge} disabled={busy} onClick={() => setMerge(true)}>合并</button>
          <button aria-pressed={!merge} disabled={busy} onClick={() => setMerge(false)}>覆盖</button>
        </div>
        <p className="backup-note">{merge ? '仅合并同名、相距不超过 1 米且唯一匹配的井口。匹配 ' + plan.matched + ' 口，合并后共 ' + plan.data.points.length + ' 口。'
          : '将替换本机 ' + data.points.length + ' 口井及其井底、文档和备注。此操作无法撤销。'}</p>
      </>}
      {merge && data.points.length > 0 && preview.data.coordinateSystem && preview.data.coordinateSystem !== (data.coordinateSystem || defaultSystem) &&
        <p className="backup-note">坐标系不同，保留各井原经纬度。新增点仍用本机坐标系。</p>}
      <div className="row-actions">
        <button disabled={busy} onClick={() => { setPreview(null); setMessage(''); }}>取消</button>
        <button disabled={busy} className={merge ? 'confirm' : 'danger'} onClick={commit}>
          {busy ? '正在保存…' : !data.points.length ? '确认导入' : merge ? '确认合并' : '确认覆盖'}
        </button>
      </div>
    </> : <>
      <input ref={input} type="file" className="hidden-file-input" accept=".json,application/json,text/plain" onChange={readFile} />
      <button disabled={busy} className="primary-button" onClick={() => input.current?.click()}>选择备份文件</button>
      <p className="backup-note">支持电脑端「智慧钻井备份.json」、V2 清单及旧版 JSON。导入前可核对数量。</p>
      <details>
        <summary>粘贴 JSON 或导出本机数据</summary>
        <textarea className="mobile-textarea" value={text} onChange={event => setText(event.target.value)} placeholder="在此粘贴备份内容" />
        <div className="row-actions">
          <button disabled={busy || !text.trim()} onClick={() => prepare(text)}>预览导入</button>
          <button disabled={busy} onClick={() => { setText(serialize(data)); setMessage('已生成兼容旧版的 JSON，可全选复制。不含 AI 密钥。'); }}>导出到文本框</button>
        </div>
      </details>
    </>}
  </>;
}
