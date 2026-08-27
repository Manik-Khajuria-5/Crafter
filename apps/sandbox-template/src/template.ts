import { Template, waitForPort } from "e2b";

export const WORKDIR = "/home/user/app";
export const DEV_PORT = 5173;

const workspace = new URL("../../react-template", import.meta.url).pathname;

const WORKSPACE_FILES = [".gitignore", "package.json", "index.html", "vite.config.ts", "tsconfig.json", "src", "public"];

export const template = Template({
  fileContextPath: workspace,
  fileIgnorePatterns: ["node_modules", "dist", ".turbo"],
})
  .fromNodeImage("22")
  .setUser("root")
  .runCmd("apt-get update && apt-get install -y --no-install-recommends git ripgrep && rm -rf /var/lib/apt/lists/*")
  .setUser("user")
  .runCmd([
    `mkdir -p ${WORKDIR}`,
    "git config --global user.name crafter",
    "git config --global user.email crafter@localhost",
    "git config --global init.defaultBranch main",
  ])
  .setWorkdir(WORKDIR)
  .copy(WORKSPACE_FILES, `${WORKDIR}/`, { user: "user" })
  .runCmd(["npm install --no-audit --no-fund", "git init", "git add -A", "git commit -m init"])
  .setStartCmd("npm run dev", waitForPort(DEV_PORT));
