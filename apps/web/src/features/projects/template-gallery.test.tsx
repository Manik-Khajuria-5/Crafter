import { fireEvent, render, screen } from "@testing-library/react";
import { expect, mock, test } from "bun:test";
import { projectNameFrom } from "./naming";
import { TemplateGallery } from "./template-gallery";
import { TEMPLATES, type Template } from "./templates";

test("picking a card hands over its prompt", () => {
  const onPick = mock((_template: Template) => undefined);
  render(<TemplateGallery onPick={onPick} />);
  fireEvent.click(screen.getByRole("button", { name: /Budget planner/ }));
  expect(onPick.mock.calls[0]![0].prompt).toContain("budget planner");
});

test("templates are distinct and give usable project names", () => {
  expect(new Set(TEMPLATES.map(({ id }) => id)).size).toBe(TEMPLATES.length);
  expect(new Set(TEMPLATES.map(({ prompt }) => projectNameFrom(prompt))).size).toBe(TEMPLATES.length);
});
