# Projects and reviews (`/beheer`)

The owner of the company adds, changes and removes projects himself, usually on his phone at a building site. He does that at `/beheer`. Everything on that screen is in Dutch.

Why not only Keystatic: Keystatic has a Dutch setting, but "Add", "Choose file", "Save", "Create" and more are fixed in English, and it takes photos one by one. `/beheer` writes the same JSON files, so developers can keep using Keystatic next to it.

## Uitleg voor de eigenaar

1. Open `/beheer` op uw telefoon en log in. U blijft 30 dagen ingelogd. Zet de pagina op uw beginscherm, dan is het één tik.
2. Kies **Nieuw project** en daarna **Foto's kiezen of maken**. U kunt er meerdere tegelijk kiezen.
3. Zet bij een foto **Voor** of **Na** als dat klopt. Staan ze er allebei bij, dan komen ze op de homepage naast elkaar.
4. Vul een titel in en kies het soort werk. Plaats en omschrijving mogen leeg blijven.
5. Kies **Op de site zetten**. De site wordt daarna bijgewerkt, dat duurt meestal een paar minuten. Het scherm meldt wanneer het project op de site staat. U hoeft daar niet op te wachten.

Wijzigen of verwijderen: tik het project aan in de lijst. Nieuwe Google reviews neemt u over onder **Reviews**.

## Settings

| Env var | Meaning |
|---|---|
| `BEHEER_WACHTWOORD` | Password, 10+ characters. Changing it logs out every device. |
| `BEHEER_GITHUB_REPO` | `owner/name` of the client repo. |
| `BEHEER_GITHUB_BRANCH` | Branch this deployment is built from, e.g. `master`. |
| `BEHEER_GITHUB_TOKEN` | Token that may write to that repo, see "Saving to GitHub". |

Fill in all three GitHub settings or none. With one missing or malformed, `/beheer` is off and the server log says why.

| Environment | `/beheer` |
|---|---|
| Dev server | Open, unless a password is set |
| Staging (`SITE_ENV=staging`) | Behind the password. Without a password: 404 |
| Production | Behind the password, and only with the GitHub settings. Otherwise 404 |

On staging with local storage, `/keystatic` uses the same login. Without it, anyone who finds the staging address could edit the site.

Try it locally: `npm run preview:staging`. That builds the site in staging mode and serves it on `http://localhost:4330`. The test password is in `scripts/preview-staging.mjs`.

## Where things are stored

| What | Where |
|---|---|
| Projects | `src/content/projecten/<slug>.json` |
| Project photos | `src/content/fotos/projecten/<slug>/` |
| Page photos | `src/content/fotos/paginas/<page>/` |
| Reviews | `src/content/settings/reviews.json` |

- The browser scales a photo down to 2000px before uploading. The server makes a new JPG of it, which also removes the GPS location that phones store in photos.
- Uploads wait in the system's temp folder until the project is saved. Unused ones are removed after a day.
- The web address of a project stays the same when its title changes, so shared links keep working.
- Visitors get WebP in four widths from `/fotos/<width>/…` (`src/lib/fotos.ts`), and a JPG of 1200px for link previews.
- A project without photos is not shown on the site.

## Saving to GitHub

Production is static and reads the content at build time, so a change has to end up in Git and start a build. With the GitHub settings filled in, `/beheer` works like this:

1. Opening a `/beheer` page first fetches whatever changed on GitHub, for instance an edit in Keystatic. GitHub is the source, `src/content` on the server is a working copy.
2. **Save** puts the project and its photos in one commit, for example `Beheer: project toegevoegd: Dakkapel aan de voorkant`. If someone else committed in the meantime, the change goes on top of theirs.
3. The host sees the commit and rebuilds the site.
4. Until that build is running, the screen says the site is being updated. The build carries a fingerprint of the projects and reviews (`__BEHEER_STAND__`), and `/beheer` compares it with what is on GitHub.

If GitHub can't be reached, saving fails with a message, nothing is half saved and the form keeps its contents. The server log has the reason: 401 is an expired token, 403 or 404 a token without access to the repo, 422 a protected branch.

A deleted project is still in the Git history, so a developer can bring it back with a revert. The same goes for photos: once saved they stay in the history, also after the owner removes them.

### Setting it up

1. Create a repo for the client. This starter's own repo is shared, so client content doesn't belong there.
2. On GitHub, create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens) with access to **only that repo** and the permission **Contents: Read and write**. Commits carry the name of the account that made the token.
3. Put the password, repo, branch and token in the environment settings of the host. Never put them in the repo.
4. Let the host build and deploy on every push to that branch. It has to run `npm run build` and then the Node server from the project folder, with `src/content` next to `dist`.
5. If the branch is protected, allow that account to bypass the pull request rule. Otherwise every save fails.
6. Add a test project at `/beheer`, wait for the message that it is on the site, and remove it again.

A token has an end date. Note it in the calendar: after that day the owner can't save.

Let the owner work on one deployment only. If he works on the live site, the projects are committed to `master`, so merge `master` into `staging` before you publish `staging`.

The dev server never uses GitHub, also not with the settings in `.env`. It only writes to your own files.

## Staging

Staging renders content per request, so a change shows at once. With the GitHub settings it is also committed. Without them `/beheer` only writes to `src/content` on that server. On a host that starts with a clean disk on every deploy, those projects disappear at the next deploy.

On Cloudflare Workers there is no disk. There the changes are kept in Cloudflare KV and survive a deploy: see [`CLOUDFLARE.md`](CLOUDFLARE.md).
