import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { colors, touch, type as t } from '@/theme/tokens';

interface Props {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  back?: boolean;
}

export function Header({ title, subtitle, right, back = true }: Props) {
  const router = useRouter();
  return (
    <View style={styles.row}>
      {back ? (
        <Pressable
          accessibilityLabel="뒤로"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={styles.back}
        >
          <ChevronLeft color={colors.text} size={26} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={[t.h2, { fontSize: 19 }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={t.dim} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, minHeight: 56 },
  back: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
});
