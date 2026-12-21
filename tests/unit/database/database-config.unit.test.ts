import { DATABASE_NAME, REQUIRED_SQLITE_PRAGMAS, verifySqliteDriverAvailable } from '@/database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

describe('Configuração do Banco Local SQLite', () => {
  it('define o nome oficial do banco e os pragmas obrigatórios de integridade', () => {
    expect(DATABASE_NAME).toBe('acadmarjor.db');
    expect(REQUIRED_SQLITE_PRAGMAS).toContain('PRAGMA journal_mode = WAL;');
    expect(REQUIRED_SQLITE_PRAGMAS).toContain('PRAGMA foreign_keys = ON;');
    expect(REQUIRED_SQLITE_PRAGMAS).toContain('PRAGMA busy_timeout = 5000;');
    expect(verifySqliteDriverAvailable()).toBe(true);
  });
});
