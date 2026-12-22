import type { MigrationDefinition } from '../types';

import { MIGRATION_0001_INITIAL_SCHEMA } from './0001_initial_schema';
import { MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS } from './0002_exercise_progression_settings';

export { MIGRATION_0001_INITIAL_SCHEMA, MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS };

export const DATABASE_MIGRATIONS: readonly MigrationDefinition[] = [
  MIGRATION_0001_INITIAL_SCHEMA,
  MIGRATION_0002_EXERCISE_PROGRESSION_SETTINGS,
];
