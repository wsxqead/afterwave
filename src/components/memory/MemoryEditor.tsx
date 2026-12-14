import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ACTIVE_CHARACTERS } from '@/features/characters';
import { buildManualMemory } from '@/memory/build';
import { KIND_LABEL, MEMORY_KINDS, type Memory, type MemoryKind, type MemoryScope } from '@/memory/types';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { fontSize, fontWeight, radius, touch } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const MANUAL_KINDS = MEMORY_KINDS;

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: on ? c.accent : c.surfaceMuted }}>
      <Text style={{ color: on ? c.onAccent : c.text, fontSize: fontSize.small, fontWeight: on ? fontWeight.medium : fontWeight.regular }}>{label}</Text>
    </Pressable>
  );
}

/** 기억 직접 등록·수정 폼. 저장은 호출자가 한다(onSave가 실패하면 오류 문구를 던진다). */
export function MemoryEditor({ initial, onSave, onCancel }: { initial?: Memory; onSave: (m: Memory) => Promise<void>; onCancel: () => void }) {
  const { c } = useTheme();
  const [kind, setKind] = useState<MemoryKind>(initial?.kind ?? 'like');
  const [value, setValue] = useState(initial ? (initial.kind === 'schedule' || initial.kind === 'plan' ? initial.value : initial.value) : '');
  const [dateText, setDateText] = useState(initial?.date?.label ?? '');
  const [scope, setScope] = useState<MemoryScope>(initial?.scope === 'conversation' ? 'conversation' : (initial?.scope ?? 'user'));
  const [characterId, setCharacterId] = useState<string | undefined>(initial?.characterId ?? ACTIVE_CHARACTERS[0]?.id);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsDate = kind === 'schedule' || kind === 'plan';
  const fixedUser = kind === 'name' || kind === 'nickname';
  const input = { minHeight: touch, color: c.text, fontSize: fontSize.body, paddingHorizontal: 16, ...({ outlineStyle: 'none' } as object) };

  const save = async () => {
    const r = buildManualMemory({ kind, value, scope: initial?.scope === 'conversation' ? 'conversation' : scope, characterId, dateText }, Date.now(), initial);
    if (typeof r === 'string') return setError(r);
    setBusy(true);
    setError(null);
    try {
      await onSave(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <Section title={initial ? '기억 수정' : '기억 직접 등록'}>
        <View style={{ paddingVertical: 10 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
            {MANUAL_KINDS.map((k) => (
              <Chip key={k} label={KIND_LABEL[k]} on={kind === k} onPress={() => setKind(k)} />
            ))}
          </ScrollView>
        </View>
        <TextInput value={value} onChangeText={setValue} placeholder={kind === 'birthday' ? '예: 5월 10일' : kind === 'note' ? '기억할 내용' : '내용'} placeholderTextColor={c.textFaint} maxLength={120} accessibilityLabel="기억 내용" style={input} />
        {needsDate ? <TextInput value={dateText} onChangeText={setDateText} placeholder="날짜(예: 내일, 다음 주, 12월 25일)" placeholderTextColor={c.textFaint} accessibilityLabel="기억 날짜" style={input} /> : null}
        {fixedUser || initial?.scope === 'conversation' ? null : (
          <View style={{ paddingVertical: 10, gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 16 }}>
              <Chip label="모든 캐릭터" on={scope === 'user'} onPress={() => setScope('user')} />
              <Chip label="한 캐릭터만" on={scope === 'character'} onPress={() => setScope('character')} />
            </View>
            {scope === 'character' ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
                {ACTIVE_CHARACTERS.map((ch) => (
                  <Chip key={ch.id} label={ch.nameKo} on={characterId === ch.id} onPress={() => setCharacterId(ch.id)} />
                ))}
              </ScrollView>
            ) : null}
          </View>
        )}
      </Section>
      {error ? <Text accessibilityRole="alert" style={{ color: c.danger, fontSize: fontSize.small }}>{error}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button label="취소" variant="ghost" onPress={onCancel} />
        <Button label={busy ? '저장 중…' : '저장'} disabled={busy} onPress={() => void save()} />
      </View>
    </View>
  );
}
