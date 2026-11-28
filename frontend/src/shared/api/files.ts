import { invoke } from '@tauri-apps/api/core';

export async function saveBytes(path: string, bytes: Uint8Array): Promise<void> {
  await invoke('save_bytes', { path, bytes: Array.from(bytes) });
}
