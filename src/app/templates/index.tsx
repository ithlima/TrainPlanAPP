import { router } from 'expo-router';

import { TemplatesLibraryScreen } from '@/features';

export default function TemplatesIndexRoute() {
  return (
    <TemplatesLibraryScreen
      onBack={() => router.back()}
      onCreateTemplate={() => router.push('/templates/create')}
      onOpenTemplate={(id) => router.push(`/templates/${id}`)}
      onEditTemplate={(id) => router.push(`/templates/${id}/edit`)}
    />
  );
}
