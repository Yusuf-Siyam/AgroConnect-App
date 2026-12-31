import { useMutation } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { AutoSuggestField } from '@/components/common/AutoSuggestField';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { Screen } from '@/components/common/Screen';
import { NavigationBackButton } from '@/components/navigation/NavigationBackButton';
import { useAppShell } from '@/components/navigation/AppShellContext';
import { StateView } from '@/components/common/StateView';
import { TextField } from '@/components/common/TextField';
import { BANGLADESH_DISTRICT_SUGGESTIONS } from '@/constants/agroSuggestions';
import { validationKey } from '@/features/authentication/errorMessages';
import { profileSchema, type ProfileValues } from '@/features/authentication/schemas';
import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';
import type { Role } from '@/types/user';
import { formatDateTime } from '@/utils/units';

const roleKeys: Record<Role, TranslationKey> = {
  farmer: 'roles.farmer',
  buyer: 'roles.buyer',
  transporter: 'roles.transporter',
  admin: 'roles.admin',
};

export default function ProfileScreen() {
  const { t, locale } = useTranslation();
  const { profile, updateProfile, logout } = useAuth();
  const shell = useAppShell();

  const { control, handleSubmit, formState } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: {
      displayName: profile?.displayName ?? '',
      phoneNumber: profile?.phoneNumber ?? '',
      district: profile?.district ?? '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: ProfileValues) =>
      updateProfile({
        displayName: values.displayName.trim(),
        ...(values.phoneNumber ? { phoneNumber: values.phoneNumber.trim() } : {}),
        ...(values.district ? { district: values.district.trim() } : {}),
      }),
  });

  const onSubmit = handleSubmit(async (values) => {
    await mutation.mutateAsync(values);
  });

  return (
    <Screen scroll>
      <View className="mx-auto w-full max-w-4xl gap-6 px-4 py-6 sm:px-6">
        {shell ? null : <NavigationBackButton />}
        <View className="gap-2">
          <AppText variant="pageTitle" className="text-secondary">
            {t('profile.title')}
          </AppText>
          <AppText variant="subtitle">{t('profile.subtitle')}</AppText>
        </View>

        <Card className="gap-4 p-6">
          <AppText variant="sectionTitle">{t('profile.personalInfo')}</AppText>
          <Controller
            control={control}
            name="displayName"
            render={({ field, fieldState }) => (
              <TextField
                label={t('common.fullName')}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
              />
            )}
          />
          <Controller
            control={control}
            name="phoneNumber"
            render={({ field, fieldState }) => (
              <TextField
                label={t('common.phoneNumber')}
                value={field.value ?? ''}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                keyboardType="phone-pad"
                error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
              />
            )}
          />
          <Controller
            control={control}
            name="district"
            render={({ field, fieldState }) => (
              <AutoSuggestField
                label={t('common.district')}
                value={field.value ?? ''}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                items={BANGLADESH_DISTRICT_SUGGESTIONS}
                valueField="en"
                error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
              />
            )}
          />
          {mutation.isPending ? <StateView state="loading" title={t('common.saving')} /> : null}
          {mutation.isError ? (
            <StateView
              state="error"
              onRetry={() => {
                void onSubmit();
              }}
            />
          ) : null}
          {mutation.isSuccess ? <AppText className="text-primary-dark">{t('profile.updateSuccess')}</AppText> : null}
          <Button
            label={formState.isSubmitting ? t('common.saving') : t('profile.updateAction')}
            onPress={onSubmit}
            loading={mutation.isPending || formState.isSubmitting}
          />
        </Card>

        <Card className="gap-3 p-6">
          <AppText variant="sectionTitle">{t('profile.accountInfo')}</AppText>
          <View className="gap-1">
            <AppText variant="caption">{t('common.email')}</AppText>
            <AppText>{profile?.email ?? t('common.notAvailable')}</AppText>
          </View>
          {profile?.district ? (
            <View className="gap-1">
              <AppText variant="caption">{t('common.district')}</AppText>
              <AppText>{profile.district}</AppText>
            </View>
          ) : null}
          <View className="gap-1">
            <AppText variant="caption">{t('dashboard.roleLabel')}</AppText>
            <AppText>{profile ? t(roleKeys[profile.role]) : t('common.notAvailable')}</AppText>
          </View>
          <AppText variant="caption">
            {profile?.isVerified ? t('common.verified') : t('common.pendingVerification')}
          </AppText>
          {profile?.createdAt ? (
            <AppText variant="caption">
              {t('common.memberSince')}{' '}
              {formatDateTime(profile.createdAt, locale, { dateOnly: true }) || t('common.notAvailable')}
            </AppText>
          ) : null}
        </Card>

        <Card className="gap-4 p-6">
          <AppText variant="sectionTitle">{t('profile.languageSection')}</AppText>
          <LanguageSwitcher />
        </Card>

        <Button
          label={t('profile.signOutAction')}
          variant="outline"
          onPress={async () => {
            await logout();
            router.replace('/login');
          }}
        />
      </View>
    </Screen>
  );
}
