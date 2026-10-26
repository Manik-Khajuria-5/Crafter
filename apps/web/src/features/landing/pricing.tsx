import { Check } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { FREE_STEPS } from "@/features/projects/prompt-box";
import { cn } from "@/lib/cn";

const PLANS = [
  { name: "Free", price: "$0", note: "No card needed", to: "/sign-up", action: "Get started", points: [`${FREE_STEPS} build steps`, "Live preview and code view", "Every version saved", "Publish to a public address"] },
  { name: "Your own key", price: "Pay Anthropic", note: "Crafter adds nothing on top", to: "/settings", action: "Add a key", points: ["Builds do not use up your steps", "Anthropic bills you for what you use", "Your key is stored encrypted", "Remove it whenever you like"] },
];

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="grid gap-8 lg:grid-cols-[1fr_2fr]">
      <div className="flex flex-col gap-3">
        <h2 id="pricing-heading" className="text-3xl font-semibold tracking-tight">
          Pricing
        </h2>
        <p className="max-w-sm text-muted-foreground">One step is one answer from a model, and a build uses many of them. Start free, then bring your own key.</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        {PLANS.map(({ name, price, note, to, action, points }, index) => (
          <div key={name} className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-xs">
            <div>
              <h3 className="font-medium">{name}</h3>
              <p className="mt-2 text-3xl font-semibold tracking-tight">{price}</p>
              <p className="text-sm text-muted-foreground">{note}</p>
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              {points.map((point) => (
                <li key={point} className="flex gap-2">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {point}
                </li>
              ))}
            </ul>
            <Link to={to} className={cn(buttonVariants({ variant: index === 0 ? "brand" : "outline" }), "mt-auto")}>
              {action}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
