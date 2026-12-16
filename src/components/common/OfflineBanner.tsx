import { useNetworkState } from 'expo-network';
import { useEffect } from 'react';
import { View } from 'react-native';

import { useTranslation } from '@/i18n';
import { setOfflineWriteBlock } from '@/features/offline/networkStatus';

import { AppText } from './AppText';

/** The only global connectivity banner; mounted above every screen. */
export function OfflineBanner() {
  const { t } = useTranslation();
  const network = useNetworkState();
  const offline = network.isConnected === false || network.isInternetReachable === false;

  useEffect(() => {
    setOfflineWriteBlock(offline);
    return () => setOfflineWriteBlock(false);
  }, [offline]);

  if (!offline) return null;

  return (
    <View
      accessible
      accessibilityRole="alert"
      className="bg-warning-soft px-4 py-2"
    >
      <AppText variant="caption" className="font-semibold text-warning">
        {t('offline.bannerTitle')}
      </AppText>
      <AppText variant="caption" className="text-warning">
        {t('offline.bannerDetail')}
      </AppText>
    </View>
  );
}
