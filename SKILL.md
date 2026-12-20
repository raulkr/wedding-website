---
name: wedding-website
description: Create or personalize a mobile wedding invitation website with opening palace doors, English and Hindi text, maps, calendars, guest links, RSVPs, a blessings wall and a family dashboard. Use for building or adapting this wedding site and preparing it for Cloudflare Pages.
---

# Wedding website

Use the bundled working site. Resolve script and reference paths relative to this file. Work in a separate project folder so template updates and the couple's private files stay apart.

## Start with the couple

Use details already given, including any invitation card they provide. Ask for the two display names in order if missing. If the schedule is known, collect the main ceremony, city, event dates, start and end times with local time zone, venue names, street addresses and map pins together. Offer Hindi spellings, parent lines, family contacts, hashtag, music, Ganesha invocation and online replies as optional choices. Avoid inferring family roles or making up venues, names or times.

Start a preview even if the couple only knows their names. State which details are pending. Use fictional data only for an explicitly requested demo. No domain, cloud account or AI generation keys are needed for local setup.

## Create or update

Use Node.js 22.13 or newer with npm. From the skill root run one command, substituting the requested output path and actual names. Quote arguments safely. For names containing shell punctuation or an existing brief, prefer a JSON file and an argument array.

```sh
node scripts/create.mjs ../our-wedding --names "First" "Second"
node scripts/create.mjs ../our-wedding --config /path/to/details.json
node scripts/create.mjs ../sample-invite --demo
```

For an existing generated project, edit its `wedding.json` directly. Never overwrite an existing project with this scaffold. [Details and options](references/details.md) describes the fields. Use [example.json](references/example.json) as a format guide only. Clear any stale translations or example text when facts change. Verify the main event time against the local UTC offset on that date. Keep event IDs and the order of the two people stable once replies have been collected.

In the generated directory run `npm ci`, `npm test` and `npm run dev`. The last command rebuilds the site, initializes an isolated local database and serves it at `http://127.0.0.1:8788/`. Choose another port with the PORT environment variable if needed. Restart after changing wedding.json. Keep private files outside `public/`. To change the layout use `templates/`, `tools/render.mjs` and `public/designs/`. Rebuild after edits.

## Check and hand over

- Open the local invitation on a narrow phone and a desktop. Tap the doors, check names, dates, event cards, directions, calendar times, countdown and the Hindi toggle. Use `?quiet` to avoid sound and `?to=Example%20Family&lang=hi` for a personalized check. The preview starts silent.
- With events and RSVPs enabled, use fictional guests locally to check both family choices, individual events, an opt-in blessing and a private reply. Verify totals at `/admin/` using the local ADMIN_KEY from `.dev.vars` without printing it. Check `/invite/` with a fictional name. Never send a test message to a guest.
- Give the couple the local URL, project path, missing details and any unverified features. Explain what is public and where replies appear. A preview is not a link for guests.
- Only when hosting is requested, follow [Cloudflare setup](references/hosting.md). Use the couple's own account, project, database and fresh secrets. Confirm authorization for publishing, account changes, domain purchases and messaging separately as applicable. A Cloudflare Pages address can be used before buying a domain.
