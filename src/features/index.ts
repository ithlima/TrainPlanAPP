/**
 * Registro reservado para os 9 módulos funcionais especificados na Missão 002.
 * Nenhum módulo de negócio é implementado na Missão 005.
 */
export const RESERVED_FEATURE_MODULES = [
  'exercises',
  'templates',
  'sessions',
  'calendar',
  'analytics',
  'backup',
] as const;

export type ReservedFeatureModule = (typeof RESERVED_FEATURE_MODULES)[number];
