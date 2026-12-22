import {
  DATABASE_NAME,
  REQUIRED_SQLITE_PRAGMAS,
  WEB_SQLITE_PRAGMAS,
  getRequiredSqlitePragmas,
  verifySqliteDriverAvailable,
} from '@/database';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

describe('Configuração do Banco Local SQLite', () => {
  it('define o nome oficial do banco e os pragmas obrigatórios nativos (Android/iOS)', () => {
    expect(DATABASE_NAME).toBe('acadmarjor.db');
    expect(REQUIRED_SQLITE_PRAGMAS).toContain('PRAGMA journal_mode = WAL;');
    expect(REQUIRED_SQLITE_PRAGMAS).toContain('PRAGMA foreign_keys = ON;');
    expect(REQUIRED_SQLITE_PRAGMAS).toContain('PRAGMA busy_timeout = 5000;');
    expect(getRequiredSqlitePragmas('android')).toEqual(REQUIRED_SQLITE_PRAGMAS);
    expect(getRequiredSqlitePragmas('ios')).toEqual(REQUIRED_SQLITE_PRAGMAS);
    expect(verifySqliteDriverAvailable()).toBe(true);
  });

  it('usa pragmas compatíveis com OPFS na Web sem WAL, mantendo foreign_keys = ON', () => {
    const webPragmas = getRequiredSqlitePragmas('web');
    expect(webPragmas).toEqual(WEB_SQLITE_PRAGMAS);
    expect(webPragmas).not.toContain('PRAGMA journal_mode = WAL;');
    expect(webPragmas).toContain('PRAGMA foreign_keys = ON;');
    expect(webPragmas).toContain('PRAGMA busy_timeout = 5000;');
  });
});
