import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput } from 'react-native';
import { SubScreen } from '@/components/SubScreen';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { Segmented } from '@/components/Segmented';
import { Button } from '@/components/Button';
import { MemoryItem } from '@/components/memory/MemoryItem';
import { MemoryEditor } from '@/components/memory/MemoryEditor';
import { LoreList } from '@/components/memory/LoreList';
import { getCharacter } from '@/features/characters';
import { display } from '@/engines/dialogue/memoryLayer';
import { compact, normalize } from '@/engines/dialogue/normalize';
import { KIND_LABEL, MEMORY_KINDS, type Memory, type MemoryKind } from '@/memory/types';
import { deleteMemoriesNow, saveMemoryNow } from '@/storage';
import { useMemories } from '@/stores/memory';
import { useSettings } from '@/stores/settings';
import { confirmDestructive } from '@/utils/confirm';
import { fontSize, radius, touch } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const AUTO_FOOTER = '켜면 대화에서 알려 준 이름·생일·취향·일정 같은 명시적인 말을 규칙으로 찾아 기억해요. 꺼도 “이건 기억해 줘”라고 직접 요청한 내용은 저장돼요. 비밀번호·카드 번호 같은 정보는 어떤 경우에도 저장하지 않아요.';

type Tab = 'common' | 'character' | 'lore';

/** 기억 관리: 사용자 기억(공통·캐릭터별)과 로어북(원작 자료)을 구분해 보여준다. */
export default function Memory() {
  const { c } = useTheme();
  const memories = useMemories((s) => s.memories);
  const autoSave = useSettings((s) => s.memoryAutoSave);
  const [tab, setTab] = useState<Tab>('common');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<MemoryKind | 'all'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Memory | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const key = compact(normalize(q));
  const match = (m: Memory) => (kind === 'all' || m.kind === kind) && (!key || compact(normalize(`${display(m)} ${m.subject} ${KIND_LABEL[m.kind]}`)).includes(key));
  const common = useMemo(() => memories.filter((m) => m.scope === 'user' && match(m)), [memories, kind, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const byChar = useMemo(() => {
    const groups = new Map<string, Memory[]>();
    for (const m of memories) {
      if (m.scope === 'user' || !match(m)) continue;
      const g = m.scope === 'character' ? (m.characterId ?? '?') : 'group';
      groups.set(g, [...(groups.get(g) ?? []), m]);
    }
    return [...groups.entries()];
  }, [memories, kind, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = (m: Memory) =>
    confirmDestructive('이 기억을 지울까요?', `“${display(m)}”을(를) 잊어요. 이미 내보낸 백업 파일에는 남아 있어요.`, '삭제', () => {
      setError(null);
      deleteMemoriesNow([m.id]).catch((e) => setError(e instanceof Error ? e.message : String(e)));
    });
  const removeMany = (title: string, list: Memory[]) =>
    list.length &&
    confirmDestructive(title, `기억 ${list.length}개가 삭제되며 되돌릴 수 없어요. 이미 내보낸 백업 파일에는 남아 있어요.`, '삭제', () => {
      setError(null);
      deleteMemoriesNow(list.map((m) => m.id)).catch((e) => setError(e instanceof Error ? e.message : String(e)));
    });

  if (editing)
    return (
      <SubScreen title="기억 관리">
        <MemoryEditor
          initial={editing === 'new' ? undefined : editing}
          onCancel={() => setEditing(null)}
          onSave={async (m) => {
            await saveMemoryNow(m);
            setEditing(null);
          }}
        />
      </SubScreen>
    );

  const row = (m: Memory) => <MemoryItem key={m.id} memory={m} open={open === m.id} onToggle={() => setOpen(open === m.id ? null : m.id)} onEdit={() => setEditing(m)} onDelete={() => remove(m)} />;
  const allUser = memories.filter((m) => m.scope === 'user');

  return (
    <SubScreen title="기억 관리">
      <Section title="자동 저장" footer={AUTO_FOOTER}>
        <ListRow
          title="대화에서 자동으로 기억"
          onPress={() => useSettings.getState().setMemoryAutoSave(!autoSave)}
          accessibilityRole="switch"
          right={<Switch accessibilityLabel="기억 자동 저장" value={autoSave} onValueChange={(v) => useSettings.getState().setMemoryAutoSave(v)} trackColor={{ true: c.accent, false: c.surfaceMuted }} />}
        />
      </Section>

      <Segmented<Tab>
        options={[['common', '내 기억'], ['character', '캐릭터별'], ['lore', '로어북']]}
        value={tab}
        onChange={(t) => {
          setTab(t);
          setOpen(null);
        }}
      />

      {tab === 'lore' ? (
        <LoreList />
      ) : (
        <>
          <Section>
            <TextInput value={q} onChangeText={setQ} placeholder="기억 검색" placeholderTextColor={c.textFaint} accessibilityLabel="기억 검색" style={{ minHeight: touch, paddingHorizontal: 16, color: c.text, fontSize: fontSize.body, ...({ outlineStyle: 'none' } as object) }} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16, paddingVertical: 10 }}>
              {(['all', ...MEMORY_KINDS] as const).map((k) => (
                <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: kind === k }} onPress={() => setKind(k)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: kind === k ? c.accent : c.surfaceMuted }}>
                  <Text style={{ color: kind === k ? c.onAccent : c.text, fontSize: fontSize.small }}>{k === 'all' ? '전체' : KIND_LABEL[k]}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
          <Button label="기억 직접 등록" variant="secondary" onPress={() => setEditing('new')} />
          {error ? <Notice title="처리하지 못했어요">{error}</Notice> : null}

          {tab === 'common' ? (
            <Section title={`모든 캐릭터가 아는 기억 · ${common.length}`} footer="이름·호칭처럼 모든 캐릭터에게 공통으로 쓰는 정보예요. 대화 기록을 지워도 남아요.">
              {common.length === 0 ? <Text style={{ color: c.textDim, fontSize: fontSize.body, padding: 16 }}>{memories.some((m) => m.scope === 'user') ? '조건에 맞는 기억이 없어요.' : '아직 없어요. 이름을 알려 주거나 직접 등록해 보세요.'}</Text> : common.map(row)}
            </Section>
          ) : byChar.length === 0 ? (
            <Section title="캐릭터별 기억">
              <Text style={{ color: c.textDim, fontSize: fontSize.body, padding: 16 }}>{memories.some((m) => m.scope !== 'user') ? '조건에 맞는 기억이 없어요.' : '아직 없어요. 캐릭터와 대화하며 알려 주면 그 캐릭터만 기억해요.'}</Text>
            </Section>
          ) : (
            byChar.map(([g, list]) => (
              <Section
                key={g}
                title={`${g === 'group' ? '단체방' : (getCharacter(g)?.nameKo ?? g)} · ${list.length}`}
                footer={g === 'group' ? '그 단체방 안에서만 쓰는 기억이에요. 대화방을 삭제하면 함께 삭제돼요.' : '이 캐릭터와의 개인 대화에서만 쓰는 기억이에요. 다른 캐릭터와 단체방에서는 쓰지 않아요.'}
              >
                {list.map(row)}
              </Section>
            ))
          )}

          <Section title="삭제" footer="대화방을 삭제하면 그 단체방의 기억은 지워지고, 공통·캐릭터별 기억은 남아요(원본 대화 연결만 끊겨요). 전체 데이터 초기화는 모든 기억을 지워요.">
            <ListRow title="공통 기억 모두 삭제" danger onPress={allUser.length ? () => removeMany('공통 기억을 모두 지울까요?', allUser) : undefined} />
            {[...new Set(memories.filter((m) => m.scope === 'character').map((m) => m.characterId!))].map((id) => (
              <ListRow key={id} title={`${getCharacter(id)?.nameKo ?? id} 전용 기억 모두 삭제`} danger onPress={() => removeMany(`${getCharacter(id)?.nameKo ?? id}의 기억을 모두 지울까요?`, memories.filter((m) => m.scope === 'character' && m.characterId === id))} />
            ))}
          </Section>
        </>
      )}
    </SubScreen>
  );
}
