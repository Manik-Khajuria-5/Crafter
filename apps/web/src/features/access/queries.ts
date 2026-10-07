import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";

export const accessKey = ["access"] as const;

export const useAccess = (enabled = true) => useQuery({ queryKey: accessKey, queryFn: api.access.get, enabled });
