import type { ComponentProps } from "react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { cn } from "@/lib/cn";

export const ResizablePanel = Panel;

export function ResizablePanelGroup({ className, ...props }: ComponentProps<typeof PanelGroup>) {
  return <PanelGroup className={cn("flex h-full w-full", className)} {...props} />;
}

export function ResizableHandle({ className, ...props }: ComponentProps<typeof PanelResizeHandle>) {
  return (
    <PanelResizeHandle
      className={cn("relative w-2 outline-none after:absolute after:inset-y-0 after:left-1/2 after:my-auto after:h-10 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-transparent after:transition-colors hover:after:bg-border focus-visible:after:bg-ring data-[resize-handle-state=drag]:after:bg-ring", className)}
      {...props}
    />
  );
}
