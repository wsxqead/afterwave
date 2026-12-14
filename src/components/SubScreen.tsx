import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { Header } from './Header';
import { Screen } from './Screen';

/** 설정 하위 화면 공통 레이아웃 */
export function SubScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Screen>
      <Header title={title} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </Screen>
  );
}
