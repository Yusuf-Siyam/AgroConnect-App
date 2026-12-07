import { useEffect } from 'react';
import { Modal, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';

/** Minimal transient message host; callers own the visible localized copy. */
export function Toast({
  visible,
  message,
  tone = 'success',
  onDismiss,
}: {
  visible: boolean;
  message: string | null;
  tone?: 'success' | 'error';
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!visible || !message) return;
    const timer = setTimeout(onDismiss, 3000);
    return () => clearTimeout(timer);
  }, [visible, message, onDismiss]);

  return (
    <Modal visible={visible && Boolean(message)} transparent onRequestClose={onDismiss}>
      <View className="flex-1 justify-end px-5 pb-12" pointerEvents="box-none">
        <Card
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className={tone === 'error' ? 'border-danger/30 bg-danger-soft' : 'border-primary/25 bg-primary-soft'}
        >
          <AppText className={tone === 'error' ? 'text-danger' : 'text-primary-dark'}>
            {message}
          </AppText>
        </Card>
      </View>
    </Modal>
  );
}
