import { AppError } from './AppError';

/**
 * Catálogo de códigos de erro da camada de persistência e domínio.
 * Códigos documentados em docs/BUSINESS_RULES.md + códigos técnicos da Missão 006.
 */
export const ERROR_MESSAGES = {
  'ERR-VAL-001': 'Informe um título para o treino (mín. 2 caracteres).',
  'ERR-VAL-002': 'Informe um nome válido para o exercício.',
  'ERR-VAL-003': 'As repetições devem ser um número inteiro positivo.',
  'ERR-VAL-004': 'A carga deve ser um número igual ou maior que zero (máx. 2000).',
  'ERR-VAL-005': 'Adicione ao menos 1 exercício com 1 série válida.',
  'ERR-VAL-006': 'Limite de caracteres atingido.',
  'ERR-VAL-INPUT': 'Dados informados são inválidos.',
  'ERR-VAL-CONSTRAINT': 'Os dados violam uma restrição de integridade do banco local.',
  'ERR-DOM-001': 'Já existe um exercício ativo com esse nome.',
  'ERR-DOM-002': 'Renomeie o exercício antes de reativá-lo para evitar duplicidade.',
  'ERR-DOM-003': 'Você já tem um treino em andamento.',
  'ERR-DOM-004': 'Marque ao menos 1 série válida como concluída para fazer o Check-in.',
  'ERR-DOM-005': 'Existem séries não concluídas. Escolha como deseja finalizar.',
  'ERR-DOM-007': 'Esta sessão já foi concluída.',
  'ERR-DOM-NOT-FOUND': 'Registro não encontrado.',
  'ERR-DOM-INVALID-STATE': 'A operação não é permitida no estado atual do registro.',
  'ERR-DOM-REORDER-MISMATCH': 'A nova ordem deve conter exatamente os itens ativos atuais.',
  'ERR-DOM-STRUCTURAL-CONFIRMATION':
    'Alterações estruturais do modelo exigem confirmação explícita do usuário.',
  'ERR-DOM-RECTIFICATION-CONFIRMATION':
    'A correção de uma sessão concluída exige confirmação explícita do usuário.',
  'ERR-INT-001': 'Não foi possível salvar agora. Seus dados continuam preservados.',
  'ERR-INT-002': 'Sessões concluídas fazem parte do histórico imutável.',
  'ERR-INT-FK': 'A operação quebraria uma referência entre registros e foi bloqueada.',
  'ERR-INT-FK-CHECK': 'A verificação de chaves estrangeiras do banco local falhou.',
  'ERR-INT-PRAGMA-FK': 'Não foi possível ativar as chaves estrangeiras do banco local.',
  'ERR-INT-QUICK-CHECK': 'A verificação de integridade do banco local falhou.',
  'ERR-INT-MIGRATION-CHECKSUM': 'Uma migração já aplicada foi alterada indevidamente.',
  'ERR-INT-MIGRATION-UNKNOWN':
    'O banco local foi criado por uma versão mais nova do aplicativo e não pode ser aberto.',
  'ERR-BKP-001': 'Arquivo de backup inválido ou corrompido. Nenhum dado foi alterado.',
  'ERR-BKP-002': 'Este backup não é compatível com esta versão do aplicativo.',
  'ERR-BKP-003': 'A verificação de integridade do backup falhou.',
  'ERR-BKP-004': 'O backup contém dados ou referências inconsistentes e foi recusado.',
  'ERR-BKP-005': 'Sem espaço ou permissão para acessar o arquivo local.',
  'ERR-BKP-006': 'Nenhum novo registro encontrado: os registros já existem.',
  'ERR-BKP-CONFIRMATION-REQUIRED':
    'Substituir os dados atuais exige confirmação explícita antes de continuar.',
} as const;

export type AppErrorCode = keyof typeof ERROR_MESSAGES;

export function createAppError(code: AppErrorCode, detail?: string, cause?: unknown): AppError {
  const base = ERROR_MESSAGES[code];
  return new AppError({
    code,
    userMessage: detail ? `${base} (${detail})` : base,
    severity: code.startsWith('ERR-INT-MIGRATION') ? 'fatal' : 'recoverable',
    cause,
  });
}
