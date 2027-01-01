import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Image, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/common/AppText';
import { AutoSuggestField } from '@/components/common/AutoSuggestField';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { DatePickerField } from '@/components/common/DatePickerField';
import { SearchableSelectField } from '@/components/common/SearchableSelectField';
import { TextField } from '@/components/common/TextField';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import {
  BANGLADESH_DISTRICT_SUGGESTIONS,
  CROP_SUGGESTIONS,
  VARIETY_SUGGESTIONS,
  type SuggestionItem,
} from '@/constants/agroSuggestions';
import { farmerApiErrorKey, validationKey } from '@/features/farmer/errorMessages';
import {
  pickProductImages,
  uploadStagedProductImages,
  type StagedProductImage,
  type UploadProgress,
} from '@/features/farmer/imageUpload';
import { PRODUCT_CATEGORIES } from '@/features/farmer/productOptions';
import { uploadStatusState } from '@/features/farmer/uploadStatus';
import {
  productFormSchema,
  toProductFormValues,
  toProductPayload,
  type ProductFormValues,
} from '@/features/farmer/schemas';
import { createProduct, updateProduct } from '@/features/farmer/productService';
import { PRODUCT_STATUSES, PRODUCT_UNITS, type Product } from '@/features/farmer/types';
import { useBackNavigation } from '@/features/navigation/useBackNavigation';
import { useTranslation, type TranslationKey } from '@/i18n';
import { useAuth } from '@/providers/AuthProvider';
import { getUploadConfig } from '@/services/cloudinaryUpload';
import { fontFamilies, theme } from '@/theme';

const MAX_IMAGES = 5;

const emptyValues: ProductFormValues = {
  nameBn: '',
  nameEn: '',
  category: '',
  descriptionBn: '',
  descriptionEn: '',
  price: '',
  unit: 'kg',
  stock: '0',
  lowStockThreshold: '5',
  minOrderQty: '1',
  harvestDate: '',
  district: '',
  variety: '',
  status: 'draft',
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="gap-4 p-5">
      <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>
        {title}
      </AppText>
      {children}
    </Card>
  );
}

export function ProductForm({
  product,
  uploadErrorMessage,
}: {
  product?: Product;
  uploadErrorMessage?: string;
}) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 1024;
  const { goBack } = useBackNavigation({ fallbackHref: '/farmer/products' });
  const queryClient = useQueryClient();
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [stagedImages, setStagedImages] = useState<StagedProductImage[]>([]);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<TranslationKey | null>(null);
  const uploads = useQuery({ queryKey: ['uploads', 'config'], queryFn: getUploadConfig, staleTime: 60_000 });
  const uploadState = uploadStatusState({
    isPending: uploads.isPending,
    isError: uploads.isError,
    enabled: uploads.data?.enabled,
  });
  const uploadsEnabled = uploadState === 'enabled';
  const uploadErrorCode = (uploads.error as { code?: string } | null | undefined)?.code;

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: product ? toProductFormValues(product) : emptyValues,
  });
  const { control, handleSubmit, formState } = form;

  const save = useMutation({
    mutationFn: async (
      values: ProductFormValues,
    ): Promise<{ product: Product; uploadFailed: boolean }> => {
      if (product) {
        const updated = await updateProduct(product.id, toProductPayload(values, images));
        return { product: updated, uploadFailed: false };
      }

      // A new product has no saved ID yet, so create it first and only then
      // sign/uploads staged images against that real product ID.
      const publishAfterUpload = values.status === 'active' && stagedImages.length > 0;
      const created = await createProduct(
        toProductPayload(publishAfterUpload ? { ...values, status: 'draft' } : values, []),
      );
      if (!stagedImages.length) return { product: created, uploadFailed: false };

      setUploadProgress({ progress: 0, total: stagedImages.length, index: 1 });
      const { urls, failed } = await uploadStagedProductImages(
        created.id,
        stagedImages,
        setUploadProgress,
      );
      setUploadProgress(null);

      const uploadFailed = failed > 0;
      const finalImages = [...created.images, ...urls].slice(0, MAX_IMAGES);
      const finalValues = uploadFailed ? { ...values, status: 'draft' as const } : values;
      let saved = created;
      let updateFailed = false;
      if (finalImages.length > 0 || uploadFailed) {
        try {
          saved = await updateProduct(created.id, toProductPayload(finalValues, finalImages));
        } catch {
          // The created product remains available on the edit screen for retry.
          updateFailed = true;
        }
      }
      return { product: saved, uploadFailed: uploadFailed || updateFailed };
    },
    onSuccess: async ({ product: saved, uploadFailed }) => {
      await queryClient.invalidateQueries({ queryKey: ['farmer', 'products'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer', 'product-stats'] });
      await queryClient.invalidateQueries({ queryKey: ['farmer', 'product', saved.id] });
      if (uploadFailed) {
        router.replace({
          pathname: '/farmer/products/[id]',
          params: { id: saved.id, uploadError: '1' },
        } as unknown as Href);
        return;
      }
      goBack();
    },
  });

  const resolveUploadError = (error: unknown): string => {
    const code = (error as { code?: string })?.code;
    if (code === 'CLOUDINARY_NOT_CONFIGURED') return t('error.uploadNotConfigured');
    if (code === 'UPLOAD_IMAGE_TYPE') return t('error.imageType');
    if (code === 'UPLOAD_IMAGE_SIZE') return t('error.imageSize');
    if (code === 'UPLOAD_IMAGE_LIMIT') return t('farmer.products.imageLimit');
    if (code === 'UPLOAD_READ_FAILED') return t('error.generic');
    if (code) return t(farmerApiErrorKey(code));
    return t('error.generic');
  };

  const pickImages = async () => {
    if (!profile) return;
    if (uploadState === 'disabled') {
      setUploadError(t('error.uploadNotConfigured'));
      return;
    }
    if (!uploadsEnabled) {
      setUploadError(t(farmerApiErrorKey(uploadErrorCode)));
      return;
    }
    const selectedCount = product ? images.length : stagedImages.length;
    const remaining = MAX_IMAGES - selectedCount;
    if (remaining <= 0) {
      setUploadError(t('farmer.products.imageLimit'));
      return;
    }
    setUploadError(null);
    try {
      const staged = await pickProductImages(remaining);
      if (!staged.length) return;
      if (product) {
        const { urls } = await uploadStagedProductImages(
          product.id,
          staged,
          setUploadProgress,
        );
        setImages((current) => [...current, ...urls].slice(0, MAX_IMAGES));
      } else {
        setStagedImages((current) => [...current, ...staged].slice(0, MAX_IMAGES));
      }
    } catch (error) {
      setUploadError(resolveUploadError(error));
    } finally {
      setUploadProgress(null);
    }
  };

  const submitWithStatus = (nextStatus: ProductFormValues['status']) =>
    handleSubmit(async (values) => {
      setSaveError(null);
      try {
        await save.mutateAsync({ ...values, status: nextStatus });
      } catch (error) {
        setSaveError(farmerApiErrorKey((error as { code?: string }).code));
      }
    })();

  const field = (
    name: keyof ProductFormValues,
    label: string,
    options: Record<string, unknown> = {},
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field: input, fieldState }) => (
        <TextField
          label={label}
          value={String(input.value ?? '')}
          onChangeText={input.onChange}
          onBlur={input.onBlur}
          error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
          {...options}
        />
      )}
    />
  );

  const categoryOptions = PRODUCT_CATEGORIES.map((category) => ({
    value: category,
    label: t(`product.category.${category}` as TranslationKey),
  }));

  const suggestField = (
    name: keyof ProductFormValues,
    label: string,
    items: SuggestionItem[],
    valueField: 'en' | 'bn' | 'locale' = 'locale',
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field: input, fieldState }) => (
        <AutoSuggestField
          label={label}
          value={String(input.value ?? '')}
          onChangeText={input.onChange}
          onBlur={input.onBlur}
          items={items}
          valueField={valueField}
          error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
        />
      )}
    />
  );

  const unitOptions = PRODUCT_UNITS.map((unit) => ({
    value: unit,
    label: t(`unit.${unit}` as TranslationKey),
  }));

  const statusOptions = PRODUCT_STATUSES.filter((s) => s === 'draft' || s === 'active').map((s) => ({
    value: s,
    label: t(`product.status.${s}` as TranslationKey),
  }));

  const busy = formState.isSubmitting || save.isPending || !!uploadProgress;
  const canPick = uploadsEnabled && (product ? images.length : stagedImages.length) < MAX_IMAGES && !uploadProgress;

  const footer = (
    <View
      className="border-t border-line bg-surface/95 px-4 pt-3"
      style={{ paddingBottom: isDesktop ? 12 : Math.max(insets.bottom, 10) + 84 }}
    >
      <View className="mx-auto w-full max-w-6xl flex-row gap-2">
        <View className="flex-1">
          <Button
            label={t('farmer.products.saveDraft')}
            variant="outline"
            onPress={() => void submitWithStatus('draft')}
            loading={busy}
            disabled={busy}
          />
        </View>
        <View className="flex-1">
          <Button
            label={t('farmer.products.publish')}
            onPress={() => void submitWithStatus('active')}
            loading={busy}
            disabled={busy}
          />
        </View>
      </View>
    </View>
  );

  return (
    <FarmerPage
      title={t(product ? 'farmer.products.editTitle' : 'farmer.products.createTitle')}
      subtitle={t('farmer.products.subtitle')}
      footer={footer}
    >
      <View className="gap-4">
        <Section title={t('farmer.products.section.photos')}>
          <AppText variant="caption">{t('farmer.products.imageLimit')}</AppText>
          <View className="flex-row flex-wrap gap-3">
            {(product ? images : stagedImages.map((item) => item.uri)).map((uri, index) => (
              <View key={`${uri}-${index}`} className="items-center gap-1">
                <Image source={{ uri }} className="h-24 w-24 rounded-[10px] border border-line bg-surface-muted" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.remove')}
                  onPress={() => {
                    if (product) {
                      setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
                    } else {
                      setStagedImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
                    }
                  }}
                  className="min-h-11 justify-center px-2"
                >
                  <AppText variant="caption" className="text-danger">{t('common.remove')}</AppText>
                </Pressable>
              </View>
            ))}
          </View>
          {uploadProgress ? (
            <AppText variant="caption">
              {t('farmer.products.uploadProgress', {
                index: uploadProgress.index,
                total: uploadProgress.total,
                percent: Math.round(uploadProgress.progress * 100),
              })}
            </AppText>
          ) : null}
          {uploadError ? <AppText variant="error">{uploadError}</AppText> : null}
          {uploadErrorMessage ? <AppText variant="error">{uploadErrorMessage}</AppText> : null}
          <View className="self-start">
            <Button
              label={t('farmer.products.addImages')}
              variant="outline"
              loading={!!uploadProgress}
              disabled={!canPick}
              onPress={() => void pickImages()}
            />
          </View>
          {uploadState === 'loading' ? <AppText variant="caption">{t('farmer.products.uploadStatusChecking')}</AppText> : null}
          {uploadState === 'error' ? (
            <View className="gap-2">
              <AppText variant="error">{t(farmerApiErrorKey(uploadErrorCode))}</AppText>
              <View className="self-start">
                <Button label={t('common.retry')} variant="outline" loading={uploads.isFetching} disabled={uploads.isFetching} onPress={() => void uploads.refetch()} />
              </View>
            </View>
          ) : null}
          {uploadState === 'disabled' ? <AppText variant="caption" className="text-amber-700">{t('error.uploadNotConfigured')}</AppText> : null}
        </Section>

        <Section title={t('farmer.products.section.priceMoq')}>
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">{suggestField('nameBn', t('common.nameBn'), CROP_SUGGESTIONS, 'bn')}</View>
            <View className="min-w-[220px] flex-1">{suggestField('nameEn', t('common.nameEn'), CROP_SUGGESTIONS, 'en')}</View>
          </View>
          <Controller
            control={control}
            name="category"
            render={({ field: input, fieldState }) => (
              <SearchableSelectField
                label={t('common.category')}
                value={input.value}
                options={categoryOptions}
                onChange={input.onChange}
                placeholder={t('farmer.products.categoryPlaceholder')}
                error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
              />
            )}
          />
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">{field('price', t('common.price'), { keyboardType: 'decimal-pad' })}</View>
            <View className="min-w-[220px] flex-1">
              <Controller
                control={control}
                name="unit"
                render={({ field: input, fieldState }) => (
                  <SearchableSelectField
                    label={t('common.unit')}
                    value={input.value}
                    options={unitOptions}
                    onChange={(value) => input.onChange(value as ProductFormValues['unit'])}
                    placeholder={t('farmer.products.unitPlaceholder')}
                    error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
                  />
                )}
              />
            </View>
          </View>
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">{field('minOrderQty', t('common.minOrderQty'), { keyboardType: 'number-pad' })}</View>
            <View className="min-w-[220px] flex-1">
              <Controller
                control={control}
                name="status"
                render={({ field: input, fieldState }) => (
                  <SearchableSelectField
                    label={t('common.status')}
                    value={input.value}
                    options={statusOptions}
                    onChange={(value) => input.onChange(value as ProductFormValues['status'])}
                    placeholder={t('farmer.products.statusPlaceholder')}
                    error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
                  />
                )}
              />
            </View>
          </View>
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">{field('descriptionBn', t('common.descriptionBn'), { multiline: true, numberOfLines: 4, textAlignVertical: 'top' })}</View>
            <View className="min-w-[220px] flex-1">{field('descriptionEn', t('common.descriptionEn'), { multiline: true, numberOfLines: 4, textAlignVertical: 'top' })}</View>
          </View>
        </Section>

        <Section title={t('farmer.products.section.stock')}>
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">{field('stock', t('common.stock'), { keyboardType: 'number-pad' })}</View>
            <View className="min-w-[220px] flex-1">{field('lowStockThreshold', t('common.lowStockThreshold'), { keyboardType: 'number-pad' })}</View>
          </View>
        </Section>

        <Section title={t('farmer.products.section.harvest')}>
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">
              <Controller
                control={control}
                name="harvestDate"
                render={({ field: input, fieldState }) => (
                  <DatePickerField
                    label={t('common.harvestDate')}
                    value={input.value}
                    onChange={input.onChange}
                    placeholder={t('common.datePlaceholder')}
                    error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
                  />
                )}
              />
            </View>
            <View className="min-w-[220px] flex-1">{suggestField('district', t('common.district'), BANGLADESH_DISTRICT_SUGGESTIONS, 'en')}</View>
          </View>
          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[220px] flex-1">{suggestField('variety', t('common.variety'), VARIETY_SUGGESTIONS, 'en')}</View>
            <View className="min-w-[220px] flex-1" />
          </View>
        </Section>

        {saveError ? <AppText variant="error">{t(saveError)}</AppText> : null}
      </View>
    </FarmerPage>
  );
}
