import { useState } from "react";
import { usePageTitle } from "@/app/page-title";
import { PageHeader } from "@/components/page-header";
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
    <>
      <PageHeader title="Admin" description="Usage, cost and who has access.">
        <div className="flex rounded-full bg-muted p-1">
          {WINDOWS.map((count) => (
            <Button key={count} size="sm" variant="ghost" aria-pressed={days === count} className="rounded-full aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs" onClick={() => setDays(count)}>
              {count} days
            </Button>
          ))}
        </div>
      </PageHeader>
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10">
        <UsageView report={data} />
        <div className="grid gap-4 md:grid-cols-2">
          <Invites />
          <GuestLinks />
        </div>
      </section>
    </>
  );
}
