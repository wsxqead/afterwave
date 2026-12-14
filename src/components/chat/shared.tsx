import { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { RefreshCw } from 'lucide-react-native';
import type { DialogueDebug } from '@/types';
import { useSettings } from '@/stores/settings';
import { fontSize } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** 초안 패턴·Mock 응답 표시는 개발자 진단 모드에서만 보인다. */
export function DevTag({ mock, patternId, prefix = '' }: { mock: boolean; patternId?: string; prefix?: string }) {
  const on = useSettings((s) => s.devDiagnostics);
  if (!on) return null;
  return <>{mock ? `${prefix}Mock 응답` : patternId ? `${prefix}초안 패턴` : ''}</>;
}

export function DevTagLine({ mock, patternId }: { mock: boolean; patternId?: string }) {
  const on = useSettings((s) => s.devDiagnostics);
  const { c } = useTheme();
  if (!on) return null;
  return <Text style={{ color: c.textFaint, fontSize: fontSize.caption }}>{mock ? 'Mock 응답 · 원작 재현 아님' : patternId ? '초안 패턴 · 검수 전' : ''}</Text>;
}

/** 개발 진단: 설정 > 개발자 > 진단 표시를 켠 경우에만 보인다 (기본 꺼짐) */
export function DiagLine({ debug }: { debug?: DialogueDebug }) {
  const on = useSettings((s) => s.devDiagnostics);
  const { c } = useTheme();
  if (!on || !debug) return null;
  const text = `${debug.matchFailed ? 'MISS' : 'HIT'} ${debug.patternId ?? '-'} · ${debug.intent ?? '-'} · ${debug.score.toFixed(2)}/${debug.threshold} · ${debug.responseId ?? '-'} · ${debug.emotion} · ${debug.reason} · 문맥 ${debug.usedContext ? '사용' : '없음'}${debug.focus ? ` · 기준 절「${debug.focus}」` : ''}`;
  const m = debug.memory;
  const memText = m ? `기억·문맥: 주제 ${m.topic ?? '-'}${m.resolved ? ` · 풀어쓴 문장「${m.resolved}」` : ''} · 이벤트 ${m.events.join(',') || '없음'} · 사용한 기억 ${m.used.length}개${m.lore ? ` · 로어북 ${m.lore}` : ''}${m.notes.length ? ` · ${m.notes.join(' / ')}` : ''}` : null;
  return (
    <Text accessibilityLabel="진단 정보" style={{ color: c.textFaint, fontSize: 10, marginTop: 2 }}>
      {text}
      {memText ? `\n${memText}` : ''}
    </Text>
  );
}

/** 입력 중 표시(점 세 개) */
export function Dots({ color }: { color?: string }) {
  const { c } = useTheme();
  const [n, setN] = useState(1);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x % 3) + 1), 350);
    return () => clearInterval(t);
  }, []);
  return (
    <Text accessibilityLabel="입력 중" style={{ color: color ?? c.textDim, fontSize: 18, letterSpacing: 2, minWidth: 34, lineHeight: 22 }}>
      {'•'.repeat(n)}
    </Text>
  );
}

/** 마지막 응답 아래의 작은 보조 동작: 응답 다시 생성 */
export function RegenLink({ onPress, color }: { onPress: () => void; color?: string }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="응답 다시 생성" onPress={onPress} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28, alignSelf: 'flex-start' }}>
      <RefreshCw color={color ?? c.textFaint} size={13} />
      <Text style={{ color: color ?? c.textFaint, fontSize: fontSize.caption + 1 }}>다시 생성</Text>
    </Pressable>
  );
}
