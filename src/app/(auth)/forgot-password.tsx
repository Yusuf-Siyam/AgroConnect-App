import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { env } from '@/config/env';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Screen } from '@/components/common/Screen';
import { TextField } from '@/components/common/TextField';
import { NavigationBackLink } from '@/components/navigation/NavigationBackButton';
import { AUTH_EMULATOR_RESET_URL } from '@/features/authentication/emulatorLinks';
import { authErrorKey, validationKey } from '@/features/authentication/errorMessages';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/features/authentication/schemas';
import { useTranslation } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';
import { useState } from 'react';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const { resetPassword, errorCode, clearError } = useAuth();
  const [sent, setSent] = useState(false);
  const { control, handleSubmit, formState } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    clearError();
    try {
      await resetPassword(values);
      setSent(true);
    } catch {
      // Error state is exposed through the auth context.
    }
  });

  return (
    <Screen scroll>
      <View className="flex-1 justify-center px-4 py-8 sm:px-6">
        <View className="mx-auto w-full max-w-md gap-6">
          <View className="items-center gap-3">
            <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft">
              <AppText variant="sectionTitle" className="text-primary-dark">
                {t('common.appName').slice(0, 1)}
              </AppText>
            </View>
            <View className="gap-2">
              <AppText variant="pageTitle" className="text-center text-secondary">
                {t('auth.forgotTitle')}
              </AppText>
              <AppText variant="subtitle" className="text-center">{t('auth.forgotSubtitle')}</AppText>
            </View>
          </View>

        {sent ? (
          <Card className="gap-3 border-primary/20 bg-primary-soft p-6">
            <AppText className="font-semibold text-primary-dark">{t('auth.resetSentTitle')}</AppText>
            <AppText variant="caption">{t('auth.resetSentMessage')}</AppText>
            {env.useEmulator ? (
              <AppText variant="caption" className="text-muted">
                {t('auth.resetEmulatorNote', { url: AUTH_EMULATOR_RESET_URL })}
              </AppText>
            ) : null}
          </Card>
        ) : (
          <Card className="gap-4 p-6">
            <Controller
              control={control}
              name="email"
              render={({ field, fieldState }) => (
                <TextField
                  label={t('common.email')}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
                />
              )}
            />

            {errorCode ? <AppText variant="error">{t(authErrorKey(errorCode))}</AppText> : null}

            <Button
              label={t('auth.forgotAction')}
              onPress={onSubmit}
              loading={formState.isSubmitting}
              testID="reset-submit"
            />
          </Card>
        )}

        <NavigationBackLink labelKey="auth.backToLogin" />
        </View>
      </View>
    </Screen>
  );
}
