import test from 'node:test';
import assert from 'node:assert/strict';
import { registerRefreshListener, triggerClientRefreshListeners } from './app-refresh';

test('ejecuta suscriptores registrados, aísla errores y respeta la desuscripción', async () => {
  let countA = 0;
  let countB = 0;

  const unsubA = registerRefreshListener(async () => {
    countA += 1;
  });
  const unsubFail = registerRefreshListener(() => {
    throw new Error('fallo simulado');
  });
  const unsubB = registerRefreshListener(() => {
    countB += 1;
  });

  const originalError = console.error;
  console.error = () => {};
  try {
    await triggerClientRefreshListeners();
    assert.equal(countA, 1);
    assert.equal(countB, 1);

    unsubA();
    unsubFail();
    await triggerClientRefreshListeners();
    assert.equal(countA, 1);
    assert.equal(countB, 2);
  } finally {
    unsubB();
    console.error = originalError;
  }
});
