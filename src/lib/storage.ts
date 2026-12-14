import { Preferences } from '@capacitor/preferences';
import type { AppData } from '../types/data';
import { parseBackup, serialize } from './backup';
import { defaultSystem } from './geo';

const STORAGE_KEY = 'linjing-mobile-doc-ai-data';

export const defaultData: AppData = {
  groups: [{ id: 1, name: '默认分组' }],
  points: [],
  documents: {},
  coordinateSystem: defaultSystem,
  aiConfig: {
    apiKey: '',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat'
  }
};

export async function loadAppData(): Promise<AppData> {
  const { value } = await Preferences.get({ key: STORAGE_KEY });
  if (!value) return defaultData;
  const { data } = parseBackup(value);
  const config = JSON.parse(value).aiConfig;
  return { ...data, coordinateSystem: data.coordinateSystem || defaultSystem,
    aiConfig: { ...defaultData.aiConfig, ...config } };
}

export async function saveAppData(data: AppData) {
  await Preferences.set({ key: STORAGE_KEY, value: serialize(data, true) });
}

export function exportJson(data: AppData) {
  return serialize(data);
}

export function importJson(text: string) {
  return parseBackup(text).data;
}
