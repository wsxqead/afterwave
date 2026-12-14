import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { createDriver } from '@/storage/driver';
import { continueWithoutStorage, initPersistence, resync, usePersistence } from '@/storage';
import { fontSize, fontWeight, koWrap, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * 저장소에서 데이터를 읽어 오기 전에는 앱 화면을 그리지 않는다(저장된 테마·프로필이 반영되기 전 깜빡임과,
 * 빈 상태가 저장 데이터를 덮어쓰는 일을 막는다). 읽기에 실패하면 "데이터 없음"과 구분되는 오류 화면을 보여준다.
 */
export function StorageGate({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const status = usePersistence((s) => s.status);
  const initError = usePersistence((s) => s.initError);
  const unsupported = usePersistence((s) => s.unsupportedVersion);
  useEffect(() => {
    void initPersistence(createDriver);
  }, []);

  if (status === 'ready' || status === 'memory-only') {
    return (
      <View style={{ flex: 1 }}>
        <StatusBanner />
        <View style={{ flex: 1 }}>{children}</View>
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 14, backgroundColor: c.bg }}>
        <Text style={{ color: c.text, fontSize: fontSize.title, fontWeight: fontWeight.semibold }}>저장된 데이터를 불러오지 못했어요</Text>
        <Text style={{ color: c.textDim, fontSize: fontSize.body, lineHeight: 22, ...koWrap }}>
          {unsupported
            ? '이 기기에 저장된 데이터가 지금 앱보다 새로운 버전이에요. 앱을 업데이트해 주세요. 저장된 데이터는 그대로 남아 있어요.'
            : '저장소를 여는 중 문제가 생겼어요. 저장된 데이터는 삭제하지 않았어요.'}
        </Text>
        {initError ? <Text style={{ color: c.textFaint, fontSize: fontSize.small, ...koWrap }}>{initError}</Text> : null}
        <View style={{ gap: 10, marginTop: 6 }}>
          {unsupported ? null : <Button label="다시 시도" block onPress={() => void initPersistence(createDriver)} />}
          <Button label="저장 없이 계속하기" variant="secondary" block onPress={continueWithoutStorage} />
          <Text style={{ color: c.textFaint, fontSize: fontSize.small, lineHeight: 19, ...koWrap }}>
            저장 없이 계속하면 이번 실행에서 만든 대화와 설정은 저장되지 않아요. 기존 데이터는 덮어쓰지 않아요.
          </Text>
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }} accessibilityLabel="불러오는 중">
      <ActivityIndicator color={c.textDim} />
    </View>
  );
}

/** 메모리 전용 모드·저장 실패를 알린다. 평소에는 아무 것도 보이지 않는다. */
function StatusBanner() {
  const status = usePersistence((s) => s.status);
  const saveError = usePersistence((s) => s.saveError);
  const needsResync = usePersistence((s) => s.needsResync);
  const [busy, setBusy] = useState(false);
  if (status === 'memory-only') return <Banner text="저장 없이 실행 중이에요. 이번 대화와 설정은 앱을 닫으면 사라져요." />;
  if (!saveError) return null;
  const retry = () => {
    setBusy(true);
    resync()
      .catch(() => undefined)
      .finally(() => setBusy(false));
  };
  return <Banner text="저장하지 못했어요. 화면의 대화는 그대로 있어요." action={needsResync ? { label: busy ? '저장 중…' : '다시 저장', onPress: retry, disabled: busy } : undefined} />;
}

function Banner({ text, action }: { text: string; action?: { label: string; onPress: () => void; disabled?: boolean } }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.surfaceMuted, paddingHorizontal: 16, paddingVertical: 8 }}>
      <Text style={{ flex: 1, color: c.text, fontSize: fontSize.small, ...koWrap }}>{text}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} disabled={action.disabled} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.accent }}>
          <Text style={{ color: c.onAccent, fontSize: fontSize.small, fontWeight: fontWeight.medium }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
