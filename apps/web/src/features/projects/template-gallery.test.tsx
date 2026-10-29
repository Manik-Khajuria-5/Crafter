import { fireEvent, render, screen } from "@testing-library/react";
import { expect, mock, test } from "bun:test";
import { projectNameFrom } from "./naming";
import { TemplateGallery } from "./template-gallery";
import { TEMPLATES, type Template } from "./templates";

test("choosing a template shows its prompt and hands it over", () => {
  const onPick = mock((_template: Template) => undefined);
  render(<TemplateGallery onPick={onPick} />);
  fireEvent.click(screen.getByRole("button", { name: /Budget planner/ }));
  expect(onPick).not.toHaveBeenCalled();
  expect(screen.getByText(/personal budget planner/).getAttribute("aria-hidden")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Use this template" }));
  expect(onPick.mock.calls[0]![0].prompt).toContain("budget planner");
});

test("moves on when the countdown ends and starts again after the last one", () => {
  const { container } = render(<TemplateGallery onPick={() => undefined} />);
  const selected = () => screen.getAllByRole("button", { pressed: true }).map((button) => button.textContent);
  const finish = () => fireEvent.animationEnd(container.querySelector(".countdown")!);
  expect(selected()[0]).toContain(TEMPLATES[0]!.title);
  finish();
  expect(selected()[0]).toContain(TEMPLATES[1]!.title);
  for (let turn = 1; turn < TEMPLATES.length; turn += 1) finish();
  expect(selected()[0]).toContain(TEMPLATES[0]!.title);
});

test("templates are distinct and give usable project names", () => {
  expect(new Set(TEMPLATES.map(({ id }) => id)).size).toBe(TEMPLATES.length);
  expect(new Set(TEMPLATES.map(({ prompt }) => projectNameFrom(prompt))).size).toBe(TEMPLATES.length);
});
