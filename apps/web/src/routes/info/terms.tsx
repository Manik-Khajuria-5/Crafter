import { contactLine } from "./contact";
import { InfoPage } from "./info-page";

const TEXT = `
By using Crafter you agree to the points below.

## Your apps are yours

You keep the rights to your prompts, and the operator claims none in the code made for you. Similar requests can produce similar code for other people.

## What is not allowed

- Building anything illegal, or anything meant to harm or deceive people, such as phishing pages or malware.
- Using the sandboxes for mining, attacks, scraping at scale, or work unrelated to your project.
- Getting around limits, or trying to reach other people's projects.
- Publishing content you have no right to use.

## Generated code

AI models write the code, and it can be wrong or insecure. Test it before you depend on it. You are responsible for what you publish.

## The service

Crafter comes as it is, with no promise that it will always be available or keep your work. Save a copy of anything important. Accounts and published apps that break these terms can be closed.

## Changes

These terms can change. The current version is always on this page.

## Contact

${contactLine()}
`;

export const TermsPage = () => <InfoPage title="Terms" text={TEXT} />;
