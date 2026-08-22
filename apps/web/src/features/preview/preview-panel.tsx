import { useState, type FormEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { DeviceToggle } from "./device-toggle";
import { frameStyle, storeDevice, storedDevice, type Device } from "./devices";
import { displayHost, normalizePath, previewSrc } from "./preview-url";

type PreviewPanelProps = { url: string | null; building: boolean };

export function PreviewPanel({ url, building }: PreviewPanelProps) {
  const [path, setPath] = useState("/");
  const [draft, setDraft] = useState("/");
  const [reloads, setReloads] = useState(0);
  const [device, setDevice] = useState<Device>(() => storedDevice());
  const chooseDevice = (next: Device) => {
    setDevice(next);
    storeDevice(next);
  };

  if (!url) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        {building ? "Starting the preview…" : "The preview appears here."}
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
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-2">
        <Button variant="ghost" size="sm" aria-label="Reload preview" onClick={() => setReloads((count) => count + 1)}>
          ↻
        </Button>
        <form onSubmit={navigate} className="flex flex-1 items-center gap-1 rounded-md bg-muted px-2">
          <span className="hidden text-xs text-muted-foreground md:inline">{displayHost(url)}</span>
          <Input
            aria-label="Preview path"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="h-7 border-0 bg-transparent px-0 font-mono text-xs focus-visible:ring-0"
          />
        </form>
        <DeviceToggle value={device} onChange={chooseDevice} />
        <a href={src} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "sm" })} aria-label="Open preview in a new tab">
          ↗
        </a>
      </div>
      <div className={cn("flex min-h-0 flex-1 justify-center overflow-auto", device !== "desktop" && "bg-muted p-4")}>
        <iframe
          key={`${url}:${reloads}`}
          title="Preview"
          src={src}
          style={frameStyle(device)}
          className={cn("shrink-0 border-0 bg-white", device !== "desktop" && "rounded-lg shadow-lg")}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        />
      </div>
    </div>
  );
}
