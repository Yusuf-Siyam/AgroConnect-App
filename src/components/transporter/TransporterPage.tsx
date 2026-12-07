import { type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Screen } from '@/components/common/Screen';
import { DashboardHeader } from '@/components/navigation/DashboardHeader';

type TransporterPageProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
};

export function TransporterPage({ title, subtitle, action, children }: TransporterPageProps) {
  return (
    <Screen scroll>
      <DashboardHeader />
      <View className="mx-auto w-full max-w-6xl gap-6 px-4 py-6 sm:px-6">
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
