import { router, useLocalSearchParams } from 'expo-router';

import { TemplateDetailScreen } from '@/features';

export default function TemplateDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const templateId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');

  return (
    <TemplateDetailScreen
      templateId={templateId}
      onBack={() => router.back()}
      onEdit={(targetId) => router.push(`/templates/${targetId}/edit`)}
      onDuplicated={(newId) => router.push(`/templates/${newId}`)}
    />
  );
}
