import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Screen } from '@/components/common/Screen';

type BuyerPageProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
};

export function BuyerPage({ title, subtitle, action, children, footer }: BuyerPageProps) {
  return (
    <Screen scroll footer={footer}>
      <View className="mx-auto w-full max-w-6xl gap-6 px-6 py-6 lg:px-8">
        <View className="flex-row flex-wrap items-start justify-between gap-4">
          <View className="min-w-[220px] flex-1 gap-1.5">
            <AppText variant="pageTitle">{title}</AppText>
            {subtitle ? <AppText variant="subtitle">{subtitle}</AppText> : null}
          </View>
          {action ? <View className="flex-row flex-wrap gap-2">{action}</View> : null}
        </View>
        {children}
      </View>
    </Screen>
  );
}
