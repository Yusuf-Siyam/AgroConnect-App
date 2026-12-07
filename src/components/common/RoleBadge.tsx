import { View } from 'react-native';

import type { TranslationKey } from '@/i18n';
import { useTranslation } from '@/i18n';
import type { Role } from '@/types/user';

import { AppText } from './AppText';

const roleKeys: Record<Role, TranslationKey> = {
  farmer: 'roles.farmer',
  buyer: 'roles.buyer',
  transporter: 'roles.transporter',
  admin: 'roles.admin',
};

export function RoleBadge({ role }: { role: Role }) {
  const { t } = useTranslation();

  return (
    <View className="self-start rounded-full border border-primary/15 bg-primary-soft px-3 py-1.5">
      <AppText variant="caption" className="font-semibold text-primary-dark">
        {t(roleKeys[role])}
      </AppText>
    </View>
  );
}
