import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBrands } from '@/features/map/hooks/useBrands';
import { useCategories } from '@/features/map/hooks/useCategories';
import { useMachineTemplates } from '@/features/map/hooks/useMachineTemplates';
import { AuthedImage } from '@/shared/components/AuthedImage';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import type { PromoteContributionRequest } from '@/shared/generated/model/promoteContributionRequest';
import { formatRelativeKo } from '@/shared/lib/format';
import { formatLoadingType, templateDisplayName } from '@/shared/lib/template-display-name';
import { colors } from '@/shared/theme/tokens';

import { ADMIN_LOADING_TITLE } from './strings';
import { useAdminPendingContributionItem } from '../hooks/useAdminPendingContributions';
import { usePromoteContribution } from '../hooks/usePromoteContribution';
import { useRejectContribution } from '../hooks/useRejectContribution';
import { useTransliterateBrand } from '../hooks/useTransliterateBrand';

const HEADER_TITLE = '대기 머신 검토';
const NOT_FOUND_TITLE = '대기 중인 기여가 아니에요';
const PHOTO_HEIGHT = 200;
type PromoteMode = 'existing' | 'newTemplate' | 'newBrandAndTemplate';
type LoadingType = 'pin' | 'plate';

interface AdminPendingContributionScreenProps {
  gymMachineId: string;
}

export function AdminPendingContributionScreen({
  gymMachineId,
}: AdminPendingContributionScreenProps) {
  const { contribution, isLoading, isError } = useAdminPendingContributionItem(gymMachineId);

  if (isError) {
    return (
      <ScreenShell>
        <EmptyState icon="error-outline" title="대기 머신을 불러오지 못했어요" />
      </ScreenShell>
    );
  }
  if (isLoading) {
    return (
      <ScreenShell>
        <EmptyState icon="hourglass-empty" title={ADMIN_LOADING_TITLE} />
      </ScreenShell>
    );
  }
  if (contribution === undefined) {
    return (
      <ScreenShell>
        <EmptyState icon="inbox" title={NOT_FOUND_TITLE} />
      </ScreenShell>
    );
  }

  return (
    <ScreenShell>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <Section title="헬스장">
          <Text className="text-base text-text-primary">{contribution.gymName}</Text>
        </Section>
        <Section title="사용자가 입력한 머신명">
          <Text className="text-xl font-semibold text-text-primary">
            {contribution.freeFormName}
          </Text>
          <Text className="text-xs text-text-secondary">
            제출 {formatRelativeKo(contribution.createdAt)}
          </Text>
        </Section>
        {contribution.contentPath !== undefined && (
          <Section title="첨부 사진">
            <AuthedImage
              contentPath={contribution.contentPath}
              style={{ width: '100%', height: PHOTO_HEIGHT, borderRadius: 12 }}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          </Section>
        )}
        <PromoteSection gymMachineId={gymMachineId} />
        <RejectSection gymMachineId={gymMachineId} />
      </ScrollView>
    </ScreenShell>
  );
}

function ScreenShell({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaView className="flex-1 bg-bg-base">
      <View className="flex-row items-center justify-between border-b border-border-base px-4 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="뒤로"
          onPress={() => {
            router.back();
          }}
        >
          <Text className="text-text-secondary">‹ 뒤로</Text>
        </Pressable>
        <Text className="text-lg font-semibold text-text-primary">{HEADER_TITLE}</Text>
        <View style={{ width: 40 }} />
      </View>
      {children}
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="rounded-xl bg-bg-elevated p-4">
      <Text className="mb-2 text-xs font-semibold uppercase text-text-secondary">{title}</Text>
      {children}
    </View>
  );
}

function PromoteSection({ gymMachineId }: { gymMachineId: string }) {
  const [mode, setMode] = useState<PromoteMode>('existing');
  const promote = usePromoteContribution(gymMachineId, {
    onSuccess: () => {
      router.back();
    },
  });

  return (
    <Section title="승인 방식">
      <ModeTabs mode={mode} onChange={setMode} />
      <View className="mt-3">
        {mode === 'existing' && (
          <ExistingTemplateForm onSubmit={promote.handlePromote} isPending={promote.isPending} />
        )}
        {mode === 'newTemplate' && (
          <NewTemplateForm onSubmit={promote.handlePromote} isPending={promote.isPending} />
        )}
        {mode === 'newBrandAndTemplate' && (
          <NewBrandAndTemplateForm onSubmit={promote.handlePromote} isPending={promote.isPending} />
        )}
      </View>
    </Section>
  );
}

function ModeTabs({ mode, onChange }: { mode: PromoteMode; onChange: (m: PromoteMode) => void }) {
  return (
    <View className="flex-row gap-2">
      <ModeTab label="기존 템플릿" value="existing" current={mode} onPress={onChange} />
      <ModeTab label="새 템플릿" value="newTemplate" current={mode} onPress={onChange} />
      <ModeTab label="새 브랜드" value="newBrandAndTemplate" current={mode} onPress={onChange} />
    </View>
  );
}

function ModeTab({
  label,
  value,
  current,
  onPress,
}: {
  label: string;
  value: PromoteMode;
  current: PromoteMode;
  onPress: (m: PromoteMode) => void;
}) {
  const active = value === current;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={() => {
        onPress(value);
      }}
      className={`flex-1 rounded-md border px-3 py-2 ${
        active ? 'border-accent bg-accent-50' : 'border-border-base bg-bg-base'
      }`}
    >
      <Text
        className={`text-center text-sm ${active ? 'font-semibold text-accent' : 'text-text-primary'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface FormProps {
  onSubmit: (data: PromoteContributionRequest) => void;
  isPending: boolean;
}

function ExistingTemplateForm({ onSubmit, isPending }: FormProps) {
  const templates = useMachineTemplates();
  const data = templates.data ?? [];

  if (data.length === 0) {
    return <Text className="text-sm text-text-secondary">사용 가능한 템플릿이 없어요</Text>;
  }

  return (
    <ScrollView style={{ maxHeight: 280 }}>
      {data.map((template) => (
        <Pressable
          key={template.id}
          accessibilityRole="button"
          accessibilityLabel={`${template.brandName} ${templateDisplayName(template)} 매핑`}
          disabled={isPending}
          onPress={() => {
            onSubmit({ kind: 'existingTemplate', templateId: template.id });
          }}
          className="border-b border-border-subtle px-2 py-3 active:bg-bg-elevated"
        >
          <Text className="text-sm text-text-primary">
            {template.brandName} {templateDisplayName(template)} ·{' '}
            {formatLoadingType(template.loadingType)}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

function NewTemplateForm({ onSubmit, isPending }: FormProps) {
  const brands = useBrands();
  const categories = useCategories();
  const [brandId, setBrandId] = useState<string>('');
  const [nameEn, setNameEn] = useState('');
  const [nameKo, setNameKo] = useState('');
  const [loadingType, setLoadingType] = useState<LoadingType>('pin');
  const [categoryId, setCategoryId] = useState<string>('');

  const hasBrand = brandId !== '';
  const hasTemplateName = nameEn.trim() !== '' && nameKo.trim() !== '';
  const canSubmit = hasBrand && hasTemplateName;

  function submit() {
    onSubmit({
      kind: 'newTemplate',
      brandId,
      nameEn: nameEn.trim(),
      nameKo: nameKo.trim(),
      loadingType,
      ...(categoryId !== '' ? { categoryId } : {}),
    });
  }

  return (
    <View className="gap-3">
      <FieldLabel label="브랜드" />
      <PickerRow items={brands.data ?? []} value={brandId} onChange={setBrandId} />
      <FieldLabel label="영문 이름" />
      <Input value={nameEn} onChangeText={setNameEn} placeholder="Lat Pulldown" />
      <FieldLabel label="한국어 이름" />
      <Input value={nameKo} onChangeText={setNameKo} placeholder="랫 풀다운" />
      <FieldLabel label="로딩 방식" />
      <LoadingTypeToggle value={loadingType} onChange={setLoadingType} />
      <FieldLabel label="운동 부위 (선택)" />
      <PickerRow
        items={categories.data ?? []}
        value={categoryId}
        onChange={setCategoryId}
        allowEmpty
      />
      <Button label="승인" disabled={!canSubmit || isPending} onPress={submit} />
    </View>
  );
}

function NewBrandAndTemplateForm({ onSubmit, isPending }: FormProps) {
  const categories = useCategories();
  const [brandName, setBrandName] = useState('');
  // Phase 5 item 24: V11 made brands.name_ko NOT NULL, so admin must
  // supply both languages when creating a new brand via promotion.
  const [brandNameKo, setBrandNameKo] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameKo, setNameKo] = useState('');
  const [loadingType, setLoadingType] = useState<LoadingType>('pin');
  const [categoryId, setCategoryId] = useState<string>('');

  const transliterate = useTransliterateBrand({
    onSuccess(result) {
      setBrandName(result.name);
      setBrandNameKo(result.nameKo);
    },
  });

  const trimmedBrandName = brandName.trim();
  const trimmedBrandNameKo = brandNameKo.trim();
  const exactlyOneBrandFieldFilled = (trimmedBrandName !== '') !== (trimmedBrandNameKo !== '');
  const canSuggest = exactlyOneBrandFieldFilled && !transliterate.isPending;

  const hasBothBrandNames = trimmedBrandName !== '' && trimmedBrandNameKo !== '';
  const hasTemplateName = nameEn.trim() !== '' && nameKo.trim() !== '';
  const canSubmit = hasBothBrandNames && hasTemplateName;

  function suggest() {
    if (!canSuggest) return;
    transliterate.mutate(
      trimmedBrandName !== '' ? { name: trimmedBrandName } : { nameKo: trimmedBrandNameKo },
    );
  }

  function submit() {
    onSubmit({
      kind: 'newBrandAndTemplate',
      newBrandName: trimmedBrandName,
      newBrandNameKo: trimmedBrandNameKo,
      nameEn: nameEn.trim(),
      nameKo: nameKo.trim(),
      loadingType,
      ...(categoryId !== '' ? { categoryId } : {}),
    });
  }

  return (
    <View className="gap-3">
      <FieldLabel label="브랜드 이름 (영문)" />
      <Input value={brandName} onChangeText={setBrandName} placeholder="Panatta" />
      <FieldLabel label="브랜드 이름 (한글)" />
      <Input value={brandNameKo} onChangeText={setBrandNameKo} placeholder="파나타" />
      <Pressable
        testID="admin-transliterate-brand-suggest"
        accessibilityRole="button"
        onPress={suggest}
        disabled={!canSuggest}
        className={
          'self-start rounded-md px-3 py-2 ' +
          (canSuggest ? 'bg-bg-muted' : 'bg-bg-muted opacity-50')
        }
      >
        <Text className="text-xs font-semibold text-text-primary">
          {transliterate.isPending ? 'AI 제안 받는 중…' : 'AI 제안 (영문 ↔ 한글 자동 채우기)'}
        </Text>
      </Pressable>
      <FieldLabel label="영문 이름" />
      <Input value={nameEn} onChangeText={setNameEn} placeholder="Lat Pulldown" />
      <FieldLabel label="한국어 이름" />
      <Input value={nameKo} onChangeText={setNameKo} placeholder="랫 풀다운" />
      <FieldLabel label="로딩 방식" />
      <LoadingTypeToggle value={loadingType} onChange={setLoadingType} />
      <FieldLabel label="운동 부위 (선택)" />
      <PickerRow
        items={categories.data ?? []}
        value={categoryId}
        onChange={setCategoryId}
        allowEmpty
      />
      <Button label="승인" disabled={!canSubmit || isPending} onPress={submit} />
    </View>
  );
}

function FieldLabel({ label }: { label: string }) {
  return <Text className="text-xs font-semibold text-text-secondary">{label}</Text>;
}

function Input(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      {...props}
      className="rounded-md border border-border-base bg-bg-base px-3 py-2 text-text-primary"
      placeholderTextColor={colors.text.tertiary}
    />
  );
}

interface PickerItem {
  id: string;
  name: string;
}

function PickerRow({
  items,
  value,
  onChange,
  allowEmpty,
}: {
  items: PickerItem[];
  value: string;
  onChange: (id: string) => void;
  allowEmpty?: boolean;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 6 }}
    >
      {allowEmpty === true && (
        <PickerChip
          label="없음"
          active={value === ''}
          onPress={() => {
            onChange('');
          }}
        />
      )}
      {items.map((item) => (
        <PickerChip
          key={item.id}
          label={item.name}
          active={value === item.id}
          onPress={() => {
            onChange(item.id);
          }}
        />
      ))}
    </ScrollView>
  );
}

function PickerChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={`rounded-full border px-3 py-1 ${
        active ? 'border-accent bg-accent-50' : 'border-border-base bg-bg-base'
      }`}
    >
      <Text className={`text-xs ${active ? 'font-semibold text-accent' : 'text-text-primary'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function LoadingTypeToggle({
  value,
  onChange,
}: {
  value: LoadingType;
  onChange: (v: LoadingType) => void;
}) {
  return (
    <View className="flex-row gap-2">
      <PickerChip
        label={formatLoadingType('pin')}
        active={value === 'pin'}
        onPress={() => {
          onChange('pin');
        }}
      />
      <PickerChip
        label={formatLoadingType('plate')}
        active={value === 'plate'}
        onPress={() => {
          onChange('plate');
        }}
      />
    </View>
  );
}

function RejectSection({ gymMachineId }: { gymMachineId: string }) {
  const reject = useRejectContribution(gymMachineId, {
    onSuccess: () => {
      router.back();
    },
  });

  return (
    <View className="px-4 pb-8 pt-2">
      <Button
        label="반려"
        variant="secondary"
        disabled={reject.isPending}
        onPress={reject.confirmAndReject}
      />
    </View>
  );
}
