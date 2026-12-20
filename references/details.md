# Invitation details

Only put information meant to appear publicly into `wedding.json`. The build exposes its invitation fields to browsers. Keep guest lists, credentials, private notes and private phone numbers elsewhere. A name in `?to=` can appear in browser history, hosting logs and link previews. It is a greeting, not authentication.

Start from `--names` for a clean draft. [The example](example.json) shows a complete fictional schedule.

| Field | Meaning |
| --- | --- |
| `names` | Two display names, in order. Used in the monogram, both family choices, page titles and calendars. |
| `parents`, `contacts` | Optional pairs of public text lines in the same order. Use an empty string to omit either. Selecting a family reveals its contact line. |
| `city` | Optional city for the wedding and default location for calendar entries. |
| `namesHi`, `parentsHi`, `contactsHi`, `cityHi` | Optional Hindi equivalents. Missing values use the corresponding English text. |
| `hashtag` | Optional complete hashtag with its #. Omit for an automatic tag or use an empty string to hide it. |
| `music`, `invocation`, `rsvp` | Booleans, all on by default. Invocation controls the Ganesha panel and opening prayer. RSVP controls the form, blessings and dashboard API. |
| `mainEvent` | ID of the event used for the cover, countdown and guest messages. |
| `events` | One object per celebration in display order. Leave empty for a names-only preview. This hides the schedule, countdown and RSVP. |
| `draft`, `siteUrl` | Leave `true` and `""` until ready for [hosting](hosting.md). Local builds always clear the URL. |

Each event needs a stable lowercase `id` like `mehndi`, a `title`, and ISO `start` and `end` strings with an explicit offset, such as `2028-02-19T19:00+05:30`. For midnight use the next date. Times on cards use the supplied local clock, and calendar files convert the instants to UTC. Confirm the date-specific offset, especially across a daylight saving change. Leave an incomplete event out of the schedule until its times are known.

- Add `venue` (required to publish), `address` and an optional short `note`. Their Hindi fields and `titleHi` work like the top-level translations.
- Add an approved HTTPS `mapUrl` for a precise pin. Otherwise directions search for the venue with its address or city. Check the result before sharing.
- Set `art` to `wedding`, `rings`, `diya`, `mandap`, `ghodi` or `kalash`. For a venue photo or watercolor, create `public/venues/`, add a publishable WebP, JPEG or PNG and set `image` to its filename only, e.g. `garden.webp`. Remove unused and private files from the public directory.
- To change the instrumental, replace `public/audio/soft-fusion.mp3` with a track the couple may use. Update the version in `templates/invitation.html` if the previous track has been cached.

`npm run build` writes local HTML, translations, calendar downloads, preview metadata, the public configuration and function settings. `npm run dev` runs that build automatically. The local database lives under `.wrangler/`. Rebuilding keeps the replies. A new submission adds a new row. Use the family dashboard to delete a duplicate.
