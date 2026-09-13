import type { AgentRole } from "@crafter/shared";
import type { SubAgent } from "./base";
import { coder } from "./coder";
import { debuggerAgent } from "./debugger";
import { researcher } from "./researcher";
import { tester } from "./tester";
import { uiExpert } from "./ui-expert";

export const TEAM: Record<AgentRole, SubAgent> = { coder, uiExpert, tester, debugger: debuggerAgent, researcher };
