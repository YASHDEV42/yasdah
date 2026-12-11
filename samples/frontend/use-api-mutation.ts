// Source (private repo): frontend/lib/api/mutation.ts
// What: the single wrapper every API write goes through (SWR mutation).
// Why it's interesting: typed errors, cache invalidation, and a failed refresh never fails a successful write.

import { useSWRConfig, type ScopedMutator } from "swr";
import useSWRMutation from "swr/mutation";
import { type ApiError, unwrapApiResponse } from "./query";

type ApiResponse = { status: number; data: unknown; headers: Headers };

/**
 * One API mutation: a generated client call, unwrapped (any non-2xx throws an
 * `ApiError` with the backend code), then `invalidate` through the
 * `lib/api/cache.ts` helpers in the caller's SWR provider. `trigger` resolves
 * after the refresh; `isMutating` disables the controls meanwhile. A failed
 * refresh does not fail the mutation that already succeeded.
 */
export function useApiMutation<Arg, Data = unknown>(
  name: string,
  request: (arg: Arg) => Promise<ApiResponse>,
  invalidate?: (
    mutate: ScopedMutator,
    data: Data,
    arg: Arg,
  ) => Promise<unknown>,
) {
  const { mutate } = useSWRConfig();
  return useSWRMutation<Data, ApiError, readonly ["mutation", string], Arg>(
    ["mutation", name] as const,
    async (_key, { arg }) => {
      const data = await unwrapApiResponse<Data>(() => request(arg));
      await invalidate?.(mutate, data, arg)?.catch(() => undefined);
      return data;
    },
  );
}
