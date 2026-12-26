# How BotDeck works

The decisions behind the code, what was tested, and what is still open. For what it is meant to do, see the [requirements](PRD.md). To add to it, see [Modules](modules.md).

Last updated 26 December 2026. The build plans and trial reports that this replaces are in the Git history.

## The whole deck

| Topic             | Decision                                                                                                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agent sign-in     | `/mcp` stays behind Access, with Managed OAuth. Never make it public: anyone could then read and write the deck.                                                                                                                                                                                  |
| Token checks      | `Cf-Access-Jwt-Assertion` is verified with `jose` on every data and MCP request: signature, issuer and audience.                                                                                                                                                                                  |
| MCP server        | `createMcpHandler` from `agents`: stateless, over streamable HTTP, with no Durable Object. `agents` needs one exact version of `@modelcontextprotocol/server`, so upgrade the two together.                                                                                                       |
| Commands          | Each has a name, a Zod schema, a read or write flag and a handler. The web API and the MCP tools are both made from that list.                                                                                                                                                                    |
| Tools             | There are 39. The aim is under 40, so that agents choose well. A test checks it.                                                                                                                                                                                                                  |
| Live updates      | The page asks for new activity every 3 seconds while somebody uses it or things change, then every 10 after a minute and every 30 after ten, because each time is a request. Access does not support WebSockets when it is enabled per Worker.                                                    |
| Design system     | What the deck needs is copied into `src/styles`. The design system is private, so a stranger's build could not install it.                                                                                                                                                                        |
| Local development | A separate entry file supplies a made-up identity. The deployed Worker never imports it, and a check on the build confirms that.                                                                                                                                                                  |
| Name              | The project was called POBdeck until December 2026. The lower-case `pobdeck` stays in the repo, the Cloudflare resources, browser storage, file formats and old migrations, as changing it would cut existing decks off from their data. History shows the new name for what the deck did itself. |

## Changes and history

- Each kind of record has its own table with the same columns, and is listed in `src/worker/commands/types.ts`. Undo and trash then work for it with no further code.
- A write command puts its changes in a draft. The core saves the records, their history and the activity entry together, so a command cannot skip the log.
- Undo and restore follow the same limits as adding: they are refused if the deck would hold too much, lose its last dashboard, or have a note inside itself.
- Permanent deletion is on the page only, a stated exception to the rules that agents can use every feature and every write is reversible. It removes the item and its history, and keeps a log entry with no content. A record type that is part of another sets `belongsTo`, so it goes too.
- The page and the Worker share one set of layout rules, in `src/shared/grid.ts`, so agents read the positions the owner sees.
- A move that pushes other widgets aside changes them too. Undoing it is refused if any of them has changed since.

## Finding your way

- Dashboards and pages are in a side bar, which folds to icons and starts folded where space is short. A phone has a bar along the bottom instead. This replaced a row of up to ten buttons above every page.
- Each page starts with one short header that has only its own actions. The order of the pages is a setting, so agents can change it too.
- History and Settings are pages with addresses, not dialogs, because both grew too long for one.
- On a wide window, the chosen task or tracked item opens beside the list, which stays in use. Changes to a task there save by themselves, as they do in a note. Narrower windows use a dialog with a Save button.
- What was opened last, whether the side bar is folded and which calendars are hidden are kept in the browser, not in the deck. They belong to one screen, and logging them would fill History.
- The gallery draws real widgets from the owner's things, so what is chosen looks like what is added. A new deck gets made-up examples.
- The order of the dashboards and the modules that are off are in the settings, so each change is one entry in History. A dashboard keeps its place while it is in the trash.
- Agents are not offered the tools of a module that is off. The page can still run its commands, because hiding them there is tidiness and not security.

## Dashboards, widgets and themes

- Each widget has a desktop place, 12 columns wide, and an optional phone place, 4 columns wide. Until the phone layout is first arranged, it follows the desktop order at full width.
- Deleting a dashboard leaves its widgets as they are, so restoring it brings them back.
- Fun and Corporate are built in, with their values in `tokens.css`. The deck stores which theme is in use, and the colours of custom themes.
- A custom theme sets eight colours each for light and dark, and round or square corners. Other shades are mixed from these. It is refused if text or buttons would be hard to see.
- Custom HTML is served from `/frames/:id` in two nested sandboxed frames with their own content policy. The outer one stops the HTML from navigating itself to another site. Tested in Chromium only: fetch, images, pop-ups, frames and navigation to another address were all blocked. Not everything is: a script can add `<link rel="prerender">`, which Chromium requested in December 2026 whatever the policy said, and no header was found that stops it. So the HTML gets only what agents can read anyway.
- The page's own policy allows frames from any `https` site, for embeds.
- A dry run is part of the core, so every write has one, including those from modules.
- `/mcp/read` lists only the read tools. Access gives both addresses the same sign-in.
- A chart shows one set of numbers. Several sets on one chart wait until something needs them.
- Widgets fit their content, because agents cannot see the page and guessed heights badly.

## Notes

- A page is a note with a title. Notes from before there were pages are unchanged, and quick notes still need only text.
- Block ids are made from each block's words, because Markdown has nowhere to keep them. With the note's version, that is enough to refuse an edit to a block that has changed.
- **Saving.** A note saves shortly after typing stops, and closing the page keeps what is unsaved in the browser. Saves by one person to one note, close together, become one entry in History. A save that removes most of a note is an entry of its own, so it can be undone alone.
- **Two writers.** Changes are merged block by block. If both changed the same block, the owner sees both and chooses.
- **Markdown throughout.** It is what agents read and what the owner can take away. A callout is `> [!note]`, as in GitHub and Obsidian, and a folding section uses the same style.
- **Tags, not folders.** Notes inside notes already work as folders. A tag is a record, so renaming one is a single change.
- **Daily notes** have ids made from their date, so two agents cannot make two for one day. There can be one template for them.
- **Tasks from tick boxes** are linked to the note, but ticking one does not tick the other.
- **Import and sharing.** The browser reads the files and adds each note with an id of its own choosing, so an import that stops part way can be carried on without duplicates. Something shared from a phone is shown first, and saved only when the owner says so.
- **Display mode** tries sizes and columns until it finds the largest text that shows the whole note. Text never goes below about 12 pixels, so a longer note scrolls instead. It is a page with an address, `#/notes/its-id/display`, so agents can link to it. Full screen and keeping the screen awake are extras that some browsers refuse.
- **Only the deck's own pictures are shown.** One from another site would tell that site when a note is read.

### Why Tiptap

BlockNote and Tiptap were compared on 48 made-up notes and 400 random ones, each opened and saved.

|                        | BlockNote 0.59.0 | Tiptap 3.35.3 | Tiptap, our conversion |
| ---------------------- | ---------------- | ------------- | ---------------------- |
| Test notes unchanged   | 30 of 48         | 39 of 48      | 45 of 48               |
| Random notes unchanged | 80 of 400        | 298 of 400    | 397 of 400             |

With our conversion, the differences were in form only and no words were lost. `tests/editor.test.ts` repeats the test with every kind of block. The editor is a separate download of about 196 KB, compressed, fetched when a note is opened.

## Tasks

- A task is done when it is in the `done` column. That column can be renamed and moved, but not deleted.
- Deleting a column or category leaves its tasks as they are, so restoring it puts them back. Until then they show in the first column, or with no category.
- Completing a repeating task creates the next one in the same change, so one undo reverses both.
- Adding, changing and deleting tasks all take several at once.
- Every task command reads all open tasks, up to 1,000. This keeps ordering simple.

## Habits

- There is one check-in record for each habit and day. Its id is made from both, so two agents cannot create it twice.
- Clearing a day sets its count to 0 instead of moving it to the trash.
- Streaks are worked out when read, from the last year of check-ins. Older ones are read only when a streak runs back that far.
- A check-in that completes 30 days also marks the habit as established, in the same change, so one undo reverses both. Nothing runs on a schedule: whether a check is due is worked out when read.
- An established habit passes over days with nothing recorded, as it does unscheduled ones. The days that count start again when it goes back to being followed.
- A habit cannot have a planned day off, which breaks a streak. Consider this later.

## Tracker

- One tool adds and updates, up to 50 items at a time, so an agent can refresh everything in one change.
- A new item with the title of an open one is refused, with the id and version to update.
- Done items are kept, and can be reopened. There can be up to 200 open items.

## Search

- It uses the same `search` command as agents. Each module says how to open its results, so the palette knows nothing about tasks or notes.
- `record_read` reads any one item. Lists leave out older notes and done tasks, so neither the page nor an agent could open those after finding them.
- Enter pressed before results arrive waits for them, so it opens a match instead of adding a duplicate.

## Calendar

- Each run of the schedule refreshes one feed, the one that has waited longest. That fits the free plan, which allows 10 ms of processing. A typical file took about 7 ms to read here, and one of 2.3 MB with 1,600 current events about 40 ms.
- Reading a feed is not a change to the deck, so it is not in the log. The page notices it through a marker made from when each feed was checked.
- The repeat rules are our own, because that is much less code to run. Tests compare them with ical.js on 600 random rules.
- Windows time zone names are translated. A zone that Outlook made up is matched by its offsets in winter and summer.
- Rules that repeat by the hour, by week number or by day of the year are shown once only.
- Feed addresses are in a table of their own, with nothing in the history. Only the page can add a feed. Agents can do everything else, except delete for good or email the owner's agent.
- Merging the three dashboard tools into `dashboard_edit` made room for the two calendar tools, so there are still 39.

## Live data

- A connection is a record with its name, how often to look and the names of what it reads. Its address, sign-in and paths are in a table of their own, with nothing in the history. Undo brings a deleted connection back, but cannot bring back an earlier address or key.
- Only the page can add or change one. An agent that could change where a key is sent could take the key, so this is a stated exception to the rule that agents can use every feature. Agents use the values through `live_read` and the widgets.
- A saved key stays with the origin it was entered for. Changing the origin needs the sign-in again, and a redirect to another origin is refused. Some services repeat the request in the reply, so a key found in one is replaced before it is saved, also where it is written as part of an address or of JSON.
- The Worker keeps the whole last reply, and the page or agent takes the part it wants. So one request serves every widget, and the value picker shows the real reply.
- Whoever first changes the row for a reading asks the service, and anyone else gets the last reply. This stops several open pages from asking at once.
- Replies are read when something shows them, not on the schedule, because the free plan allows 10 ms of processing for each run. The exception is recorded values: up to 5 readings a run, taken in turn. A deck that records more has points further apart.
- Paths are our own small format, not JSONPath, which has several versions and filters that run expressions. The picker writes them, and prefers an item's id to its place in a list, because order often changes.
- Custom HTML gets only the values named in its settings, passed in as messages through the outer frame, and only from connections shared with agents. The page asks for them with `forHtml`, and the Worker checks each time, so undo and older widgets are covered.
- A new deck fills itself when the page first opens it, not in a migration, because only the page knows the owner's language. It happens only while the activity log is empty, so a deck in use never gets examples. Clearing them is an action of `dashboard_edit`, so there are still 39 tools.
- The weather is part of this module and not one of its own, because it uses the same replies, timing and `live_read`. That needed no more tools or tables. A place stands for a reading, as `weather:at (53.96, -1.08)`.
- A weather widget keeps its place as text with a position, `York, England, United Kingdom (53.96, -1.08)`, so the town is looked up once and there is no doubt which York it is. The deck rounds positions to two decimals, so that Open-Meteo is not told where someone lives.
- Only the parts of a forecast that the deck uses are kept, after they are checked. Conditions are kept in English words, which the page translates.
- Merging the two board tools into `task_board_edit` made room for `live_read`, so there are still 39.

## Comments

- Comments are the main way to ask an agent for something from an item, because one that watches the history already sees them. Email is for agents that cannot. Both are off until the owner turns them on. A deck that had email addresses before there was a switch keeps sending.
- They are one core record type, `comment`, and not a part of each module. A module sets `commentable` on a record type and puts `Comments` after its form.
- Agents are told that a comment from the owner is a request, unlike all other text on the deck. So `from` is worked out from who created it, over the page or over MCP, and the words can never be changed. Marking one as dealt with, undo and restore all keep its author.
- An agent with a question asks in its own chat, not in a comment, because the deck does not tell the owner that a comment has arrived. Comments are for what was asked and what was done.
- An agent can mark the owner's comment as dealt with, but cannot make it wait again, by undo or restore either. Otherwise one could bring back a request that the owner had withdrawn, and other agents would act on it. An agent can turn comments on if it is asked to, as with every setting that is not an address or a key.
- “Waiting” is what the deck can know. It cannot tell if an agent has read something.
- They stay live when their item goes to the trash, and are left out until it comes back.
- Search leaves them out. `record_read` gives them with their item, and `deck_overview` lists those that wait.
- `comment_edit` is always offered and refuses while comments are off, so turning them on does not need agents to reload their tools.
- Merging `activity_get` into `activity_list` made room for `comment_edit`, so there are still 39 tools.

## Email to an agent

- An agent with its own address acts on email from addresses its owner has approved. So whoever can send from the deck can pass as the owner, and `agent_email_send` and `agent_email_update` are for the page only. Agents cannot undo a change to the addresses either. The subject is always the same, and the text says that the item's title is only its name, because another agent or an imported file may have written it.
- The addresses are a record, so changing them is logged and can be undone. They are not secret, and an agent that reads the history can see them.
- The `send_email` binding needs no address or domain, so every deck deploys with it, and the addresses are set on the page. Without a domain, Cloudflare refuses at the time of sending, and the deck says what to do.
- A sent email is in the log without its words. It changed no record, so it cannot be undone.
- Cloudflare's own error messages can contain addresses, so only their codes are logged.

## Setup, updates and export

- The setup guide reads `/setup/status`, which needs no sign-in. It gives the kind of problem and never the settings themselves. A page that is refused for its sign-in now shows the guide too, so a wrong Audience tag explains itself.
- For the connection check, the Worker asks for its own `/mcp` address with no sign-in and the names of four agents. This needs the `global_fetch_strictly_public` flag, which also stops the deck's other requests from skipping Cloudflare's public checks.
- The ZIP is put together in the browser, so a deck with many pictures does not run into the free plan's processing limit.
- A copy made by the deploy button may share no history with this repo, so the updater applies a difference instead of merging. The button copies the newest code, not the last release, so the updater first finds the published commit whose files match the copy best, and starts from that. `wrangler.jsonc` is combined setting by setting, because Cloudflare writes ids into every copy.
- The updater was tried on a copy at an older release with a history of its own, a database id and a note in its database. It ended up the same as the new one, apart from its id, and the note was still there after the migrations. In December 2026 the workflow opened a pull request on GitHub, from 0.6.0 to 0.6.1, in a deck made with the deploy button.
- `export_read`, `connection_check`, `comments_read` and the three email commands are for the page only, so the number of tools is still 39.

## Languages

The deck has a language setting. `LANGUAGES` in `src/shared/language.ts` lists them, and each has a file of words. The page loads the file before it draws, so people who use English download nothing extra. Whatever is missing shows in English. Dates and numbers follow the browser, unless the deck is set to a different language.

French, German and Spanish cover the whole page, including the setup guide. French says “vous”; German and Spanish say “du” and “tú”. French is the list of what there is to translate, and a test keeps the others complete. A language can be marked `unfinished`, so that a browser set to it does not switch by itself. The Worker does not know the language: errors, history and widget descriptions reach the page in English, the history is saved that way, and the page looks up the translation. Agents always get English. Names that a new deck starts with, dates in note templates and the email to an agent also stay in English. No everyday speaker of any of the three has checked the wording yet.

## Installed on a phone

- The manifest and icons are plain files in `public/`. Access protects them like everything else, so the page asks for the manifest with the sign-in cookie.
- There is no service worker. Browsers no longer need one to install an app, and an offline copy would keep the owner's data on the phone.
- When the sign-in has run out, Access answers the app's requests with a 401 or a redirect. Both show a **Sign in** button that reloads the page.

## What was tested

### Agents

| Client                                   | Read and write               | Renews its token | Name in the log              |
| ---------------------------------------- | ---------------------------- | ---------------- | ---------------------------- |
| Claude, custom connector                 | Passed                       | Passed           | `claude-code` and version    |
| Microsoft 365 Copilot Chat, work account | Passed                       | Passed           | `Sydney 1.0.0`               |
| Muse, custom connector                   | Passed                       | Passed           | `Muse-POBdeck-Connector/1.0` |
| OpenAI dot, plugin added on the web      | Connects. No change seen yet | Not checked      | Not recorded                 |

- Copilot once saved a note twice, 2.3 seconds apart. It has not been seen again. If it is, stop an agent creating the same thing twice in quick succession.
- An agent whose callback address is not on Access's list fails to register, as Muse first did. The README has the addresses.
- A dot worked once the deck was added on the ChatGPT website. The desktop app's own list of MCP servers is separate, and ChatGPT on the web does not read it. [OpenAI](https://developers.openai.com/plugins/build/auth) uses a callback address for each connection unless the sign-in server says it supports issuer identification (RFC 9207). In December 2026 Access did not say so, which is why the README gives `https://chatgpt.com/connector/oauth/*`. Access allows a path to end in `/*`. The fixed address is there too, in case Access adds support.
- Clients on older versions of MCP send their name only when they connect, so the log has their User-Agent instead.
- Per-Worker Access and Managed OAuth work together on a `workers.dev` address, including previews. No domain is needed.
- Access tokens last 15 minutes, and are renewed with a refresh token.

Run `npm run try:mcp:live -- https://your-deck.example.com` to test a deck.

### The deploy button

In December 2026 the button deployed the deck on a new Cloudflare account, and the setup guide appeared after signing in through Access. It was not timed. The copy had no `.github` folder, so the owner has to add the Update workflow by hand. GitHub lets an app add workflows only with a permission of its own, which is probably why.

The button always makes a copy, so a fork is connected to Cloudflare directly, or deployed from a computer. Migrations run before `wrangler deploy`, which would otherwise make the database, so `npm run deploy` first makes it if it is missing (`scripts/ensure-database.mjs`). Wrangler makes the bucket itself. The token that Cloudflare makes for builds [cannot edit D1](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#api-token), so the script says how to allow it. A first deployment from a fork has not been tried.

### More decks in one account

- **One Worker, database and bucket for each person,** instead of many owners in one database. A forgotten filter cannot show one person's things to another, and the app needs no change. Decks cannot share things.
- **The list is a build variable,** `DECKS`, because the repo is public and the names may be people's.
- **It is a step of its own, after the main deck is deployed.** Without the list it does nothing, so other copies deploy just as they did.
- **A Cloudflare build overrides the name of the Worker.** Wrangler takes it from `WRANGLER_CI_OVERRIDE_NAME`, whatever its settings say, which would put another deck's database on the main deck. `scripts/deploy-decks.mjs` replaces it, and a test fails if Wrangler stops working that way.
- Only known settings are copied, so a custom domain or added binding stays with the main deck. A Worker that has the name already must be connected to that deck's own database and bucket, or it is left alone.
- In December 2026 a second deck was deployed twice from a computer, with that variable set as a build would set it. The live deck did not change, and the second kept its secret. It has not been tried in a Cloudflare build.

### Speed, accessibility and security

- **2,000 notes of 10,000 characters:** on a local copy, a search took about a quarter of a second, and opening a note under a tenth. Typing took 10 to 44 ms a key with 2,000 notes in the sidebar. D1 has a full-text index, but it makes a database harder to export, so it is not used.
- **Load time:** on a live deck, 0.55 to 0.7 seconds for the page and its first dashboard, and 2.05 the first time after a deployment. Measured before the Notes changes.
- **Accessibility:** axe found no WCAG 2.2 AA problems it can detect, in light and dark, on a computer and a phone width. This was repeated on every page after the redesign of December 2026. Nobody has tried it with a screen reader.
- **Security:** a review of the fifth release found no serious problems. The README says what an agent's sign-in can reach. A second review, of the whole deck in December 2026, found no way past the sign-in, no way to run code or reach private addresses, and no secret in a log or an answer.
- **Weather:** in December 2026 it found towns and read forecasts from Open-Meteo.
- **Live data:** in December 2026 it read Open-Meteo, GitHub and the US earthquake service, and signed in to a public test service with a token, a password, a key in the address and a key in a header. Home Assistant was only tried with made-up replies in the tests.
- **Free plan:** tests count the database queries of the largest changes, such as deleting 50 tasks for good, and fail above 50.

All browser tests were in Chromium.

## Still open

- Set up a deck with an agent, using the prompt in the README. It has been read through by one agent, but not used.
- Have a dot make a change. Record its name in the log, which callback address it used, and that it stays connected after its token is renewed.
- Have an agent's hook find a comment and answer it.
- Send an email from a live deck to an agent, and see it acted on.
- Connect a real Home Assistant, and see how long a chart of recorded values takes on the free plan.
- Try Safari, Firefox, a screen reader, and typing on a real phone keyboard.
- Check one work and one home calendar against their sources for a month, including repeats and a clock change.
- Update a live deck to a release that changes the database.
- Have French, German and Spanish speakers check the translations.
- Import a deck's own export, which would make it a backup that can be restored.
- A compact layout, module settings, and switching a module off.
