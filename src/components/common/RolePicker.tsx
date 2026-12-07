import { Ionicons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { useTranslation, type TranslationKey } from '@/i18n';
import { PUBLIC_REGISTER_ROLES, type Role } from '@/types/user';

import { AppText } from './AppText';

const roleLabels: Record<(typeof PUBLIC_REGISTER_ROLES)[number], TranslationKey> = {
  farmer: 'roles.farmer',
  buyer: 'roles.buyer',
  transporter: 'roles.transporter',
};

const roleIcons: Record<(typeof PUBLIC_REGISTER_ROLES)[number], keyof typeof Ionicons.glyphMap> = {
  farmer: 'leaf-outline',
  buyer: 'basket-outline',
  transporter: 'car-outline',
};

export function RolePicker({
  value,
  onChange,
}: {
  value: Role | '' | null;
  onChange: (role: Role) => void;
}) {
  const { t } = useTranslation();

  return (
    <View className="gap-3" accessibilityRole="radiogroup" accessibilityLabel={t('common.role')}>
      {PUBLIC_REGISTER_ROLES.map((role) => {
        const selected = value === role;
        const label = t(roleLabels[role]);
        return (
          <Pressable
            key={role}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(role)}
            className={`min-h-14 flex-row items-center gap-3 rounded-2xl border px-4 py-3 ${
              selected ? 'border-primary bg-primary-soft' : 'border-line bg-surface'
            }`}
          >
            <View
              className={`h-10 w-10 items-center justify-center rounded-xl ${
                selected ? 'bg-primary/10' : 'bg-surface-muted'
              }`}
            >
              <Ionicons
                name={roleIcons[role]}
                size={20}
                color={selected ? '#15803D' : '#5B6B64'}
              />
            </View>
            <View className="flex-1">
              <AppText className={selected ? 'font-semibold text-primary-dark' : 'font-medium text-ink'}>
                {label}
              </AppText>
            </View>
            <View
              className={`h-6 w-6 items-center justify-center rounded-full border ${
                selected ? 'border-primary bg-primary' : 'border-line bg-surface'
              }`}
            >
              {selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
