import { envelope, type AgentEvent, type AgentRole } from "@crafter/shared/client";
import { feedReducer, initialFeed, type RunFeed } from "@/features/run/events-reducer";

export const DEMO_PROMPT = "A sales dashboard for my shop";
const RUN_ID = "demo";

type Task = { key: string; title: string; role: AgentRole; path: string; dependsOn: string[] };

const TASKS: Task[] = [
  { key: "theme", title: "Layout and theme", role: "uiExpert", path: "src/index.css", dependsOn: [] },
  { key: "data", title: "Sample data", role: "coder", path: "src/lib/metrics.ts", dependsOn: [] },
  { key: "chart", title: "Daily chart", role: "coder", path: "src/components/DailyChart.tsx", dependsOn: ["data", "theme"] },
  { key: "orders", title: "Order list", role: "coder", path: "src/components/Orders.tsx", dependsOn: ["data"] },
];

const start = ({ key, role, title, path }: Task): AgentEvent[] => [
  { type: "todo_updated", key, status: "RUNNING" },
  { type: "agent_started", role, title, task: key },
  { type: "tool_call", callId: key, name: "write_file", input: { path }, task: key },
];

const finish = ({ key, role, title }: Task): AgentEvent[] => [
  { type: "agent_finished", role, title, ok: true, summary: "", task: key },
  { type: "todo_updated", key, status: "DONE" },
];

const [theme, data, chart, orders] = TASKS as [Task, Task, Task, Task];

const BEATS: AgentEvent[][] = [
  [{ type: "run_started", prompt: DEMO_PROMPT }],
  [{ type: "todo_planned", todos: TASKS.map(({ key, title, role, dependsOn }) => ({ key, title, role, dependsOn, detail: title, files: [] })) }],
  [...start(data), ...start(theme)],
  finish(theme),
  [...finish(data), ...start(chart), ...start(orders)],
  finish(chart),
  finish(orders),
  [{ type: "tool_call", callId: "types", name: "run_command", input: { command: "npx tsc --noEmit" } }],
  [{ type: "run_completed", summary: "Your dashboard is ready." }],
];

function playBeats(): RunFeed[] {
  let id = 0;
  let feed = initialFeed(RUN_ID);
  return BEATS.map((events) => {
    for (const event of events) feed = feedReducer(feed, { type: "message", message: envelope((id += 1), RUN_ID, event) });
    return feed;
  });
}

export const DEMO_FRAMES = playBeats();
