import { AppWindow, ExternalLink, RotateCw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { TroublePanel } from "./trouble-panel";
import { DeviceToggle } from "./device-toggle";
import { frameStyle, storeDevice, storedDevice, type Device } from "./devices";
import { displayHost, normalizePath, previewSrc } from "./preview-url";

type PreviewPanelProps = { projectId: string; url: string | null; building: boolean; hint: string; buildErrors: string[] };

export function PreviewPanel({ projectId, url, building, hint, buildErrors }: PreviewPanelProps) {
  const [path, setPath] = useState("/");
  const [draft, setDraft] = useState("/");
  const [reloads, setReloads] = useState(0);
  const [trouble, setTrouble] = useState(false);
  const [device, setDevice] = useState<Device>(() => storedDevice());
  const chooseDevice = (next: Device) => {
    setDevice(next);
    storeDevice(next);
  };

  const troublePanel = trouble ? (
    <TroublePanel
      projectId={projectId}
      buildErrors={buildErrors}
      busy={building}
      onRestarted={() => setReloads((count) => count + 1)}
      onClose={() => setTrouble(false)}
    />
  ) : null;

  if (!url) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 p-6 text-center text-sm text-muted-foreground">
          <AppWindow aria-hidden className={cn("size-10 stroke-1", building && "animate-pulse text-brand")} />
          {hint}
          {!building && buildErrors.length > 0 && !trouble ? (
            <Button variant="outline" size="sm" onClick={() => setTrouble(true)}>
              See what went wrong
            </Button>
          ) : null}
        </div>
        {troublePanel}
      </div>
    );
  }

  const src = previewSrc(url, path);
  const navigate = (event: FormEvent) => {
    event.preventDefault();
    setPath(normalizePath(draft));
    setReloads((count) => count + 1);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-2">
        <Button variant="ghost" size="icon" aria-label="Reload preview" onClick={() => setReloads((count) => count + 1)}>
          <RotateCw aria-hidden />
        </Button>
        <form onSubmit={navigate} className="flex min-w-0 flex-1 items-center gap-1 rounded-full bg-muted px-4">
          <span className="hidden max-w-48 shrink-0 truncate text-xs text-muted-foreground lg:inline">{displayHost(url)}</span>
          <Input
            aria-label="Preview path"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="h-7 border-0 bg-transparent px-0 font-mono text-xs focus-visible:ring-0"
          />
        </form>
        <DeviceToggle value={device} onChange={chooseDevice} />
        <Button variant={trouble ? "outline" : "ghost"} size="sm" onClick={() => setTrouble((open) => !open)} aria-expanded={trouble}>
          {buildErrors.length > 0 ? <span className="size-2 rounded-full bg-destructive" /> : null}
          Trouble?
        </Button>
        <a href={src} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="Open preview in a new tab">
          <ExternalLink aria-hidden />
        </a>
      </div>
      <div className={cn("flex min-h-0 flex-1 justify-center overflow-auto rounded-b-xl", device !== "desktop" && "bg-muted p-4")}>
        <iframe
          key={`${url}:${reloads}`}
          title="Preview"
          src={src}
          style={frameStyle(device)}
          className={cn("shrink-0 border-0 bg-white", device !== "desktop" && "rounded-lg shadow-lg")}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        />
      </div>
      {troublePanel}
    </div>
  );
}
