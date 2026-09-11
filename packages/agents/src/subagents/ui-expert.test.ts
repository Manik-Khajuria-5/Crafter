import { expect, test } from "bun:test";
import { FakeProvider, say } from "../llm/providers/fake";
import type { ModelRole } from "../llm/registry";
import { FakeSandbox } from "../sandbox/fake";
import { defaultSkills } from "./skills";
import { uiExpert } from "./ui-expert";

test("the ui expert is offered the design guides and the chosen design", async () => {
  const llm = new FakeProvider([say("Styled.")]);
  const roles: ModelRole[] = [];
  await uiExpert.run(
    { title: "Theme", detail: "Style the app.", background: "Chosen design: warm paper." },
    {
      sandbox: new FakeSandbox(),
      registry: { forRole: (role) => (roles.push(role), { provider: "fake", model: "fake", maxTokens: 100, llm }) },
      onEvent: () => undefined,
      skills: await defaultSkills(),
    },
  );
  const [request] = llm.requests;
  expect(roles).toEqual(["uiExpert"]);
  for (const guide of ["visual-design", "responsive-layout", "motion", "forms"]) expect(request!.system).toContain(`${guide} (`);
  expect(request!.messages[0]!.content[0]).toMatchObject({ text: expect.stringContaining("Chosen design: warm paper.") });
});
