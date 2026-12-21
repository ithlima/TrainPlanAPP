import { router } from 'expo-router';

import { TemplateBuilderScreen } from '@/features';

export default function CreateTemplateRoute() {
  return (
    <TemplateBuilderScreen
      onCancel={() => router.back()}
      onSaved={(saved) => router.replace(`/templates/${saved.template.id}`)}
    />
  );
}
