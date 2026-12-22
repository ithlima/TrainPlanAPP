import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';

/**
 * Incrementa um contador toda vez que a tela/aba recebe foco novamente
 * (ex.: ao voltar de uma rota Stack após concluir treino, editar modelo ou restaurar backup).
 */
export function useFocusRefreshTick(): number {
  const navigation = useNavigation();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      setTick((prev) => prev + 1);
    });
    return unsubscribe;
  }, [navigation]);

  return tick;
}
