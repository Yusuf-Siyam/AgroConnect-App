import { Modal, Pressable, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { AppText } from '@/components/common/AppText';
import { useTranslation } from '@/i18n';

/** Cross-platform replacement for native Alert on destructive actions. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  loading = false,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const closeLabel = cancelLabel ?? t('common.cancel');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable
        accessibilityRole="none"
        accessibilityLabel={closeLabel}
        onPress={loading ? undefined : onCancel}
        className="flex-1 items-center justify-center bg-black/40 px-6"
      >
        <Card className="w-full max-w-sm gap-4" accessibilityRole="alert">
          <View className="gap-2">
            <AppText variant="label">{title}</AppText>
            {message ? <AppText variant="caption">{message}</AppText> : null}
          </View>
          <View className="gap-2">
            <Button label={confirmLabel} variant="danger" loading={loading} onPress={onConfirm} />
            <Button
              label={closeLabel}
              variant="outline"
              disabled={loading}
              onPress={onCancel}
            />
          </View>
        </Card>
      </Pressable>
    </Modal>
  );
}
