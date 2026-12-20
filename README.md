# Wedding Website

An animated Indian wedding invitation for Claude Code and Codex. Start with two names. Add your ceremonies, venues and family details whenever you have them.

<p align="center">
  <img src="preview/palace.jpg" width="24%" alt="Marigold garlands above the palace doors">
  <img src="preview/lotus.jpg" width="24%" alt="The doors reveal a lotus lake at sunset">
  <img src="preview/invitation.jpg" width="24%" alt="The English wedding card">
  <img src="preview/hindi.jpg" width="24%" alt="The Hindi wedding card">
</p>

## Paste this into Claude Code or Codex

Replace the names, or attach a wedding card and ask the agent to extract the details.

> Clone https://github.com/raulkr/wedding-website and follow its SKILL.md. Build our wedding website for [Name 1] and [Name 2] in a separate folder. Keep the palace doors, lake animation and floral cards. Ask us for missing details together, leave unknowns out, and show us a local preview on phone and desktop. Wait for our approval before publishing or sending anything.

No skill installation, custom domain, cloud account or AI media key is needed for the preview. The agent needs a workspace where it can run Node.js and npm. If it cannot fetch GitHub, [download the ZIP](https://github.com/raulkr/wedding-website/archive/refs/heads/main.zip), extract it and open that folder in your coding agent.

## What you can change

- Edit one [wedding.json](references/details.md) file for names, Hindi spellings, parent lines, family contacts, hashtag, dates, optional prayers and music. The opening monogram, countdown, titles and calendars update together.
- Add one or many celebrations, each with its own illustration, address, directions, optional venue artwork and Google, Apple or Outlook calendar link.
- Make personal links and editable WhatsApp drafts at `/invite/`. Guests can switch between English and Hindi. Music starts after a tap on the published invitation.
- Collect replies by family and event. Guests choose whether to share their name and blessing publicly. At `/admin/` the family can view totals, moderate the wall, remove duplicate replies and export CSV.

![Event cards on a desktop](preview/events.jpg)

## Try the fictional demo

With Node.js 22.13+ and npm installed, run the following in a terminal. Node 24 is a good choice.

```sh
git clone https://github.com/raulkr/wedding-website.git
cd wedding-website
node scripts/create.mjs ../sample-invite --demo
cd ../sample-invite
npm ci
npm test
npm run dev
```

Open [the invitation](http://127.0.0.1:8788/), [a personal greeting](http://127.0.0.1:8788/?to=Example%20Family&lang=hi), [guest links](http://127.0.0.1:8788/invite/) or [the family dashboard](http://127.0.0.1:8788/admin/). The demo creates a local database. Its admin key is in the generated project’s `.dev.vars`. Use fictional guest details here.

For your own clean draft, run `node scripts/create.mjs ../our-wedding --names "First" "Second"` from the repository root and repeat the npm steps inside `../our-wedding`. This starts without sample events, contacts or dates. For a complete invitation, see [the example](references/example.json) and [field guide](references/details.md).

## Go live when ready

Use the [hosting guide](references/hosting.md) to set up your own Cloudflare Pages project, D1 database and private admin key. You can share the Pages address first and add a domain later. The preview runs on your computer. Publishing and messaging are separate steps.

Keep your generated project private. Everything in `public/` and all invitation details are visible to site visitors once published. Guest names in links may appear in logs and previews. Never commit guest lists, admin keys or exports to this repository.

The template includes the palace artwork, scenic video loops and the generated instrumental “Saath”. The site uses Google Fonts and installs GSAP through npm. Use your own permitted media for custom photos or music.

[Agent instructions](SKILL.md) · [Customization](references/details.md) · [Deployment](references/hosting.md)
