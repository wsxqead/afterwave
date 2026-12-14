import { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import { confirmDestructive } from '@/utils/confirm';
import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { useChat } from '@/stores/chat';
import {
  backupFileName,
  clearConversationsNow,
  createBackupData,
  deleteConversationNow,
  getStorageStats,
  resetAllNow,
  restoreBackupNow,
  usePersistence,
  type StorageStats,
} from '@/storage';
import { parseBackup } from '@/storage/backup';
import { pickBackupFile, saveBackupFile } from '@/storage/backupFile';
import { formatBytes } from '@/utils/format';
import { fontSize } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const KIND_LABEL = { sqlite: 'SQLite (이 기기)', indexeddb: 'IndexedDB (이 브라우저)', memory: '메모리' } as const;

export default function Data() {
  const { c } = useTheme();
  const status = usePersistence((s) => s.status);
  const kind = usePersistence((s) => s.kind);
  const conversations = useChat((s) => s.conversations);
  const messages = useChat((s) => s.messages);
  const [stats, setStats] = useState<StorageStats | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const convCount = Object.keys(conversations).length;
  const msgCount = Object.values(messages).reduce((n, l) => n + l.length, 0);
  const refresh = useCallback(() => {
    getStorageStats().then(setStats, () => setStats(null));
  }, []);
  useEffect(refresh, [refresh, convCount, msgCount, status]);

  /** 작업을 실행하고 결과·오류를 화면에 보여준다(웹에서는 Alert를 쓸 수 없다) */
  const run = async (okText: string, fn: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    try {
      const extra = await fn();
      setResult({ ok: true, text: extra || okText });
    } catch (e) {
      setResult({ ok: false, text: `실패했어요: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const exportBackup = () =>
    run('백업 파일을 만들었어요.', async () => {
      const r = await saveBackupFile(backupFileName(), JSON.stringify(createBackupData(), null, 1));
      if (r === 'unavailable') throw new Error('이 기기에서는 파일 공유를 사용할 수 없어요.');
    });

  const importBackup = async () => {
    if (busy) return;
    setResult(null);
    let file: { name: string; text: string } | null;
    try {
      file = await pickBackupFile();
    } catch (e) {
      setResult({ ok: false, text: `파일을 읽지 못했어요: ${e instanceof Error ? e.message : String(e)}` });
      return;
    }
    if (!file) return;
    const picked = file;
    // 검증을 통과한 파일만 복원 확인을 띄운다. 검증은 어떤 데이터도 바꾸지 않는다.
    const parsed = parseBackup(picked.text);
    if (!parsed.ok) {
      setResult({ ok: false, text: `복원하지 않았어요. ${parsed.error} 기존 데이터는 그대로예요.` });
      return;
    }
    const { direct, group, messages: n, memories: mc } = parsed.summary;
    confirmDestructive(
      '백업에서 복원할까요?',
      `파일: ${picked.name}\n개인 ${direct}개 · 단체 ${group}개 · 메시지 ${n}개 · ${mc === null ? '기억 정보 없음(현재 기억 유지)' : `기억 ${mc}개`}\n\n현재 대화와 설정이 이 백업의 내용으로 교체돼요.${mc === null ? '' : ' 현재 기억도 백업의 기억으로 바뀌어요.'}`,
      '복원',
      () =>
        void run('', async () => {
          const r = await restoreBackupNow(picked.text);
          if (!r.ok) throw new Error(r.error);
          return `복원했어요. 개인 ${r.summary.direct}개 · 단체 ${r.summary.group}개 · 메시지 ${r.summary.messages}개 · 기억 ${r.summary.memories}개`;
        }),
    );
  };

  const list = Object.values(conversations).sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <SubScreen title="데이터 관리">
      <Section
        title="저장 현황"
        footer={
          status === 'memory-only'
            ? '저장소를 열지 못해 저장 없이 실행 중이에요. 앱을 닫으면 사라져요.'
            : '대화와 설정은 이 기기(브라우저)에만 저장되고 서버로 전송되지 않아요.'
        }
      >
        <ListRow title="저장 방식" value={kind ? KIND_LABEL[kind] : '저장 안 함'} />
        <ListRow title="개인 대화방" value={`${stats?.direct ?? '-'}개`} />
        <ListRow title="단체 대화방" value={`${stats?.group ?? '-'}개`} />
        <ListRow title="전체 메시지" value={`${stats?.messages ?? '-'}개`} />
        <ListRow title="저장된 기억" value={`${stats?.memories ?? '-'}개`} />
        <ListRow title="사용 용량" value={stats?.usedBytes != null ? `${formatBytes(stats.usedBytes)}${stats.quotaBytes ? ` / ${formatBytes(stats.quotaBytes)}` : ''}` : '확인할 수 없어요'} />
      </Section>

      <Section title="백업과 복원" footer="JSON 파일 하나에 프로필·설정·대화방·메시지·기억이 담겨요. 캐릭터 이미지, 대화 패턴, 로어북은 포함되지 않아요. 이전 버전(기억이 없는) 백업도 복원할 수 있고, 그 경우 현재 기억은 유지돼요. PC 웹과 Android 사이에서 이 파일을 직접 옮겨 복원할 수 있어요.">
        <ListRow title="백업 파일 만들기" onPress={busy ? undefined : exportBackup} />
        <ListRow title="백업에서 복원" subtitle="현재 데이터를 백업 내용으로 교체해요" onPress={busy ? undefined : () => void importBackup()} />
      </Section>

      {result ? (
        <Notice title={result.ok ? '완료' : '오류'}>{result.text}</Notice>
      ) : null}

      <Section title="대화방 삭제" footer="선택한 대화방과 그 메시지만 지워요. 그 단체방 안에서만 쓰던 기억은 함께 지워지고, 공통·캐릭터별 기억은 남아요(원본 대화 연결만 끊겨요). 프로필과 설정도 유지돼요.">
        {list.length === 0 ? (
          <Text style={{ color: c.textDim, fontSize: fontSize.body, padding: 16 }}>대화방이 없어요.</Text>
        ) : (
          list.map((conv) => (
            <ListRow
              key={conv.id}
              title={conv.title}
              subtitle={`${conv.kind === 'group' ? '단체' : '개인'} · 메시지 ${messages[conv.id]?.length ?? 0}개`}
              danger
              onPress={() =>
                confirmDestructive('이 대화방을 삭제할까요?', `"${conv.title}"과(와) 모든 메시지가 삭제되며 되돌릴 수 없어요.`, '삭제', () =>
                  void run('대화방을 삭제했어요.', () => deleteConversationNow(conv.id)),
                )
              }
            />
          ))
        )}
      </Section>

      <Section title="전체 삭제" footer="모든 대화 기록 삭제는 프로필과 설정, 공통·캐릭터별 기억을 유지해요(단체방 전용 기억은 지워져요). 전체 데이터 초기화는 프로필·설정·기억까지 모두 처음 상태로 되돌려요.">
        <ListRow
          title="모든 대화 기록 삭제"
          danger
          onPress={
            convCount === 0
              ? undefined
              : () =>
                  confirmDestructive('모든 대화 기록을 지울까요?', '모든 대화방과 메시지가 삭제되며 되돌릴 수 없어요. 프로필·설정·공통/캐릭터별 기억은 유지돼요.', '삭제', () =>
                    void run('모든 대화 기록을 삭제했어요.', clearConversationsNow),
                  )
          }
        />
        <ListRow
          title="전체 데이터 초기화"
          danger
          onPress={() =>
            confirmDestructive('전체 데이터를 초기화할까요?', '대화 기록, 프로필, 모든 설정, 저장된 기억이 삭제되고 처음 상태로 돌아가요. 되돌릴 수 없어요.\n\n필요하면 먼저 백업 파일을 만들어 두세요.', '계속', () =>
              confirmDestructive('정말 초기화할까요?', '마지막 확인이에요. 이 기기에 저장된 Afterwave 데이터가 모두 사라져요.', '모두 삭제', () =>
                void run('전체 데이터를 초기화했어요.', resetAllNow),
              ),
            )
          }
        />
      </Section>
    </SubScreen>
  );
}
