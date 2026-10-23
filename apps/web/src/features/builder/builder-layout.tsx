import type { ReactNode } from "react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

type BuilderLayoutProps = { header: ReactNode; chat: ReactNode; preview: ReactNode };

export function BuilderLayout({ header, chat, preview }: BuilderLayoutProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {header}
      <ResizablePanelGroup direction="horizontal" autoSaveId="crafter-builder" className="min-h-0 flex-1 pr-2 pb-2">
        <ResizablePanel defaultSize={35} minSize={25} maxSize={60} className="flex min-w-0 flex-col">
          {chat}
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={65} minSize={30} className="flex min-w-0 flex-col rounded-xl border border-border bg-card shadow-xs">
          {preview}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
