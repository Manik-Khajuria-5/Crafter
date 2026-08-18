import type { ReactNode } from "react";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

type BuilderLayoutProps = { header: ReactNode; chat: ReactNode; status?: ReactNode; preview: ReactNode };

export function BuilderLayout({ header, chat, status, preview }: BuilderLayoutProps) {
  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-border px-4">{header}</div>
      <ResizablePanelGroup direction="horizontal" autoSaveId="crafter-builder" className="min-h-0 flex-1">
        <ResizablePanel defaultSize={35} minSize={25} maxSize={60} className="flex min-w-0 flex-col">
          {chat}
          {status}
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={65} minSize={30} className="flex min-w-0 flex-col">
          {preview}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
