import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { ACTIVE_CHARACTERS, displayNameEn } from '@/features/characters';
import { GROUP_MIN_PARTICIPANTS, groupMaxParticipants } from '@/features/chat/policy';
import { Screen } from '@/components/Screen';
import { Header } from '@/components/Header';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { useChat } from '@/stores/chat';
import { colors, radius, touch, type as t } from '@/theme/tokens';

export default function NewGroup() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const max = groupMaxParticipants();
  const valid = sel.length >= GROUP_MIN_PARTICIPANTS && sel.length <= max;
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < max ? [...s, id] : s));

  const create = () => {
    const ordered = ACTIVE_CHARACTERS.filter((c) => sel.includes(c.id)).map((c) => c.id);
    const id = useChat.getState().createGroup(name.trim() || '새 단체방', ordered);
    if (id) router.replace(`/chats/${id}`);
  };

  return (
    <Screen>
      <Header title="새 단체방" />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 8 }}>
          <Text style={t.h2}>단체방 이름</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="새 단체방"
            placeholderTextColor={colors.textFaint}
            maxLength={24}
            style={styles.input}
            accessibilityLabel="단체방 이름"
          />
        </View>
        <View style={{ gap: 10 }}>
          <View style={styles.between}>
            <Text style={t.h2}>참여 캐릭터</Text>
            <Text style={{ color: valid ? colors.lavender : colors.textFaint, fontWeight: '700' }}>
              {sel.length}/{max}
            </Text>
          </View>
          <Text style={t.dim}>
            최소 {GROUP_MIN_PARTICIPANTS}명, 최대 {max}명을 선택하세요.
          </Text>
          {ACTIVE_CHARACTERS.map((c) => {
            const on = sel.includes(c.id);
            return (
              <Pressable
                key={c.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => toggle(c.id)}
                style={[styles.item, on && { borderColor: colors.lavender, backgroundColor: 'rgba(185,168,255,0.12)' }]}
              >
                <Avatar character={c} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>{c.nameKo}</Text>
                  <Text style={{ color: colors.textFaint, fontSize: 12 }}>{displayNameEn(c)}</Text>
                </View>
                <View style={[styles.check, on && { backgroundColor: colors.lavender, borderColor: colors.lavender }]}>
                  {on ? <Check size={16} color="#14112E" /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={valid ? `${sel.length}명으로 단체방 만들기` : `${GROUP_MIN_PARTICIPANTS}명 이상 선택해 주세요`}
          disabled={!valid}
          onPress={create}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: touch,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    color: colors.text,
    fontSize: 15,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.textFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: colors.border },
});
