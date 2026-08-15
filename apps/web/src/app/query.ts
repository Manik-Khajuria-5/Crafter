import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/client";

const retryable = (failures: number, error: Error) => failures < 2 && !(error instanceof ApiError && error.status < 500);

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: retryable, refetchOnWindowFocus: false } },
});
