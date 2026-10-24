import { usePageTitle } from "@/app/page-title";
import { ErrorState, LoadingState } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KeySection } from "@/features/settings/key-section";
import { ModelPicker } from "@/features/settings/model-picker";
import { ProfileForm } from "@/features/settings/profile-form";
import { useSettings } from "@/features/settings/queries";

export function SettingsPage() {
  usePageTitle("Settings");
  const { data, isPending, error, refetch } = useSettings();
  if (isPending) return <LoadingState label="Loading settings…" />;
  if (error) return <ErrorState title="Could not load settings" error={error} onRetry={() => void refetch()} />;

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <CardDescription>How you appear in Crafter.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm profile={data.settings.profile} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Coding model</CardTitle>
          <CardDescription>The model that writes your app's code.</CardDescription>
        </CardHeader>
        <CardContent>
          <ModelPicker models={data.models} value={data.settings.preferredModel} />
        </CardContent>
      </Card>
      <Card id="own-key-card">
        <CardHeader>
          <CardTitle>Your own API key</CardTitle>
          <CardDescription>Builds use your Anthropic account and do not count against your Crafter allowance. The key is stored encrypted.</CardDescription>
        </CardHeader>
        <CardContent>
          <KeySection />
        </CardContent>
      </Card>
    </section>
  );
}
