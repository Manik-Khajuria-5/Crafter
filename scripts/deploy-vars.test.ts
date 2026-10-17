import { expect, test } from "bun:test";
import { Glob } from "bun";

const root = new URL("..", import.meta.url).pathname;
const read = (path: string) => Bun.file(`${root}${path}`).text();

async function usedVariables(): Promise<string[]> {
  const files = await Array.fromAsync(new Glob("deploy/k8s/**/*.yaml").scan(root));
  const texts = await Promise.all(files.map(read));
  return [...new Set(texts.flatMap((text) => [...text.matchAll(/\$\{([A-Z0-9_]+)\}/g)].map(([, name]) => name!)))].sort();
}

test("the render script fills every variable in the manifests and no others", async () => {
  const names = /names=\(([^)]*)\)/.exec(await read("deploy/render.sh"))![1]!.split(/\s+/);
  expect(names.sort()).toEqual(await usedVariables());
});
