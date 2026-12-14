import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { getCharacter } from '@/features/characters';
import { CATEGORY_LABEL, LOREBOOK, type LoreEntry } from '@/lorebook';
import { compact, normalize } from '@/engines/dialogue/normalize';
import { Section } from '@/components/Section';
import { ListRow } from '@/components/ListRow';
import { Notice } from '@/components/Notice';
import { fontSize, koWrap, touch } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const PROV: Record<LoreEntry['provenance'], string> = { official: '공식', source: '정리된 자료', fan: '팬 자료', ai: 'AI 추정', fictional: 'Afterwave 가상 설정', unknown: '출처 미확인' };

/** 로어북(원작 자료·Afterwave 설정). 사용자 기억과 달리 읽기 전용이며 앱에 포함된 정적 데이터다. */
export function LoreList() {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const key = compact(normalize(q));
  const list = LOREBOOK.filter((e) => !key || compact(normalize([e.name, ...e.aliases, ...e.keywords, e.summary].join(' '))).includes(key));
  return (
    <View style={{ gap: 16 }}>
      <Notice title="원작·세계관 자료 (읽기 전용)">사용자 기억과는 별개의 앱 내장 자료예요. 연구 문서에서 확인된 내용만 새 문장으로 정리했고 아직 초안이에요. 캐릭터가 이 중 무엇을 아는지는 캐릭터마다 달라요.</Notice>
      <Section>
        <TextInput value={q} onChangeText={setQ} placeholder="로어북 검색" placeholderTextColor={c.textFaint} accessibilityLabel="로어북 검색" style={{ minHeight: touch, paddingHorizontal: 16, color: c.text, fontSize: fontSize.body, ...({ outlineStyle: 'none' } as object) }} />
      </Section>
      <Section title={`항목 · ${list.length}`}>
        {list.length === 0 ? <Text style={{ color: c.textDim, padding: 16 }}>찾는 항목이 없어요.</Text> : null}
        {list.map((e) => (
          <View key={e.id}>
            <ListRow title={e.name} subtitle={`${e.origin === 'afterwave' ? 'Afterwave 설정' : '원작'} · ${CATEGORY_LABEL[e.category]}`} onPress={() => setOpen(open === e.id ? null : e.id)} accessibilityRole="button" />
            {open === e.id ? (
              <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 6 }}>
                <Text style={{ color: c.text, fontSize: fontSize.small, lineHeight: 19, ...koWrap }}>{e.summary}</Text>
                <Text style={{ color: c.textDim, fontSize: fontSize.small }}>
                  {PROV[e.provenance]} · 신뢰도 {e.reliability === 'high' ? '높음' : e.reliability === 'medium' ? '보통' : '낮음'} · 검수 {e.review === 'draft' ? '전(초안)' : e.review}
                </Text>
                {e.sourceIds.length ? <Text style={{ color: c.textFaint, fontSize: fontSize.small }}>근거: {e.sourceIds.join(', ')} (research 문서 §14)</Text> : null}
                <Text style={{ color: c.textDim, fontSize: fontSize.small }}>아는 캐릭터: {e.knownBy.map((id) => getCharacter(id)?.nameKo ?? id).join(', ') || '없음'}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </Section>
    </View>
  );
}
