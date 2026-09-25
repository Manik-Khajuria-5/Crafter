import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";

export const useDesign = (runId: string, designId: string) =>
  useQuery({ queryKey: ["runs", runId, "designs", designId], queryFn: () => api.runs.design(runId, designId), staleTime: Infinity });
