const STEPS = [
  { title: "Understand", text: "A vague request gets up to three questions first. Bigger apps also get three mockups, and you pick the one to build." },
  { title: "Plan", text: "A planner splits the work into at most eight tasks and records which ones depend on each other." },
  { title: "Build", text: "Independent tasks run side by side. Each agent works on its own git branch, so nobody overwrites anybody else." },
  { title: "Check", text: "Branches are merged and compiled. A debugger fixes what breaks, then a tester reviews the result against your request." },
  { title: "Keep", text: "Every round is saved as a version. You can go back to any of them, change the app by chatting, or publish it." },
];

const PARTS = [
  { name: "Browser", does: "Shows every event of the run as it happens, and picks up where it left off after a lost connection." },
  { name: "API", does: "Checks who you are, queues the run and streams its events. It never runs generated code." },
  { name: "Worker", does: "Runs the agents. If it crashes in the middle of a build, the run is picked up again from the last saved step." },
  { name: "Sandbox", does: "A separate cloud machine for each project. All generated code lives and runs there." },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="flex w-full flex-col gap-10 pt-12 text-left">
      <div className="flex flex-col gap-5">
        <h2 id="how-heading" className="text-2xl font-semibold tracking-tight">
          What happens after you press Build
        </h2>
        <ol className="flex flex-col">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="grid grid-cols-[2rem_1fr] gap-x-2 border-t border-border py-4 sm:grid-cols-[2rem_8rem_1fr]">
              <span aria-hidden className="text-muted-foreground tabular-nums">
                {index + 1}
              </span>
              <h3 className="font-medium">{title}</h3>
              <p className="col-start-2 text-sm text-muted-foreground sm:col-start-3">{text}</p>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-col gap-5">
        <h2 className="text-2xl font-semibold tracking-tight">Where it runs</h2>
        <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {PARTS.map(({ name, does }) => (
            <div key={name} className="flex flex-col gap-1">
              <dt className="font-medium">{name}</dt>
              <dd className="text-sm text-muted-foreground">{does}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
