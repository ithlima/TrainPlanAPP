import { globalErrorReporter } from '@/services';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
}));

afterEach(() => {
  globalErrorReporter.clear();
});
