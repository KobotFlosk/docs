# kor_docs

KOR Synthetic RLV Controller documentation, built with [Astro Starlight](https://starlight.astro.build/) and ready for static hosting on Netlify.

## Local development

Use Node.js 22.12 or newer (the project and Netlify configuration select Node 22).

```sh
npm ci
npm run dev
```

Open the local URL printed by Astro, normally `http://localhost:4321`.

```sh
SITE_URL=http://127.0.0.1:4323 npm run validate
npm run preview -- --host 127.0.0.1 --port 4323
```

The preview serves the built files at `http://127.0.0.1:4323/` if that port is free. If the preview is already running, rebuild to refresh the pages and search index. The loopback `SITE_URL` enables local sitemap checks. Keep that value scoped to the local build.

`npm run validate` checks the generated guides (`check:handbook`), runs Astro diagnostics (`check`), builds the site and Pagefind index (`build`) and runs two local tests against `dist/`.

- `npm run check:docs` checks the sidebar, reading order, links, bookmarks, images, BYOC step 5, commands, widget fields, copy payloads, JSON and multipart examples, the LSL download and the sitemap when present.
- `npm run check:search` queries the generated Pagefind index with the same command prefixes used by the search UI. Test search in the built preview. Development mode does not build that index.

For a release review, also try keyboard navigation, narrow screens, light and dark themes, the copy controls and the supported in-world scripts. A successful documentation build cannot verify a distributed controller or the live service.

## Refresh the player guides

The December 21, 2026 snapshot in [ext_docs](ext_docs/README.md) contains the 57 Markdown files from `/Volumes/Shared_Drive/docs`. The [coverage record](ext_docs/DOCS_STATE.md) identifies the KOR development revision, framework and dashboard used for the review. It does not establish what is running in production.

1. Review the shared folder against `ext_docs/` and copy updated Markdown files without changing their contents or relative paths. Review removals separately. The site builds from the local checkout without a mounted share.
2. Read the [guide index](ext_docs/players/README.md) and check any new or renamed guides against [the route map](scripts/handbook.mjs) and [the sidebar](src/sidebar.json). The sync accepts only `players/*.md` with `audience: end-user`.
3. Run `npm run sync:handbook` to regenerate the 21 mapped MDX pages. The script uses each guide's title and summary and keeps existing site URLs and section fragments. The home page uses the [Welcome to KOR template](scripts/welcome.mdx) above the shared index. Edit the template to change the title, note, quick links or introduction. The [layout rules](scripts/guide-layout.mjs) turn index rows into cards, numbered instructions into steps and selected paragraphs into callouts. Check the callout matches after changes to the source wording. Direct edits to generated pages will be overwritten.
4. Check the separate equipment, menu and integration pages against the [developer reference](ext_docs/developers/README.md). Keep older examples, backend operations, database instructions and deployment procedures outside the player guides. Links into PHP code and tests in the source snapshot refer to the upstream KOR repository.
5. Review the command list, technical reference and supplements below, then run the local checks and build above. Verify the welcome page at `/`, search, section links and the HUD announcement URL `/development/release-notes`. It redirects to `/development-docs/release-notes/`.

## Maintain the wiki additions

Add new announcements at the top of [Release notes](src/content/docs/development-docs/release-notes.mdx). Keep previous headings intact so in-world links still work. Update the year links on [Feature availability](src/content/docs/development-docs/current-progress.mdx) and call out required installation steps in the update and support guides.

Keep the imported Markdown unchanged. For a generated guide, put additional instructions, heading aliases or cross-links in `scripts/supplements/<guide-name>.mdx`. Use the shared filename without `.md`. Optional frontmatter can set a display title or description. Begin each insertion with `<!-- start -->`, `<!-- before ## Exact heading -->`, `<!-- after ## Exact heading -->` or `<!-- end -->`. Use `after` to place a note directly under the heading, as in the [Permanent access warning](scripts/supplements/access-and-follow.mdx). The end insertion precedes the related links. The build checks the insertion points and flags orphaned supplements. Run `npm run sync:handbook` and review the generated diff.

For model availability, start with [Controller models](src/content/docs/kor-controllers/overview.mdx) and [Feature availability](src/content/docs/development-docs/current-progress.mdx). A controller can remain in the code or delivery list after retirement. The power guide import uses the public KOR module names and the shipped cassette controls. Preserve the difference between the current RC-2 battery and legacy Trailblazer batteries when refreshing the guide. Keep the model cards, setup table, sidebar and search checks aligned.

The [BYOC guide](src/content/docs/kor-controllers/byoc.mdx) retains the six installation steps and the original encrypted date stamp during the service pause. The direct link is `/kor-controllers/byoc/#encrypted-date-stamp`. When the service status changes, review the home page, setup, FAQ, power table, model directory, sidebar and feature notice together. Keep the date stamp separate from the profile key used for Cold-Swapping.

The [relay supplement](scripts/supplements/rlv-and-relay.mdx) limits the safeword guarantee to active relay rules. The [sync script](scripts/handbook.mjs) checks the source paragraph about temporary approvals before replacing it. Review that assertion if upstream recovery instructions change.

The [devices supplement](scripts/supplements/devices-and-attachments.mdx) keeps the unreleased catalog controls in a preview. The sync inserts the shared steps at `<!-- catalog controls -->` and uses the supplement’s introduction and availability notice. When the catalog ships, review that preview, the home page card in `scripts/guide-layout.mjs`, the feature table and the command labels together.

The widget system is in limited testing. Publishing a revision does not change that status. The [widget supplement](scripts/supplements/widgets.mdx), `qualifyWidgets` in the sync script, the home page card, example and API pages, sidebar, command group and availability table carry this distinction. Review them together when the widget system ships.

The Command Reference has one entry per action in [commands.ts](src/data/commands.ts). Group aliases and alternative word orders with the same effect. Give the action a stable ID and identify any required role, model, state or test version. Preserve previous spellings with a clear explanation whenever support is uncertain. A registered service handler alone cannot establish that users have the corresponding script. Keep internal service and administrative actions separate from user commands.

The [command guide template](scripts/command-reference.mdx) replaces the short imported tables with [CommandList](src/components/CommandList.astro). Keep syntax in the data file. The component renders the full list without JavaScript and adds local filtering, prefix selection and copy controls when available. [Search](src/components/Search.astro) adapts Pagefind queries through [command-search.mjs](src/data/command-search.mjs). The dedicated filter runs in the page. A four-digit serial suffix entered as `/0079` updates the displayed examples and copy buttons. **Show all** restores `/1234`. Check the filter with both chat prefixes, leading zeros and concrete arguments.

[Reference coverage](scripts/reference-coverage.json) keeps the previous public and local bookmark IDs, original image locations, expected command forms and a checksum for the BYOC installation stamp. Add checks with new material. Check a changed stamp against the current kit before replacing its checksum. Retain IDs at the corresponding instructions when moving a section. Check the [widget API](ext_docs/developers/widget-api.md), [widget authoring guide](ext_docs/developers/widgets.md) and [Light Bus](ext_docs/developers/light-bus.md) when updating their curated pages. The sync does not publish developer Markdown automatically.

## Documentation structure

- `src/content/docs/` holds the player guides and separately maintained reference pages.
- `src/sidebar.json` defines the reading order. Start with setup and the command list, then group control, maintenance, equipment, help, model and menu details, optional equipment, developer topics and releases.
- `src/content.config.ts` configures the documentation and translation collections. The [English labels](src/content/i18n/en.json) distinguish the automatic top link from the Overview heading.
- `astro.config.mjs` configures branding, support links, redirects and integrations.
- `src/styles/custom.css` styles KOR colors, related guide buttons and image captions.
- `public/images/`, `public/logo/` and `public/favicon.svg` retain the existing assets.
- `public/command-reference.html` forwards old bookmarks and their fragments to the current Command Reference when JavaScript is enabled. The original standalone export is in `archive/command-reference.html`, outside the build.
- `src/content/docs/404.mdx` offers links back to the welcome and support pages. The collection supplies the error page, so Starlight’s additional 404 route is disabled. `src/route-data.ts` keeps this page out of search and removes its canonical URL.

Each documentation page uses Markdown or MDX with a `title` in YAML frontmatter. Import interactive documentation components from `@astrojs/starlight/components`. FAQs use native HTML `details` elements and images use `figure` and `figcaption`. Add new pages to `src/sidebar.json` to include them in navigation.

## Deploy to Netlify

1. Push this project to your Git repository.
2. In Netlify, choose **Add new project → Import an existing project** and select the repository.
3. Leave the base directory empty when this project is at the repository root. The checked-in `netlify.toml` sets the build command to `npm run build`, publish directory to `dist`, and Node version to `22`.
4. Deploy. Netlify installs the dependencies and builds the static site. Subsequent pushes to your production branch trigger new deployments.

For a custom domain, optionally set `SITE_URL` to its full HTTPS URL in Netlify before rebuilding. Otherwise, the Astro configuration uses Netlify's production `URL` environment variable for canonical URLs and the sitemap. Local builds without either variable omit the sitemap.

You can also run `npm run build` and upload `dist/` using Netlify's manual deploy flow. Set `SITE_URL` when building locally if you want canonical URLs and a sitemap. No server adapter or SPA catch-all redirect is required; Starlight generates individual HTML pages and a 404 page.

See [Astro's Netlify deployment guide](https://docs.astro.build/en/guides/deploy/netlify/).
