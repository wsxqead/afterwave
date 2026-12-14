import type { Emotion } from '@/types';
import worldJson from '../../lorebook/world.json';
import { compact, normalize } from '@/engines/dialogue/normalize';

/**
 * 공통 로어북(정적 데이터). 사용자 기억과 분리되며, 같은 세계관 정보를 캐릭터마다 복제하지 않는다.
 * 어떤 캐릭터가 그 사실을 아는지는 knownBy가, 어떻게 말하는지는 says[characterId]가 정한다.
 * 새 캐릭터를 추가할 때: 연구 문서에서 확인된 항목만 knownBy에 그 캐릭터 id를 넣고 says를 그 캐릭터의 말투로 쓴다.
 */
export interface LoreEntry {
  id: string;
  name: string;
  aliases: string[];
  category: 'person' | 'place' | 'organization' | 'term' | 'item' | 'concept' | 'event';
  relatedCharacters: string[];
  keywords: string[];
  summary: string;
  origin: 'canon' | 'afterwave';
  provenance: 'official' | 'source' | 'fan' | 'ai' | 'fictional' | 'unknown';
  sourceIds: string[];
  reliability: 'high' | 'medium' | 'low';
  review: 'draft' | 'sample-reviewed' | 'approved' | 'rejected';
  storyTime: { afterCutoff: boolean };
  knownBy: string[];
  says: Record<string, string[]>;
}

export const LOREBOOK: readonly LoreEntry[] = (worldJson.entries as unknown as LoreEntry[]).filter((e) => e.review !== 'rejected');

export const CATEGORY_LABEL: Record<LoreEntry['category'], string> = { person: '인물', place: '장소', organization: '조직', term: '용어', item: '물건', concept: '개념', event: '사건' };

const terms = (e: LoreEntry) => [e.name, ...e.aliases, ...e.keywords].map((t) => compact(normalize(t))).filter((t) => t.length >= 2);

export interface LoreHit {
  entry: LoreEntry;
  /** 입력에서 찾은 표현(가장 긴 일치) */
  term: string;
}

/** 입력에 언급된 로어북 항목(긴 표현 우선, 같은 항목은 한 번) */
export function searchLore(text: string, entries: readonly LoreEntry[] = LOREBOOK): LoreHit[] {
  const c = compact(normalize(text));
  const hits: (LoreHit & { len: number })[] = [];
  for (const entry of entries) {
    let best = '';
    for (const t of terms(entry)) if (c.includes(t) && t.length > best.length) best = t;
    if (best) hits.push({ entry, term: entry.aliases.concat(entry.keywords, entry.name).find((x) => compact(normalize(x)) === best) ?? entry.name, len: best.length });
  }
  return hits.sort((a, b) => b.len - a.len);
}

/** 이 캐릭터가 아는 항목인가 */
export const knows = (entry: LoreEntry, characterId: string) => entry.knownBy.includes(characterId) && (entry.says[characterId]?.length ?? 0) > 0;

export function loreSay(entry: LoreEntry, characterId: string, rng: () => number, avoid: readonly string[] = []): { text: string; emotion: Emotion } | null {
  const lines = entry.says[characterId];
  if (!lines?.length) return null;
  const fresh = lines.filter((l) => !avoid.includes(l));
  const pool = fresh.length ? fresh : lines;
  return { text: pool[Math.floor(rng() * pool.length)]!, emotion: 'smile' };
}

/** 로어북을 묻는 말인가(용어를 언급하고 설명·정체를 묻는 형태) */
export const asksAboutTerm = (raw: string) => /\?|？|(뭐야|뭔지|뭐지|뭐예요|뭔데|무엇|알려|설명|얘기\s*(?:좀\s*)?(?:해|들려)|이야기\s*(?:좀\s*)?(?:해|들려)|이야기|누구|어디|어떤|알아|아는)/.test(raw);
