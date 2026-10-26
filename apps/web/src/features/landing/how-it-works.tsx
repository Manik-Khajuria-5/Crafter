import { Boxes, Cpu, Globe, Hammer, MessageCircleQuestion, Save, Server, ShieldCheck, Waypoints } from "lucide-react";

const STEPS = [
  { icon: MessageCircleQuestion, title: "Understand", text: "A vague request gets up to three questions first. Bigger apps also get three mockups, and you pick the one to build." },
  { icon: Waypoints, title: "Plan", text: "A planner splits the work into at most eight tasks and records which ones depend on each other." },
  { icon: Hammer, title: "Build", text: "Independent tasks run side by side. Each agent works on its own git branch, so nobody overwrites anybody else." },
  { icon: ShieldCheck, title: "Check", text: "Branches are merged and compiled. A debugger fixes what breaks, then a tester reviews the result against your request." },
  { icon: Save, title: "Keep", text: "Every round is saved as a version. You can go back to any of them, change the app by chatting, or publish it." },
];

const PARTS = [
  { icon: Globe, name: "Browser", does: "Shows every event of the run as it happens, and picks up where it left off after a lost connection." },
  { icon: Server, name: "API", does: "Checks who you are, queues the run and streams its events. It never runs generated code." },
  { icon: Cpu, name: "Worker", does: "Runs the agents. If it crashes in the middle of a build, the run is picked up again from the last saved step." },
  { icon: Boxes, name: "Sandbox", does: "A separate cloud machine for each project. All generated code lives and runs there." },
];

export function HowItWorks() {
  return (
    <>
      <section id="agents" aria-labelledby="how-heading" className="flex flex-col gap-8">
        <h2 id="how-heading" className="text-3xl font-semibold tracking-tight">
          What happens after you press Build
        </h2>
        <ol className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex flex-col gap-2">
              <span className="mb-2 flex items-center gap-3 after:h-px after:flex-1 after:bg-border">
                <Icon aria-hidden className="size-6 text-brand" />
              </span>
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="where-heading" className="grid gap-8 rounded-2xl bg-muted p-6 sm:p-10 lg:grid-cols-[1fr_2fr]">
        <h2 id="where-heading" className="text-3xl font-semibold tracking-tight">
          Where it runs
        </h2>
        <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {PARTS.map(({ icon: Icon, name, does }) => (
            <div key={name} className="flex flex-col gap-1.5">
              <dt className="flex items-center gap-2 font-medium">
                <Icon aria-hidden className="size-4 text-brand" />
                {name}
              </dt>
              <dd className="text-sm text-muted-foreground">{does}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
