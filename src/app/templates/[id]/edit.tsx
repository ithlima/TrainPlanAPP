import { router, useLocalSearchParams } from 'expo-router';

import { TemplateBuilderScreen } from '@/features';

export default function EditTemplateRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const templateId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');

  return (
    <TemplateBuilderScreen
      templateId={templateId}
      onCancel={() => router.back()}
      onSaved={(saved) => router.replace(`/templates/${saved.template.id}`)}
    />
  );
}
