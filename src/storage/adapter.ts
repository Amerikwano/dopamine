/** 저장소 추상화. 웹은 localStorage, 앱(Capacitor) 단계에서 SQLite 구현을 같은 인터페이스로 추가한다. */
export interface StorageAdapter {
  load(): Promise<unknown | null>;
  save(data: unknown): Promise<void>;
  clear(): Promise<void>;
}
const KEY = 'dopamine-save-v1';
export const webStorage: StorageAdapter = {
  async load() { try { const t = localStorage.getItem(KEY); return t ? JSON.parse(t) : null; } catch { return null; } },
  async save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); localStorage.setItem(KEY + '-backup', JSON.stringify(d)); } catch { /* 저장 공간 없음 등 */ } },
  async clear() { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-backup'); } catch { /* noop */ } },
};
