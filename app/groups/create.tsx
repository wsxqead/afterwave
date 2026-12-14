import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { ACTIVE_CHARACTERS, displayNameEn } from '@/features/characters';
import { GROUP_MIN_PARTICIPANTS, groupMaxParticipants } from '@/features/chat/policy';
import { Screen } from '@/components/Screen';
import { Header } from '@/components/Header';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { Section } from '@/components/Section';
import { useChat } from '@/stores/chat';
import { fontSize, fontWeight, touch } from '@/theme/tokens';
import { useCharacterTheme, useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';
import type { Character } from '@/types';

export default function NewGroup() {
  const router = useRouter();
  const { c } = useTheme();
  const s = useStyles(styles);
  const [name, setName] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const max = groupMaxParticipants();
  const valid = sel.length >= GROUP_MIN_PARTICIPANTS && sel.length <= max;
  const toggle = (id: string) => setSel((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < max ? [...cur, id] : cur));

  const create = () => {
    const ordered = ACTIVE_CHARACTERS.filter((ch) => sel.includes(ch.id)).map((ch) => ch.id);
    const id = useChat.getState().createGroup(name.trim() || '새 단체방', ordered);
    if (id) router.replace(`/chats/${id}`);
  };

  return (
    <Screen>
      <Header title="새 단체방" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 22, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <Section title="이름">
          <View style={{ paddingHorizontal: 16 }}>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="새 단체방"
              placeholderTextColor={c.textFaint}
              maxLength={24}
              style={s.input}
              accessibilityLabel="단체방 이름"
            />
          </View>
        </Section>
        <Section title={`참여 캐릭터 · ${sel.length}/${max}`} footer={`최소 ${GROUP_MIN_PARTICIPANTS}명, 최대 ${max}명을 선택해요.`}>
          {ACTIVE_CHARACTERS.map((ch) => (
            <Pick key={ch.id} character={ch} on={sel.includes(ch.id)} onPress={() => toggle(ch.id)} />
          ))}
        </Section>
      </ScrollView>
      <View style={s.footer}>
        <Button
          label={valid ? `${sel.length}명으로 단체방 만들기` : `${GROUP_MIN_PARTICIPANTS}명 이상 선택해 주세요`}
          disabled={!valid}
          onPress={create}
          block
        />
      </View>
    </Screen>
  );
}

function Pick({ character, on, onPress }: { character: Character; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const th = useCharacterTheme(character);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={character.nameKo}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: on ? c.selected : 'transparent' }}
    >
      <Avatar character={character} size={42} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: fontWeight.semibold, fontSize: fontSize.body }}>{character.nameKo}</Text>
        <Text style={{ color: c.textFaint, fontSize: fontSize.small - 1 }}>{displayNameEn(character)}</Text>
      </View>
      <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 0 : 1.5, borderColor: c.textFaint, backgroundColor: on ? th.fill : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {on ? <Check size={15} color={th.onFill} /> : null}
      </View>
    </Pressable>
  );
}

const styles = (t: Theme) => ({
  input: { minHeight: touch + 4, color: t.c.text, fontSize: fontSize.body, ...({ outlineStyle: 'none' } as object) },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: t.c.divider, backgroundColor: t.c.bg },
});
