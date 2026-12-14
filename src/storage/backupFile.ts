import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { MAX_BACKUP_CHARS } from './backup';

/**
 * Android(네이티브) 백업 파일 입출력. 저장: 앱 캐시에 JSON을 쓰고 시스템 공유 시트로 보낸다(파일 앱·드라이브 등에 저장).
 * 불러오기: 시스템 파일 선택기. ※ Android 실기기에서는 아직 검증하지 못했다.
 */
export async function saveBackupFile(fileName: string, json: string): Promise<'saved' | 'unavailable'> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(json);
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Afterwave 백업 저장', UTI: 'public.json' });
  return 'saved';
}

export async function pickBackupFile(): Promise<{ name: string; text: string } | null> {
  const r = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (r.canceled || !r.result) return null;
  const f = r.result;
  if (typeof f.size === 'number' && f.size > MAX_BACKUP_CHARS) throw new Error('파일이 너무 커요. Afterwave 백업 파일이 아닌 것 같아요.');
  return { name: f.name, text: await f.text() };
}
