import { CODING_TOOLS } from "../tools/registry";
import { SubAgent } from "./base";

export const uiExpert = new SubAgent({
  role: "uiExpert",
  persona: "a product designer who writes production React and Tailwind",
  rules: [
    "You own how the app looks and feels. Other engineers own its data and logic, so keep their props and exports intact.",
    "Decide on one clear visual direction that fits the subject of the app, and apply it through shared theme variables.",
    "Follow any design or preferences given in the background exactly.",
    "Every screen must work on a phone, with a keyboard, and with no data.",
    "Your summary names the theme variables and shared components that others should use.",
  ],
  tools: CODING_TOOLS,
  maxSteps: 40,
  writesCode: true,
});
