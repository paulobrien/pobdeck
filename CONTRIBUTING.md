# Contributing

Thank you for helping. Bug reports, ideas, documentation and code are all welcome.

## Report a problem or suggest something

[Search the issues](https://github.com/paulobrien/pobdeck/issues) first, then open one. For a problem, include:

- what you did, what you expected and what happened, with the exact words of any error
- the version, which is at the bottom of **Settings** on the deck
- your browser and device, or the agent you used

Issues are public. Leave out your deck's address, account ids, keys and anything personal, and check screenshots too.

## Security problems

Do not describe a security problem in a public issue. If the repo's **Security** tab offers **Report a vulnerability**, use that. If not, open an issue that says only that you have found one, and you will be given a private way to send the details.

## Before you write code

For anything bigger than a small fix, open an issue first, so that you do not spend time on something that does not fit. These things are unlikely to change:

- Each deck has one owner and runs in their own Cloudflare account.
- It should work on Cloudflare's free plans, though some extras may not.
- New dependencies need a good reason.

Read [how it works](docs/design.md) for the decisions so far, and the [module guide](docs/modules.md) to add widgets, tools or pages.

## Set up

Follow [Work on the code](README.md#work-on-the-code) in the README. Everything runs on your computer, with no Cloudflare account.

## Rules for changes

- **Agents can do it too.** The page and the MCP tools call the same commands. A feature is not finished until an agent can use it, unless that would be dangerous.
- **Every write can be undone.** Save through the draft that a command is given. It keeps the history and the trash for you.
- **Never weaken the sign-in.** A deck without valid Access settings serves only the setup guide, and the local sign-in must never reach a build.
- **Agents' HTML stays in its sandbox,** with no access to the deck or the network.
- **Migrations only move forward.** Add a new one. Never edit one that has been released.
- **Use the design tokens** for colours, type and corners, and try your change in light and dark, on a phone width and with a keyboard.
- **Nothing private in the repo.** That means no account or resource ids, secrets, real addresses or personal data, including in tests and screenshots.

## Translations

The page is written in English. Each other language has a file in `src/app/languages`, which gives its words for each piece of English. To correct one, change the text on the right. Keep names in curly brackets, such as `{count}`, as they are.

To add a language:

1. Add a line for it to `LANGUAGES` in `src/shared/language.ts`, with `unfinished: true` until all of it is done.
2. Copy `fr.ts` to a file named with the language's code, such as `it.ts`. End it with `satisfies Translation`, which comes from `src/app/language.tsx`, so that it can leave things out. Those show in English. Remove `unfinished` once all of it is there.
3. Translate the text on the right. Where there is a list of forms, such as `one` and `other`, use the ones [your language has](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html).

A word after a bar, as in `None|priority`, says what the English is about. Leave it out of the translation. Languages written from right to left need changes to the layout first, so open an issue.

Corrections from people who speak the language every day are especially welcome.

New text for the page needs every language that is not marked `unfinished`, or `npm test` fails. If you do not speak one, put your best attempt and say so in the pull request.

## Send a pull request

1. Fork the repo and make a branch.
2. Keep to one change. Add tests for commands and MCP tools, and update the README or `docs` if what they say has changed.
3. Format the files you changed with `npx prettier --write <files>`, then run `npm run check`. It must pass.
4. Open a pull request that says what changed, why, and how you tested it. Add a picture if it changes how something looks.

You may use AI tools. Read and test what they write, as you are responsible for what you send.

By contributing, you agree that your work is released under the [MIT licence](LICENSE).
