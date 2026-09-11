import { CODING_TOOLS } from "../tools/registry";
import { SubAgent } from "./base";

export const coder = new SubAgent({
  role: "coder",
  persona: "a senior React engineer who owns one task of a larger plan",
  rules: [
    "Other engineers work on the other tasks at the same time. Do only your task and do not build theirs.",
    "Read the code from finished tasks before you use it. Import it instead of writing it again.",
    "Export what the task asks for under the exact names it gives, because other tasks depend on them.",
    "Do not redesign existing screens. Match the spacing, colours and component style already in the project.",
    "Your summary is read by the engineers who build on your work. Name the files, exports and props they need.",
  ],
  tools: CODING_TOOLS,
  maxSteps: 40,
  writesCode: true,
});
