// Android: statements shared to Dripcheck ("Share → Dripcheck") or opened with it.
// The native side (ShareTargetPlugin.java) reads the file on the phone; nothing is uploaded.
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

interface SharedFile { name: string; type: string | null; data: string }
interface ShareTarget {
  takePending(): Promise<{ files: SharedFile[] }>;
  addListener(event: 'shared', cb: (e: { files: SharedFile[] }) => void): Promise<PluginListenerHandle>;
}

const toFile = (f: SharedFile) => {
  const bin = atob(f.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], f.name, { type: f.type ?? '' });
};

/** Calls onFiles with any statements shared to the app, now and later. Returns a cleanup function. */
export function listenForSharedFiles(onFiles: (files: File[]) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const plugin = registerPlugin<ShareTarget>('ShareTarget');
  let handle: PluginListenerHandle | undefined;
  let stopped = false;
  plugin.takePending().then(r => { if (!stopped && r.files.length) onFiles(r.files.map(toFile)); }).catch(() => {});
  plugin.addListener('shared', e => { if (e.files.length) onFiles(e.files.map(toFile)); }).then(h => { if (stopped) h.remove(); else handle = h; });
  return () => { stopped = true; handle?.remove(); };
}
