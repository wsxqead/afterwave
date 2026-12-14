import { MAX_BACKUP_CHARS } from './backup';

/** 웹 백업 파일 입출력: 다운로드(Blob)와 파일 선택(input[type=file]). */
export async function saveBackupFile(fileName: string, json: string): Promise<'saved' | 'unavailable'> {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}

export function pickBackupFile(): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    input.setAttribute('data-testid', 'backup-file-input');
    document.body.appendChild(input);
    const cleanup = () => input.remove();
    input.addEventListener('cancel', () => {
      cleanup();
      resolve(null);
    });
    input.addEventListener('change', () => {
      const f = input.files?.[0];
      cleanup();
      if (!f) return resolve(null);
      if (f.size > MAX_BACKUP_CHARS) return reject(new Error('파일이 너무 커요. Afterwave 백업 파일이 아닌 것 같아요.'));
      f.text().then((text) => resolve({ name: f.name, text }), reject);
    });
    input.click();
  });
}
