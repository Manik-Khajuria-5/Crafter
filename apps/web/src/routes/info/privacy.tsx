import { contactLine } from "./contact";
import { InfoPage } from "./info-page";

const TEXT = `
This page says what Crafter stores and who else handles it.

## What is stored

- **Your account:** name, email address, and a hash of your password. If you sign in with Google, the Google account id and the tokens Google issues for it.
- **Your sessions:** the IP address and browser name of each sign-in.
- **Your projects:** prompts, answers, generated code, the log of each run, and saved versions.
- **Your settings:** the model you prefer, and your Anthropic key if you add one. The key is encrypted, and the site never shows it again in full.
- **Usage:** how many steps and tokens you used. Administrators can see this next to your email address.

## Who else handles it

- **Anthropic** receives your prompts and project code to write the answers.
- **E2B** runs the sandbox that holds your project while you work on it.
- **The storage provider** keeps the saved versions.
- **Vercel** hosts the apps you publish.
- **Langfuse** may receive timing and token counts for each model call, when the operator turns it on. It receives the text of prompts only if the operator also turns that on.

## Cookies

One cookie keeps you signed in. Your browser also remembers your theme and preview size. There are no advertising or tracking cookies.

## Deleting your data

Deleting a project removes its prompts, logs and version list at once. Its saved files are removed from storage within a day. Database backups keep older copies until they expire.

To delete your whole account, or to get a copy of your data, ask the operator.

## Contact

${contactLine()}
`;

export const PrivacyPage = () => <InfoPage title="Privacy" text={TEXT} />;
