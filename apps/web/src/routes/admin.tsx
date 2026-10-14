import { useState } from "react";
import { usePageTitle } from "@/app/page-title";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { GuestLinks, Invites } from "@/features/admin/access-lists";
import { useUsage } from "@/features/admin/queries";
import { UsageView } from "@/features/admin/usage-view";

const WINDOWS = [7, 30, 90];

export function AdminPage() {
  usePageTitle("Admin");
  const [days, setDays] = useState(30);
  const { data, error, refetch } = useUsage(days);
  if (error) return <ErrorState title="Could not load usage" error={error} onRetry={() => void refetch()} />;
  if (!data) return <LoadingState label="Loading usage…" />;
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
        <div className="flex gap-1">
          {WINDOWS.map((count) => (
            <Button key={count} size="sm" variant="outline" aria-pressed={days === count} className="aria-pressed:bg-muted" onClick={() => setDays(count)}>
              {count} days
            </Button>
          ))}
        </div>
      </div>
      <UsageView report={data} />
      <div className="grid gap-4 md:grid-cols-2">
        <Invites />
        <GuestLinks />
      </div>
    </section>
  );
}
