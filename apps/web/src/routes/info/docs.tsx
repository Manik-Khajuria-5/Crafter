import { InfoPage } from "./info-page";

const TEXT = `
Crafter turns a description into a working React app. You talk to it, and it plans, writes and checks the code.

## Your first app

1. Write what you want on the home page, or pick one of the ideas.
2. Answer the questions if Crafter asks any. You can skip them.
3. For bigger apps, pick one of three mockups.
4. Watch the build. The Plan tab shows who works on what, and Preview shows the app.

## Writing a good prompt

- Say who uses the app and what they do first.
- Name the things it keeps track of, such as habits, orders or guests.
- Mention the look you want, if you have one in mind.
- Leave out the technology. Crafter always builds with React, TypeScript and Tailwind.

## Changing an app

Open the project and write the change in the chat. Small, separate requests work better than one long list. You can stop a run at any time, and what is already written stays.

## Versions

Each round of work is saved as a version. Open History to see them and to go back. Going back keeps the newer versions, so you can return to them.

## Publishing

Press Publish, choose a name, and your app gets a public address. Publish again to update it. Anyone with the address can open the app.

## Steps and your own key

One step is one answer from a model, and a build uses many. Your account has a fixed number of them. Add your own Anthropic API key in Settings to keep going after they run out. Usage on that key is billed to you by Anthropic.

## What it cannot do yet

- Apps run in the browser only. There is no server or shared database, so data stays on each visitor's device.
- An idle workspace closes after a while. Opening the preview again starts it from the latest version.
- Generated code can contain mistakes. Read it before you rely on it.
`;

export const DocsPage = () => <InfoPage title="Docs" text={TEXT} />;
