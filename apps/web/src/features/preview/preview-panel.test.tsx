import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "bun:test";
import { PreviewPanel } from "./preview-panel";

const frame = () => screen.getByTitle("Preview") as HTMLIFrameElement;

describe("PreviewPanel", () => {
  test("waits for a preview url", () => {
    render(<PreviewPanel projectId="p1" url={null} building hint="Starting the preview…" buildErrors={[]} />);
    expect(screen.getByText("Starting the preview…")).toBeTruthy();
  });

  test("navigates within the sandbox from the url bar", () => {
    render(<PreviewPanel projectId="p1" url="https://5173-abc.e2b.app" building={false} hint="" buildErrors={[]} />);
    expect(frame().getAttribute("src")).toBe("https://5173-abc.e2b.app/");
    const bar = screen.getByLabelText("Preview path");
    fireEvent.change(bar, { target: { value: "about" } });
    fireEvent.submit(bar.closest("form")!);
    expect(frame().getAttribute("src")).toBe("https://5173-abc.e2b.app/about");
  });

  test("resizes for mobile and remembers the choice", () => {
    render(<PreviewPanel projectId="p1" url="https://5173-abc.e2b.app" building={false} hint="" buildErrors={[]} />);
    fireEvent.click(screen.getByRole("radio", { name: "Mobile" }));
    expect(frame().style.width).toBe("390px");
    expect(localStorage.getItem("crafter-preview-device")).toBe("mobile");
  });
});
