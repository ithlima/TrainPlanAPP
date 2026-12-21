import type { MigrationDefinition } from '../types';

import { MIGRATION_0001_INITIAL_SCHEMA } from './0001_initial_schema';

export { MIGRATION_0001_INITIAL_SCHEMA };

export const DATABASE_MIGRATIONS: readonly MigrationDefinition[] = [MIGRATION_0001_INITIAL_SCHEMA];
