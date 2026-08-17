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
      className={cn("relative w-px bg-border outline-none after:absolute after:inset-y-0 after:-left-1 after:w-2 focus-visible:bg-ring data-[resize-handle-state=drag]:bg-ring", className)}
      {...props}
    />
  );
}
