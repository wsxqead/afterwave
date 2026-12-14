import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { Send, Square } from 'lucide-react-native';
import { fontSize } from '@/theme/tokens';
import { useStyles, useTheme, type Theme } from '@/theme/ThemeProvider';

const MIN_H = 40;
const MAX_H = 120;

interface Props {
  busy: boolean;
  onSend: (t: string) => void;
  onStop: () => void;
  placeholder: string;
  /** 보내기 버튼 색(캐릭터 포인트색). 없으면 앱 공통 포인트색 */
  fill?: { fill: string; onFill: string };
  /** 장면 위에 얹을 때처럼 배경 없이 쓸 때 */
  flat?: boolean;
}

/** 입력창: 기본 한 줄이고 여러 줄을 쓰면 자연스럽게 늘어난다. 응답 중에는 중단 버튼으로 바뀐다. */
export function Composer({ busy, onSend, onStop, placeholder, fill, flat }: Props) {
  const { c } = useTheme();
  const s = useStyles(styles);
  const [text, setText] = useState('');
  const [h, setH] = useState(MIN_H);
  const canSend = text.trim().length > 0;
  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText('');
    setH(MIN_H);
  };
  const bg = fill?.fill ?? c.accent;
  const fg = fill?.onFill ?? c.onAccent;
  return (
    <View style={[s.bar, !flat && s.barBorder]}>
      <TextInput
        value={text}
        onChangeText={(v) => {
          setText(v);
          if (!v) setH(MIN_H);
        }}
        onContentSizeChange={(e) => setH(Math.min(MAX_H, Math.max(MIN_H, Math.ceil(e.nativeEvent.contentSize.height) + (Platform.OS === 'web' ? 0 : 18))))}
        placeholder={placeholder}
        placeholderTextColor={c.textFaint}
        multiline
        numberOfLines={1}
        style={[s.input, { height: h }]}
        accessibilityLabel="메시지 입력"
      />
      {busy ? (
        <Pressable accessibilityRole="button" accessibilityLabel="응답 중단" onPress={onStop} style={[s.send, { backgroundColor: c.dangerSoft }]}>
          <Square size={15} color={c.danger} fill={c.danger} />
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="전송" disabled={!canSend} onPress={submit} style={[s.send, { backgroundColor: canSend ? bg : c.disabledBg }]}>
          <Send size={18} color={canSend ? fg : c.disabledText} />
        </Pressable>
      )}
    </View>
  );
}

const styles = (t: Theme) => ({
  bar: { flexDirection: 'row' as const, alignItems: 'flex-end' as const, gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: t.c.bg },
  barBorder: { borderTopWidth: 1, borderTopColor: t.c.divider },
  input: {
    flex: 1,
    minHeight: MIN_H,
    maxHeight: MAX_H,
    backgroundColor: t.c.surfaceMuted,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 9,
    paddingBottom: 9,
    color: t.c.text,
    fontSize: fontSize.body,
    lineHeight: 21,
    // 웹에서 입력창 기본 테두리·크기 조절 손잡이 제거
    ...({ outlineStyle: 'none', outlineWidth: 0, resize: 'none' } as object),
  },
  send: { width: MIN_H, height: MIN_H, borderRadius: MIN_H / 2, alignItems: 'center' as const, justifyContent: 'center' as const },
});
