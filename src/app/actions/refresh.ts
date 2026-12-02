'use server';

import { revalidatePath } from 'next/cache';

/**
 * Revalida en servidor la ruta actual del usuario (solo rutas internas relativas).
 */
export async function revalidateCurrentPathAction(pathname: string): Promise<{ ok: boolean }> {
  const safePath =
    typeof pathname === 'string' && pathname.startsWith('/') && !pathname.startsWith('//')
      ? pathname
      : '/';

  revalidatePath(safePath);
  return { ok: true };
}
