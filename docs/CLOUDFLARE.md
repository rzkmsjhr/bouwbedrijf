# Preview on Cloudflare Workers

Puts the site online as a preview, with `/beheer` working behind a password. It is built with `SITE_ENV=staging`, so search engines are told to stay away and a change in `/beheer` shows at once.

The dev server, `/keystatic` and `npm run build` keep running on Node. Only the `cloudflare:*` commands build for Workers.

| Command | What it does |
|---|---|
| `npm run cloudflare:preview` | Builds, then runs the site in the Workers runtime on `http://localhost:4340`. Nothing goes online. |
| `npm run cloudflare:deploy` | Builds, shows the Cloudflare account, asks for a yes, then puts the site online. |
| `npm run cloudflare:build` | Only builds, into `dist-cloudflare/`. |

## Putting it online from your computer

1. Check the account: `npx wrangler whoami`. For another one: `npx wrangler logout`, then `npx wrangler login`.
2. Run `npm run cloudflare:deploy`. Wrangler creates the KV storage and prints the address, which looks like `https://bouwbedrijf.<account>.workers.dev`.
3. Put that address in `.env` as `SITE_URL`, without a slash at the end, and deploy once more. Until then the canonical link and the picture in WhatsApp previews point to `localhost`.

The name of the Worker, and with it the address, is `name` in `wrangler.jsonc`.

## Putting it online from the Git repo

In the Cloudflare dashboard the Worker can be connected to the repo, so every push deploys. The defaults don't fit this project. Set these under **Settings** of the Worker:

| Where | Setting | Value |
|---|---|---|
| Build | Build command | `npm run cloudflare:build` |
| Build | Deploy command | `npx wrangler deploy` |
| Build, build variables | `SITE_URL` | The address of the preview, without a slash at the end |
| Variables and Secrets | `BEHEER_WACHTWOORD`, type **Secret** | A password of 10 characters or more |

- With `npm run build` as the build command, the deploy stops with "Missing entry-point to Worker script". That command makes the Node version.
- Without the password, or with a shorter one, `/beheer` gives a 404. Choose the type Secret: a deploy removes plain text variables that are not in `wrangler.jsonc`.
- The name of the Worker in the dashboard has to be the same as `name` in `wrangler.jsonc`.

## Password

This is about deploying from your computer. For deploys from the repo, the password is set in the dashboard, see above.


The password for `/beheer` is in `.dev.vars`. Git ignores that file. The first `cloudflare:preview` or `cloudflare:deploy` creates it with a random password. To change it, edit the file (10 characters or more) and deploy again. That logs out every device.

Every line in `.dev.vars` is sent to Cloudflare as a secret, so put only settings for this site in it.

## How it differs from Node

A Worker has no disk and can't run `sharp`. `src/lib/schijf/` holds one version of the storage for each environment, and the build picks one (`src/integrations/cloudflare.ts`).

| | Node | Cloudflare |
|---|---|---|
| Projects and reviews | `src/content` on disk | `src/content` as it was at the build, plus changes from `/beheer` in KV |
| Photos in the repo | Resized by `sharp` | Resized during the build, served as static files |
| Photos uploaded in `/beheer` | Resized by `sharp` | Kept in KV, resized by Cloudflare Images, result kept for 30 days |
| GPS and other metadata in uploads | Gone, because the photo is encoded again | Cut out of the file (`src/lib/schijf/jpeg.ts`) |
| `/keystatic` | Works | 404 with local storage. GitHub storage has not been tried here. |

KV is not a content database. It is only the "disk" of this preview, and Git stays the source.

## Good to know

- **Changes made in the preview are not in Git.** They survive a new deploy, and win from the repo for the same project. They stay behind when you move to another host. To have every change committed instead, add the `BEHEER_GITHUB_*` settings to `.dev.vars` (see [`BEHEER.md`](BEHEER.md#saving-to-github)). That combination has not been tried on Cloudflare yet.
- **Saving shows at once where you are.** In another part of the world it can take a minute, because KV copies changes with a delay. Two people saving within that minute can overwrite each other.
- **The free plan allows 10 ms of CPU time per request.** Pages are built per request, so a page or a large upload can go over that. Visitors then see Cloudflare's error 1102. The fix is the Workers Paid plan.
- **Cloudflare Images has a monthly free limit** for resizing. Past it, new photos are shown in the size they were uploaded, at most 2000px.
- Failed logins are counted per running copy of the Worker, so the limit is looser than on one server. Use a long password.

## Taking it offline

`npx wrangler delete` removes the Worker. The KV storage, with the projects saved in the preview, is separate: remove it in the Cloudflare dashboard under Storage & Databases.
