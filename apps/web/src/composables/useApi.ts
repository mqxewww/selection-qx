import type { ApiError } from "@selection-qx/server";
import { DetailedError } from "hono/client";
import { ref } from "vue";

/**
 * Runs API calls and exposes their loading state and error message. The error is rethrown so the
 * caller stops where it is (a modal stays open when its request fails).
 */
export function useApi() {
  const loading = ref(false);
  const error = ref<string | null>(null);

  async function run<T>(request: () => Promise<T>): Promise<T> {
    loading.value = true;
    error.value = null;
    try {
      return await request();
    } catch (err) {
      error.value = errorMessage(err);
      throw err;
    } finally {
      loading.value = false;
    }
  }

  return { loading, error, run };
}

function errorMessage(err: unknown) {
  if (err instanceof DetailedError) {
    const body = err.detail?.data as Partial<ApiError> | undefined;
    return body?.error?.message ?? "Le serveur a répondu par une erreur inattendue.";
  }
  // fetch rejects with a TypeError when the server cannot be reached.
  if (err instanceof TypeError)
    return "Impossible de joindre le serveur, veuillez vérifier votre connexion et réessayer.";
  return "Une erreur inattendue est survenue.";
}
