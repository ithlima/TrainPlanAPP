/**
 * Ponto de entrada dos repositórios concretos das próximas missões.
 * Nenhuma operação de domínio ou tabela de negócio é criada na Missão 005.
 */
export interface RepositoryDescriptor {
  readonly name: string;
  readonly storage: 'sqlite';
}
