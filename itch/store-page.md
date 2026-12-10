# Minifolk Meadows — itch.io upload sheet

Everything to type or attach on itch.io's "Create a new project" page, in the order the form asks for it.
The files named here are in this folder (`itch/`) and in `itch/release/`. Field names are from memory of
itch.io's form and may be worded slightly differently on the page.

## 1. Basics

| Field | What to enter |
|---|---|
| Title | `Minifolk Meadows` |
| Project URL | `minifolk-meadows` (itch.io fills this in from the title) |
| Short description or tagline | `A cozy idle homestead: Minifolk farm, carry and craft while you clear the meadow.` |
| Classification | Games |
| Kind of project | **HTML** — "You have a ZIP or HTML file that will be played in the browser" |
| Release status | Released (or "In development" if you would rather hear from a few players first) |

## 2. Pricing

**No payments** is the simplest start: nothing to set up. "$0 or donate" lets players tip, but itch.io will ask
for payout and tax details first. Your choice; the game itself has no purchases.

## 3. Uploads

1. Upload `release/minifolk-meadows-3.3-itch.zip` exactly as it is, and tick **This file will be played in the
   browser**.
2. Optional: upload `release/minifolk-meadows-3.3-android.apk` as a second file and tick the **Android** platform
   box for it. It is the same file as the v3.3 release on GitHub.

To rebuild the zip after a change to the game: `python itch/build.py`. To look at it in an itch.io-style frame
before uploading: `python itch/frame.py`, then open http://localhost:8766.

## 4. Embed options

| Field | What to choose |
|---|---|
| Embed | Embed in page |
| Viewport dimensions | **1280 × 720** (960 × 600 also fits, but the title menu only just does) |
| Mobile friendly | **On**, orientation left at its default. The game is built for touch and follows the device; on a phone or tablet itch.io then opens it full screen |
| Automatically start on page load | Off (a "Run game" button means the first tap also unlocks sound) |
| Fullscreen button | **On** |
| Enable scrollbars | Off |
| SharedArrayBuffer support | Off (not needed) |

## 5. Details

**Description** — paste the contents of `description.html`. In itch.io's description box, click the `<>` (HTML)
button first, paste, then click it again to see the formatted result.

| Field | What to enter |
|---|---|
| Genre | Simulation |
| Tags (up to 10) | `idle`, `farming`, `cozy`, `incremental`, `relaxing`, `casual`, `cute`, `management`, `crafting`, `singleplayer` |
| App store links | Leave empty |
| Custom noun | Leave empty |

**AI generation disclosure** — itch.io asks whether the project contains the results of generative AI, and of
what kind. An honest answer for this game is **Yes**:

- **Code**: yes. The game's code was written with an AI assistant.
- **Text & dialogue**: yes. The in-game wording and this page's description were drafted the same way.
- **Graphics** and **Sound**: a judgement call. No image or audio generator was used; every picture and sound is
  produced by the game's own code while it runs. But that code was AI-written, so ticking both is the safe reading.

Projects marked this way get an "AI Generated" label, and some players filter those out. It is still better to
disclose than to have it raised in the comments.

## 6. Community and visibility

| Field | What to choose |
|---|---|
| Community | Comments (the description invites bug reports there) |
| Visibility & access | **Draft** first. Open the page, play the game in the frame, run the checks in section 9. Then switch to Public. |

## 7. Pictures

| Slot | File | Size |
|---|---|---|
| Cover image | `cover.png` | 1260 × 1000 (itch.io asks for 630 × 500 or the same shape, larger) |
| Screenshot 1 | `screenshot-1-farm.jpg` — the working farm, with the game's buttons | 1920 × 1080 |
| Screenshot 2 | `screenshot-2-village.jpg` — the village on market day | 1920 × 1080 |
| Screenshot 3 | `screenshot-3-river.jpg` — the footbridge and the far meadow | 1920 × 1080 |
| Screenshot 4 | `screenshot-4-lanterns.jpg` — Lantern Night | 1920 × 1080 |
| Screenshot 5 | `screenshot-5-workshop.jpg` — a bakery's panel with its two improvements | 1920 × 1080 |

Itch.io recommends three to five screenshots; add them in this order.

How they were made: all six are the real game drawing a staged farm, at High quality. The autoplay bot
(`web/dev/bot.js`) played forty hours of game time; the village, bridge, far-meadow beds and decorations were then
placed by script, the crops were mixed (the bot grows one crop at a time) and brought close to ripe, and stock
was added so the bakery had something to bake. The cover is the title screen's own logo, enlarged, over the
village. They were captured through `python itch/frame.py --dev`, which accepts a picture posted to `/shot/<name>`.

A gameplay video is optional and not included. A 20–30 second screen recording of Minifolk at work would help the
page more than anything else here.

## 8. After saving: the Metadata tab

Open the project's **Edit game → Metadata** tab and set:

| Field | What to enter |
|---|---|
| Release date | The day you make it Public |
| Average session | A few hours |
| Languages | English |
| Inputs | Mouse, Touchscreen |
| Accessibility | Leave empty (nothing here has been tested for it) |
| Multiplayer | None |

## 9. Before going Public

- [ ] Play the draft page in the frame from a new homestead through Pip's first few requests.
- [ ] Reload the page and confirm **Continue** is there.
- [ ] Try the Fullscreen button.
- [ ] On the title screen: Move a save → Send → Copy, then paste it somewhere to see the text arrived.
- [ ] Open the page on the tablet or a phone and play for a minute.
- [ ] Open it once in a private window: either it saves, or the title screen shows a red note saying it cannot.

## 10. What is different on itch.io

- **Saves are separate.** A homestead on itch.io, one in the web app and one in the Android app are three different
  homesteads. "Move a save" carries one between them.
- **No "Add to Home Screen".** The itch.io build leaves out the web app's manifest and service worker, so it does
  not install or work offline; the web app is still the place for that.
- **"Keep the screen on" does nothing** inside itch.io's frame: the browser refuses that request there. On a
  phone or tablet the screen dims on its usual timer.
- **A browser that blocks site data for framed games** (some private windows, strict privacy settings) cannot
  save. The itch.io build shows a red note on the title screen when that is so; the game itself is unchanged.
- **The name.** The game was renamed Minifolk Meadows in v3.1, because its first name used a word that is a
  registered trademark for games in the EU. Use only the new name on the store page. A quick web search found no
  registered trademark for "Minifolk"; it did find an unrelated pixel-art character pack on itch.io called
  "MiniFolks". That search is not a trademark clearance, and none of this is legal advice.
