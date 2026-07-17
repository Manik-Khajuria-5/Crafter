import { validateMessage } from "./rules";

const file = Bun.argv[2];
if (!file) {
  console.error("usage: check-msg <message-file>");
  process.exit(2);
}
const errors = validateMessage(await Bun.file(file).text());
for (const error of errors) console.error(`commit message: ${error}`);
process.exit(errors.length > 0 ? 1 : 0);
