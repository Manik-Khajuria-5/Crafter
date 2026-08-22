import { MutationCache, QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";

const retryable = (failures: number, error: Error) => failures < 2 && !(error instanceof ApiError && error.status < 500);

export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (!mutation.meta?.inlineError) toast.error(error.message);
    },
  }),
  defaultOptions: { queries: { staleTime: 15_000, retry: retryable, refetchOnWindowFocus: false } },
});
