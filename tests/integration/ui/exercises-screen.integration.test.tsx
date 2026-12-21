import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { AppServicesProvider, createAppServices } from '@/bootstrap';
import { ExercisesScreen } from '@/features';

import {
  createSequentialClock,
  createTestDatabaseContext,
} from '../../helpers/nodeSqliteTestDriver';

describe('Tela de Exercícios (RNTL + SQLite real)', () => {
  it('cadastra exercício personalizado, pesquisa, edita e arquiva', async () => {
    const clock = createSequentialClock();
    const ctx = await createTestDatabaseContext({ clock });
    const services = createAppServices(ctx.unitOfWork, clock);

    try {
      const view = await render(
        <AppServicesProvider services={services}>
          <ExercisesScreen />
        </AppServicesProvider>,
      );

      await waitFor(() => {
        expect(view.getByText('Nenhum exercício encontrado')).toBeTruthy();
      });

      await fireEvent.press(view.getByRole('button', { name: '+ Novo exercício' }));
      await fireEvent.changeText(view.getByLabelText('Nome do exercício'), 'Búlgaro');
      await fireEvent.press(view.getByRole('button', { name: 'Quadríceps' }));
      await fireEvent.press(view.getByRole('button', { name: 'Halteres' }));
      await fireEvent.press(view.getByRole('button', { name: 'Salvar exercício' }));

      await waitFor(() => {
        expect(view.getByText('Búlgaro')).toBeTruthy();
      });

      // Pesquisa sem acento encontra o exercício.
      await fireEvent.changeText(view.getByLabelText('Pesquisar exercícios'), 'bulgaro');
      await waitFor(() => {
        expect(view.getByText('Búlgaro')).toBeTruthy();
      });

      // Edita o exercício.
      await fireEvent.press(view.getByRole('button', { name: 'Editar Búlgaro' }));
      await fireEvent.changeText(view.getByLabelText('Nome do exercício'), 'Agachamento Búlgaro');
      await fireEvent.press(view.getByRole('button', { name: 'Salvar alterações' }));
      await fireEvent.changeText(view.getByLabelText('Pesquisar exercícios'), '');

      await waitFor(() => {
        expect(view.getByText('Agachamento Búlgaro')).toBeTruthy();
      });

      // Arquiva e confere na aba Arquivados.
      await fireEvent.press(view.getByRole('button', { name: 'Arquivar Agachamento Búlgaro' }));
      await waitFor(() => {
        expect(view.getByText('Nenhum exercício encontrado')).toBeTruthy();
      });

      await fireEvent.press(view.getByRole('button', { name: 'Arquivados' }));
      await waitFor(() => {
        expect(view.getByText('Agachamento Búlgaro')).toBeTruthy();
      });
    } finally {
      await ctx.close();
    }
  });
});
