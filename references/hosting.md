# Publishing on Cloudflare Pages

The site runs locally without a domain or cloud account. If the couple wants a live link, a [Pages Direct Upload project](https://developers.cloudflare.com/pages/get-started/direct-upload/) provides a `pages.dev` address. Cloudflare may assign a suffix, so use the actual address it reports. A custom domain can come later.

## Before going live

Get permission to publish the names, contact lines, event details and media. The invitation is public to anyone with its address. Search indexing is discouraged, not prevented. Confirm which account and new project to use. Never point this site at someone else's database, domain or secrets.

Run commands from the generated site with the pinned Wrangler installed via `npm ci`. Stop the local server before switching builds. Use unique names instead of the examples below. Run only the steps the couple has authorized.

1. Check the account using `npx wrangler whoami`. If necessary use `npx wrangler login`. Create a fresh [Pages project](https://developers.cloudflare.com/workers/wrangler/commands/pages/) and, for online RSVPs, a fresh [D1 database](https://developers.cloudflare.com/workers/wrangler/commands/d1/). If the names are taken, choose new ones. Do not adopt existing resources.

   ```sh
   npx wrangler pages project create our-invitation-unique --production-branch main
   npx wrangler d1 create our-replies-unique --update-config=false
   ```

2. Put the returned IDs in a new local `hosting.json` next to `wedding.json`. Use only `project` if `rsvp` is false and skip the D1 and secret commands.

   ```json
   {
     "project": "our-invitation-unique",
     "database": "our-replies-unique",
     "databaseId": "replace-with-the-new-d1-uuid"
   }
   ```

3. Set `siteUrl` in `wedding.json` to the exact HTTPS origin of the new site, with no path or trailing slash. Review every field, including Hindi, and set `draft` to false. Check `public/` for private files and unused assets. Run `npm test` then `npm run build:production`. This generates [wrangler.json](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) with the project's name, output directory and DB binding. It does not publish. Verify the project and database ID before continuing.

4. For online replies, apply `schema.sql` only to the new database. Use a password manager to generate **two different random 32-byte values**, one per [secret](https://developers.cloudflare.com/pages/functions/bindings/). Enter each privately at the CLI prompt or through the Pages dashboard. Never put either in a command line, source file or chat, and never reuse local `.dev.vars` values. Save ADMIN_KEY securely for the family.

   ```sh
   npx wrangler d1 execute our-replies-unique --remote --file=schema.sql
   npx wrangler pages secret put ADMIN_KEY --project-name our-invitation-unique
   npx wrangler pages secret put HASH_SALT --project-name our-invitation-unique
   ```

5. After verifying the couple approved the live upload, publish from the directory containing `functions/` and `wrangler.json`. Use Wrangler so that Pages Functions are included.

   ```sh
   npx wrangler pages deploy public --project-name our-invitation-unique --branch main
   ```

6. Visit the exact `siteUrl`, check `/?to=Example%20Family`, Hindi, maps, calendar files, `/invite/` and the admin login. With RSVP on, `/api/wishes` should return JSON and anonymous `/api/admin/rsvps` should return 401. A 503 generally means the host, DB binding or secrets are missing or mismatched. Avoid submitting any production test replies without approval. Check the dashboard before sending links.

## Operating the site

- `/invite/` creates personal links in the browser. A name in the URL is visible to anyone with the link. Review every WhatsApp draft before sending. Never upload the guest list to `public/`.
- `/admin/` shows replies from both families after login with the shared admin key. Protect exports and rotate the key if exposed. The API stores names, side, guest counts, selected events, optional phone and message, invitation greeting, timestamp and a salted IP digest for rate limiting. The public wall only displays names and opted-in messages. Replies generate no email or WhatsApp notification. Agree on a deletion date with the couple.
- For edits keep the same database and ids. Repeat the production build before redeploying. `npm run dev` and `npm run build` deliberately regenerate **local** settings. Never upload that build. Secret changes may also require a fresh deployment.
- To use a [custom domain](https://developers.cloudflare.com/pages/configuration/custom-domains/), get approval for the purchase or DNS change. Attach it in Pages first, follow the provider's DNS instructions and verify HTTPS. Preserve email and other existing DNS records. Change `siteUrl`, rebuild and redeploy. The invitation sends visits on alternate hosts to the configured origin. The API and dashboard only work on the configured host. Recheck personalized links before distributing them.
