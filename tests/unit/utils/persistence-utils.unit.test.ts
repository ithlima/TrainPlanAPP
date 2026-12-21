import {
  calculateSetVolume,
  escapeCsvCell,
  generateUuid,
  isValidCivilDate,
  isValidIsoTimestamp,
  isValidLoadValue,
  isValidLocalTime,
  isValidRepsValue,
  isValidUuid,
  normalizeLoadValue,
  normalizeSearchText,
  serializeCsv,
  sha256Hex,
  stableStringify,
} from '@/utils';

describe('Utilitários determinísticos da camada de persistência', () => {
  it('calcula SHA-256 conforme vetores oficiais NIST/FIPS 180-4', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
    expect(sha256Hex('Búlgaro — Treino 1')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('gera e valida UUID v4 offline', () => {
    const first = generateUuid();
    const second = generateUuid();
    expect(first).not.toBe(second);
    expect(isValidUuid(first)).toBe(true);
    expect(isValidUuid('nao-e-uuid')).toBe(false);
  });

  it('normaliza texto removendo acentos, caixa e espaços excedentes', () => {
    expect(normalizeSearchText('  Elevação   Pélvica  ')).toBe('elevacao pelvica');
    expect(normalizeSearchText('BÚLGARO')).toBe('bulgaro');
  });

  it('valida cargas, repetições e evita artefatos de ponto flutuante no volume', () => {
    expect(isValidLoadValue(0)).toBe(true);
    expect(isValidLoadValue(12.5)).toBe(true);
    expect(isValidLoadValue(2000)).toBe(true);
    expect(isValidLoadValue(-0.1)).toBe(false);
    expect(isValidLoadValue(2000.1)).toBe(false);
    expect(isValidLoadValue(Number.NaN)).toBe(false);
    expect(normalizeLoadValue(10.126)).toBe(10.13);

    expect(isValidRepsValue(1)).toBe(true);
    expect(isValidRepsValue(999)).toBe(true);
    expect(isValidRepsValue(0)).toBe(false);
    expect(isValidRepsValue(10.5)).toBe(false);
    expect(isValidRepsValue(1000)).toBe(false);

    expect(calculateSetVolume(0.1, 3)).toBe(0.3);
    expect(calculateSetVolume(42.5, 10)).toBe(425);
  });

  it('valida datas civis reais (incluindo bissextos), horários locais e timestamps UTC', () => {
    expect(isValidCivilDate('2024-02-29')).toBe(true);
    expect(isValidCivilDate('2025-02-29')).toBe(false);
    expect(isValidCivilDate('2026-13-01')).toBe(false);
    expect(isValidLocalTime('07:30:05')).toBe(true);
    expect(isValidLocalTime('24:00:00')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-21T19:00:00.000Z')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-21')).toBe(false);
  });

  it('serializa CSV em RFC 4180 e neutraliza fórmulas perigosas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('-cmd')).toBe("'-cmd");
    expect(escapeCsvCell('@evil')).toBe("'@evil");
    expect(escapeCsvCell('\tcell')).toBe('"\'\tcell"');
    expect(escapeCsvCell('\rcell')).toBe('"\'\rcell"');
    expect(escapeCsvCell('Supino "reto", barra')).toBe('"Supino ""reto"", barra"');

    const csv = serializeCsv(['exercicio', 'carga'], [['Búlgaro', 12.5]]);
    expect(csv).toBe('exercicio,carga\r\nBúlgaro,12.5\r\n');
  });

  it('produz JSON canônico independente da ordem das chaves', () => {
    expect(stableStringify({ b: 2, a: { d: 4, c: 3 } })).toBe(
      stableStringify({ a: { c: 3, d: 4 }, b: 2 }),
    );
  });
});
