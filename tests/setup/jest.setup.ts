import { globalErrorReporter } from '@/services';

afterEach(() => {
  globalErrorReporter.clear();
});
