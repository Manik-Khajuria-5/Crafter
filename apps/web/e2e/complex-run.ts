const todo = (key: string, title: string, role: string, dependsOn: string[] = []) => ({ key, title, detail: `Build the ${title.toLowerCase()}.`, role, dependsOn, files: [] });

const worked = (key: string, role: string, title: string, path: string) => [
  { type: "todo_updated", key, status: "RUNNING" },
  { type: "agent_started", role, title, task: key },
  { type: "tool_call", callId: "c1", name: "write_file", input: { path }, task: key },
  { type: "tool_result", callId: "c1", name: "write_file", ok: true, output: `created ${path}`, task: key },
  { type: "assistant_text", text: `${title} is ready.`, task: key },
  { type: "agent_finished", role, title, ok: true, summary: "ok", task: key },
  { type: "todo_updated", key, status: "DONE", summary: `${title} is ready.` },
];

export const DESIGNS = [
  { id: "d1", title: "Quiet ledger", html: "<html><head></head><body><h1>Ledger CRM</h1></body></html>" },
  { id: "d2", title: "Bright board", html: "<html><head></head><body><h1>Board CRM</h1></body></html>" },
];

export const designPause = { type: "select_design", variants: DESIGNS.map(({ id, title }) => ({ id, title, previewUrl: `/runs/r/designs/${id}` })) };

export const teamBuild = [
  { type: "preview_ready", url: "https://5173-fake.e2b.app" },
  {
    type: "todo_planned",
    todos: [todo("store", "Contact store", "coder"), todo("theme", "Theme", "uiExpert"), todo("list", "Contact list", "coder", ["store", "theme"]), todo("chart", "Deal chart", "coder", ["store"])],
  },
  ...worked("store", "coder", "Contact store", "src/store.ts"),
  ...worked("theme", "uiExpert", "Theme", "src/theme.ts"),
  { type: "todo_updated", key: "list", status: "RUNNING" },
  { type: "agent_started", role: "coder", title: "Contact list", task: "list" },
  { type: "todo_updated", key: "chart", status: "RUNNING" },
  { type: "agent_started", role: "coder", title: "Deal chart", task: "chart" },
];
