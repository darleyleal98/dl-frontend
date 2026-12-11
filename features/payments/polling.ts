/** Consulta o status enquanto a cobrança está aberta, com intervalo crescente e prazo final. */
export const POLL_LIMIT_MS = 30 * 60 * 1000;
const MAX_DELAY_MS = 60 * 1000;

/** Intervalo até a próxima consulta, ou `null` quando a consulta automática acaba. */
export function nextPollDelay(elapsedMs: number, failures: number): number | null {
  if (elapsedMs >= POLL_LIMIT_MS) return null;
  const base = elapsedMs < 2 * 60 * 1000 ? 5000 : elapsedMs < 10 * 60 * 1000 ? 10000 : 30000;
  if (failures <= 0) return base;
  return Math.min(MAX_DELAY_MS, base * 2 ** Math.min(failures, 4));
}
