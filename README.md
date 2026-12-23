# Captains

Permanent agents that live at the top of your T3 Code sidebar. Each one has a job, a face, and its own crew of threads.

![T3 Code with six pixel captains at the top of the sidebar and a dithered planet behind the composer](media/window.webp)

> **Unofficial.** Captains is a custom frontend for [T3 Code](https://github.com/pingdotgg/t3code), made by [@be_arsh](https://x.com/be_arsh). It isn't affiliated with or endorsed by T3 Tools, Inc.

You don't fork the app. T3 Code has a menu item, **View → Use Custom Frontend…**, that loads your build of the interface into the app you already have. The app and its server keep updating like normal, and one click puts the original interface back.

[Promote an existing developer](#promote-an-existing-developer-in-place) · [Build this fork](#build-this-fork)

## Windows quick start

Use a short checkout path for Windows. The installer uses your signed-in account. Review the code first because T3 grants frontends desktop access. Git and Node 24+ with npm are required. The optional `-Bootstrap` switch uses WinGet to install missing Git and Node. No theme files or T3 settings are written by this installer.

```powershell
git clone https://github.com/Stoffe101/captains.git
Set-Location captains
.\Install-Captains.ps1 -Action Stage
# Once the build is ready, close T3 before activation.
.\Install-Captains.ps1 -Action Activate
```

Alternatively run `.\Install-Captains.ps1` with T3 closed to build and activate in one step. If detection fails or both release channels are installed, supply `-Version` with the exact version from About. In **View → Use Custom Frontend**, paste the printed absolute path to the active folder. Keep Cosmic Voyage selected. The new controls use T3 theme colours and transparent backgrounds. The optional Moonlight artwork below is for the Bash installer.

### Maintenance

Pass one action to `.\Install-Captains.ps1 -Action`.

| Action | Behaviour |
| --- | --- |
| Check | Compare local source and T3 version with builds and check this fork's main commit. |
| Stage | Clone the matching T3 tag, check a patch, install locked packages, build and verify the frontend locally. There is no older-version fallback on Windows. |
| Activate | Switch to the staged build if it matches the detected T3 version. Keep up to three prior builds. |
| EnableDaily | Schedule a local 10:00 check and stage changed T3 versions using the local checkout. Requires reliable automatic version detection. Keep this checkout in place. |
| DisableDaily | Remove the scheduled task. |
| Update | Fast-forward a clean checkout from this fork and stage it. Review remote changes before using. Changes to the original Captains project require a separate merge. |
| Rollback | Restore the previous frontend while T3 is closed. Double-click Rollback.cmd for the same action. |

Daily operation never pulls new Captains scripts or activates a build. It does fetch T3 source and run its build tooling. Review check.json and daily.log under the Stoffe101-Captains folder in LocalAppData. Build success checks the patch, compiled assets and file hashes. It cannot guarantee runtime compatibility. Rollback does not downgrade T3 itself. If an earlier frontend is incompatible, use **View → Restore Bundled Frontend**. No thread cleanup is added.

### Teams and recovery

The team selector filters captain tiles and rows by project and machine, leaving other alerts and normal chats available. Return to All teams for the full roster. The selection and notes are local.

Use **Backup** to save a JSON file of loaded profiles, active crew references, project identifiers, optional role notes and sidebar display settings. Connect all desired machines first. Treat it as private plaintext and omit secrets from notes. Import shows a preview before any writes. Matching uses the original machine, project and thread IDs. Restore reapplies profile grouping and pinning without sending a message. Unavailable, delegated and conflicting threads are skipped. Notes and display settings are imported even for unavailable profiles. Crew references are for manual review to avoid reassigning existing workers. Export your current profiles before restoring as changes are applied one by one. This does not copy chats, agent sessions, scheduled tasks or project files.

Run `node --test features.test.mjs promotion.test.mjs` to check the release manager, backups, team filtering and promotion logic.

## What you get

- **Captains.** Give an agent one job and pin it as a tile. The threads it starts stay under it.
- **A chief of staff.** Captains can give each other work and send back the result. Ask the chief for something, and it goes to whichever captain owns that job.
- **Ready-made captains.** Start from a chief of staff, bug fixer, reviewer or changelog writer, and change what you like.
- **Drag to hand off.** Drop any thread on a captain and it joins that captain's crew.
- **18 pixel faces.** They blink, and they light up while they work.
- **Hover for the news.** What a captain is doing right now, the last thing it said, and what its crew is up to.
- **Sections.** Group threads by hand, with an icon and a color. Running threads collect under Working.
- **Routines and a calendar.** Wake a captain on a schedule and see the week ahead.
- **A Customize panel.** Big tiles, small tiles or a list. Full, compact or one-line threads. Turn off what you don't want.

| | |
| --- | --- |
| ![Hovering a captain shows its last message and its threads](media/captains.webp) | ![Making a chief of staff: ready-made captains, face, color, name, job and routine](media/new-captain.webp) |

## Promote an existing developer in place

This fork of [Captains](https://github.com/SoulSniper-V2/captains) makes silent promotion explicit.
Right-click an existing top-level thread and choose **Make this a captain…**.
Select the appearance and placement. Leave **Send a new job briefing** unchecked and
choose **Promote in place**. The original title is read-only during promotion.

- Uses the existing machine and thread ID. No new chat, model switch, prompt, or history copy.
  Normal provider context limits, compaction and session expiry still apply.
- Grouping can be enabled on that machine. Promotion moves the thread out of its previous
  group, updates pinning for the chosen placement and requests auto-settle off.
  These operations are separate. If one fails, check the thread before retrying.
- Existing teammates stay in their threads. Only promote independent top-level developers.
  For delegated workers, retain the original parent relationship.
- Sending a briefing is optional and starts a turn that can consume usage.
- Restoring the bundled frontend does not undo server-side grouping or pinning.

## Build this fork

Use a local checkout of this fork. Review the installer before running.
For Windows use [Windows quick start](#windows-quick-start). The upstream build script targets Bash and a macOS-style version lookup.
Windows installation is unverified. In a compatible build environment use the exact
version shown in About T3 Code, for example:

```sh
git clone https://github.com/Stoffe101/captains.git
cd captains
node --test promotion.test.mjs  # Node 24, mocked T3 commands
bash install.sh 0.1.17          # example only, replace with your installed version
```

Then, in T3 Code:

1. Open **View → Use Custom Frontend…**
2. Paste the build path printed by the script.
3. Choose **Trust and Use**.
4. For the dithered planet, pick **Moonlight** in **Settings → Appearance**.

It downloads the source of the T3 Code version you have, adds Captains and builds it into `~/t3code-captains`. If you don't have [Vite+](https://viteplus.dev/guide/), the tool T3 Code builds with, it keeps a private copy in `~/.captains` and leaves your shell alone. It also adds the Moonlight theme, unless you already have it.

**Read the code before you trust it.** A custom frontend runs with your desktop app's permissions: it can read your conversations and run commands. That goes for this one too. Everything Captains adds is in [`src`](src).

To go back, choose **View → Restore Bundled Frontend**.

### Versions

Works with v0.1.17 and newer. If a new nightly changes the same lines Captains does, the installer builds the interface from the last version that fits, and you can run it again once Captains catches up.

The original author tested the installer on macOS. This fork has only been tested with mocked commands.

### When T3 Code updates

The app updates itself. This frontend stays at the version you built, so run the installer again to catch up.

To remove everything, choose **View → Restore Bundled Frontend**, then delete `~/t3code-captains` and `~/.captains`.

## The dithered planet

That's a theme called **Moonlight**. The installer adds it for you. It works without Captains too: to get only the theme, copy it over, then pick it in Settings → Appearance.

```sh
mkdir -p ~/.t3/userdata/themes && cp theme/moonlight.* ~/.t3/userdata/themes/
```

## Make it yours

`src/captains` is the whole feature. The faces are text grids in [`sprites.ts`](src/captains/sprites.ts), so drawing a new one takes a minute. Forks and pull requests are welcome.

Known gaps: the new text is English only, and it doesn't pass T3 Code's own lint rules for translation and styling.

## Thanks

To [Julius Marminge](https://github.com/juliusmarminge), who built [custom frontends](https://github.com/pingdotgg/t3code/pull/51214), and to Theo and everyone at T3 Tools for keeping T3 Code open source.

MIT. Captains is © 2026 SoulSniper-V2. It's built on T3 Code's source, © 2026 T3 Tools Inc., so both names are in the license. See [LICENSE](LICENSE). The license covers the code, not the T3 Code name or logo.
