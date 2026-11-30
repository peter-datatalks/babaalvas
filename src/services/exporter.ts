import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { dayKey } from '../lib/time';

function writeFile(name: string, contents: string): File {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(contents);
  return file;
}

/** Browser: trigger a normal file download. */
function downloadInBrowser(name: string, contents: string, mimeType: string) {
  const blob = new Blob([contents], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareTextFile(name: string, contents: string, mimeType: string, uti: string, dialogTitle: string) {
  if (Platform.OS === 'web') {
    downloadInBrowser(name, contents, mimeType);
    return;
  }
  const file = writeFile(name, contents);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('A megosztás ezen az eszközön nem érhető el.');
  }
  await Sharing.shareAsync(file.uri, { mimeType, UTI: uti, dialogTitle });
}

export function exportFileName(prefix: string, ext: string, now = Date.now()) {
  return `${prefix}-${dayKey(now)}.${ext}`;
}

/** Let the user pick a backup file; returns its text or null if cancelled. */
export async function pickBackupText(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  if (Platform.OS === 'web') {
    const webFile = (asset as { file?: Blob }).file;
    return webFile ? webFile.text() : (await fetch(asset.uri)).text();
  }
  return new File(asset.uri).text();
}
