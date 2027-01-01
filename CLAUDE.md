# Locked In Lx website

Static HTML/CSS/JS for www.lockedinlx.com: Lisbon pickup basketball runs, training, and a store that sells through WhatsApp. GitHub Pages deploys from `main`. The bare domain redirects to `www`.

## Workflow

- Commit straight to `main` and push. Don't open a pull request unless the owner asks for one. The site goes live about 30–60 seconds after a push.
- After any change to CSS, JS or the product catalogue, run `./bump-assets.sh` before committing. It:
  - updates the `?v=` stamps
  - syncs stock from Matrix (this only works on the owner's Mac)
  - rebuilds the generated store files listed below
- Matrix publishes stock on its own. A minute after stock changes in Matrix (and once when it opens), it runs `tools/publish-stock.sh`:
  - it syncs the stock, and stops at "unchanged" if nothing moved;
  - otherwise it runs `./bump-assets.sh`, commits "Stock from Matrix" and pushes;
  - it stops at "busy" while the repo has uncommitted changes, so commit or stash your work, or the store's stock waits.
- Runs can be pushed from Matrix (Business → Pickup games → a run → Push). It runs `tools/publish-run.sh`, which uses `tools/runs.mjs` to add the run to `javascript/events.js`:
  - the oldest of the three listed runs drops off;
  - a run on a date already listed is updated in place instead;
  - the file keeps runs newest first, but the home page shows the next run first and finished ones last (the owner's call, 27 Dec 2026; `runsInOrder` in `events.js`);
  - it then runs `./bump-assets.sh`, commits "Runs: add …, drop …" and pushes;
  - like the stock publish, it stops at "busy" while the repo has uncommitted changes.
- The site is published by `.github/workflows/static.yml`, which uploads the repo as it is (no Jekyll) after removing `CLAUDE.md`, `docs/`, `tools/`, `bump-assets.sh` and `skills-lock.json`. Anything else in the repo is public, so keep personal details out of it.
- Check it's live with `curl -sL "https://www.lockedinlx.com/<page>?nc=$RANDOM"` and wait until the `?v=` stamp matches the commit. Use `www` and `-L`, because the bare domain redirects. Pages are cached for 10 minutes.
- When replacing an image, give it a new filename so browsers don't keep showing the old one.

## Generated files: never edit by hand

- `store/*/index.html`: one page per product, built from `merch.html`
- `feeds/google-merchant.xml`
- the `lx:store` block in `sitemap.xml`
- the `lx:store-ld` block in `merch.html`
- `javascript/product-stock.js`

`tools/build-store.mjs` writes the first four from the catalogue. `tools/sync-stock.mjs` writes the stock file from Matrix, the owner's inventory app: the stock, and the shoes' prices.

## Product catalogue: `javascript/product-catalog.js`

- Names and SKUs come from Matrix's inventory. Matrix is the source of truth for naming.
- Never change an existing `sku`. Renaming a product changes three things:
  - its page address (pin the old one with `slug`)
  - its order-link code (use `replaces`)
  - bag matching
- So, to show a shorter name on the shelf, set `shelfName` and keep the full `name`, colour included, for the product sheet, orders and Google.
- Colours of one model (the black and white tanks, the black and white tees) are separate products with their own shelf cards. A shared `colorGroup` plus a `colorName` on each gives the product sheet a Colour row: one button per colour, and tapping one swaps the sheet to that product (photo, sizes, stock and address), keeping the picked size if it's in stock.
- The shelf order is the catalogue order: the best-seller row (tanks and tees) first, then the newest arrivals, then the rest.
- Stock and sizes come from Matrix (`lxApplyStock` in `product-catalog.js`), whatever `options` lists:
  - Clothing sizes (S, M, L, XL) are every size Matrix holds, in order. A size at 0 shows dimmed with an "Out of stock" tooltip.
  - Other sizes (socks' 42 - 46, a ball's 7) are only the ones in stock. The owner's socks are all 42 - 46.
  - A product at 0 moves to "Back Soon" (with a WhatsApp "Notify me"), and goes back onto the shelf when Matrix has stock again.
  - Quantity in the sheet and in the bag is capped by stock.
  - `matrixSku` is set where Matrix's SKU differs from ours.
  - Only products Matrix doesn't have carry a hand-set `stock`.
- Don't change prices without asking. Some Matrix prices differ from the store on purpose.
- **Shoes on request** (the owner's call, 6 Dec 2026): shoes aren't stocked. A customer picks an EU size and sends a request on WhatsApp; the price and date (5–10 days) are confirmed there, they pay by MB WAY or transfer, and try them on at a Saturday run or get them delivered. Catalogue entries with `onRequest: true` and `category: "shoes"` get the "Shoes on request" shelf row (second, after Compression gear), the Shoes chip, and a sheet with "How it works" and one "Request on WhatsApp" button, no bag. `lxApplyStock` and `build-store.mjs` skip them: no Matrix stock, no product page, no Google listing, and the sheet keeps the store's address. `sync-stock.mjs` only gives them prices and sizes (below).
  - The models are the catalogue's `onRequest` shoes. The first three (6 Dec 2026) were Nike KD19 University Red (EU 44.5, 45), adidas Harden Volume 10 Ruby Red (44 2/3, 45 1/3, 46: adidas sizes in thirds) and Nike KD19 SE White/Lagoon Pulse (44.5, 45, 46), photos from Basketball Emotion and Nike in `assets/images/products/shoes/` (Nike's grey lifted to white). Sizes are picked per shoe: mostly EU 44.5 / 45 / 46, but the owner can name others (45.5, 46.5 and 47 on the 15 Dec shoes).
  - **15 Dec 2026** (the owner's call): added from Foot Locker PT and Nike PT at **+25 €**: Converse SHAI 001 Black/Lime Green (45, 46.5; Foot Locker has only one photo of it), Nike Kobe 9 Protro Laser Crimson (44.5, 46), Nike Caitlin 1 Cave Stone and Ice Cold (one colour group; 44.5, 45.5, 47), Nike Giannis Immortality 5 (44.5, 45, 46), Nike Zoom Freak 8 Black/Volt (44.5, 45, 46) and Puma MB.06 Orbit (44.5, grouped with the Shooting Star). The MB.06 Shooting Star moved from Basketball Emotion to Foot Locker (44.5, 47). Removed the same day: Jordan Luka 5 Laser Fuchsia and Lakers, and the Basketball Emotion Giannis Freak 8.
  - **25 Dec 2026** (the owner's call): Converse SHAI 001 and Kobe 9 Protro came off, sold out in every listed size, and other shoes keep only the sizes still in stock. Added at **+25 €**: Nike Kobe A.D. Protro Purple Venom, Nike Ja 4 Black/Metallic Silver (grouped with the Radar), adidas Anthony Edwards 3 Lucid Red, Converse SHAI Lace Up Sun Ray, Nike LeBron Witness X Black/Gold and Nike G.T. Cut Academy 2 Black/White.
  - **Prices** (the owner's call, 7 Dec 2026): the shop's current price plus the owner's profit, **+20 € under 120 €, +10 € from 120 €**, cents kept. A shoe can have its own profit instead: the `profit` (euros) on its Shoe watch item, set in Matrix's editor ("Profit on the website"). The 15 Dec shoes are +25 €.
    - The shop prices come from Matrix's Shoe watch, which reads each shop page twice a day into `~/Library/Application Support/Matrix Data/shoes.json`. Each shoe's `watch` id (e.g. `kd19-red`) links it to its entry there.
    - Matrix's Shoe watch reads Basketball Emotion, Nike and Foot Locker pages (`electron/shoes.cjs`: Foot Locker by the style number at the end of the address, its sizes and stock from the page's own product data).
    - `sync-stock.mjs` adds the profit (`sitePrice`, the item's own `profit` first) and writes the prices into `product-stock.js` as `lxApplyPrices({sku: price})`. With no reading, a shoe shows "On request"; if the file is missing (in the cloud), the last prices stay.
    - **Sizes follow the shops too** (the owner's call, 25 Dec 2026): of the sizes watched in Matrix, only the ones in stock are written, as `lxApplyShoeSizes({sku: [sizes]})`, and they replace the catalogue's `options`. A shoe with none left leaves the store and comes back when one is. A shop page that's gone (404 or 410, as Foot Locker does when a shoe sells out) counts as sold out too (the owner's call, 1 Jan 2027): Matrix marks the reading `gone`, publishes, and puts the shoe back when the page returns; any other failed read keeps the last good reading. With no reading, the catalogue's sizes show. To offer another size, watch it in Matrix.
    - When a shop price moves, Matrix runs `tools/publish-stock.sh` a minute later, so the site follows on its own. Don't hand-set shoe prices: change the rule.
    - The price shows on the shelf card (with the "On request" badge) and the sheet, and the WhatsApp request includes it. It's still confirmed on WhatsApp.
  - A model can start as an empty card: `placeholder: true` with `LX_SHOE_PLACEHOLDER`, shown only on localhost or with `merch.html?shoes`.
  - The Store Terms (section 2) say: price and date confirmed on WhatsApp, paid by MB WAY or transfer before the pair is ordered, full refund if it can't be got, try on at a run, returns as section 6. Shoes have no product pages or Google listings yet.

## Images

- Use WebP, made with `cwebp -q 84–88`, about 1200 px for product shots.
- Product shots sit on pure white. Lift a light-grey studio background to white with ffmpeg `curves`.
- The product sheet's gallery crops photos to fill its frame. The frame is tall on desktop (about 0.82 wide-to-tall) and wide on phones (about 1.1). Crop lifestyle photos to about 0.95 so heads and the product stay in frame on both.
- Basketballs are shown whole (`contain`), with no delivery line.
- Size every image to how it's shown, about 3× its on-screen width, never a camera original. A 12-megapixel photo takes seconds to decode on a phone and stalls scrolling while it does.
- The home hero's photos are in `assets/images/hero/` in two sizes: `<name>-1200.avif` for phones, `<name>-1920.avif` for larger screens. `javascript/hero_section.js` picks one, and the two preloads at the top of `index.html` must name the same first photo.

## Fonts

- Barlow Condensed and Inter are served from `assets/fonts/` (`@font-face` in `css/fonts.css`), not Google Fonts. Don't add the Google Fonts link back.
- Pages preload Barlow Condensed 900 and 700 so headings don't reflow when the font lands. The legal pages and the store also preload 400. Don't preload Inter: at 71 KB it delays the first paint more than it saves.

## Design decisions the owner has made

- **Product sheet:** light on desktop (900 px and wider), dark on phones. On phones it's a centred card at 95% of the screen height over a blurred store. One theme for every product, not per product.
- **Store hero** (top of `merch.html`, `css/store-hero.css`, `javascript/store-hero.js`):
  - Light editorial look after the Kinfield reference the owner chose: the black headline "Wear what the pros wear.", small mono labels, a tracking ring with a gold dot on the player, numbered colour tabs, a gold "Shop the tank" button. The owner rejected a framed box behind the players and a dark version.
  - Ten players (`assets/images/store-hero/shot-1…10`, 4:5, black and white tanks) take turns every 1.4 seconds (the owner's pick, 30 Nov 2026; fades shortened to fit). LeBron (shot-1) always opens and starts each lap; the others play in a new random order every lap (`shuffleRest` in `store-hero.js`) and fade into the page with no frame. Each `<img>` says the tank's colour (`data-c`), where the ring and the chip sit on him (`data-ring`, `data-chip`, % of the photo) and how far right to move him so his head clears the headline (`data-x`). To add a player, add an `<img>` with those and the photo at 760 and 960 px wide. Keep the chip at 30% down or lower: higher on the right it covers the "Dri-FIT / Compression / NBA edition" labels on computers (the owner spotted it on 1 Dec 2026). Check every player at 1024, 1280, 1440 and 1920 px wide.
  - The colour tabs follow the photo on show, and tapping one keeps to that colour's players. Colours follow the catalogue: a colour that can't be bought leaves the hero, players and all, and the price and link come from the product. `build-store.mjs` drops the first photo's `fetchpriority` on product pages, so the sheet's photo loads first.
  - On phones there is no "Shop the tank" button (the owner's call); an animated scroll cue at the foot leads to the shelf. The owner tried and rejected dark and per-photo-colour backgrounds: keep it light.
- **Bag:** a light floating panel on desktop, dark on phones.
- **Order slip:** `order.html` stays dark.
- **Training page pack cards** are React Bits' Pixel Card, ported to plain JS (`javascript/pixel-card.js`, `css/pixel-card.css`; turn one on with `data-pixel-card`). Pixels ripple out on hover, focus or tap, and once when a card scrolls into view. Shooting Drills uses the blue preset and Drills & Recovery the yellow one. Both use `data-pixel-fade="0.85"` and `data-pixel-opacity="0.75"` so the text stays readable over the pixels (the demo cards hold far less text). They replaced the old frame: grain, gold glow, gold border and hover lift.
- **Sign-up forms** (`private_run_sign_up.html`, `training_sign_up.html`): no `alert()` boxes. `javascript/signup-motion.js` gives them their motion: the summary card's steps tick off as they go, changing numbers roll, a missing answer shakes and says what it needs (`lxSignup.flag`), and sending draws a check on the button and bursts confetti (`lxSignup.success`). WhatsApp still opens straight from the tap.
- **Shelf** (after curated.supply, the owner's reference, 8 Nov 2026; `css/store-curated.css`):
  - it continues the store hero's paper (`#ECEBE7`) instead of dropping into black. Products sit small and centred on white tiles; name and price share one line in ink; category pills are white, the picked one black.
  - "All" is rows: Compression gear (tanks, tees and long sleeves, first), Elite crew socks, then the rest by category; a row under three products shares one with the next ("Basketballs & accessories"). Each row's "See all" presses the matching category pill. Back Soon stays last, greyed.
  - each card has a quiet line like "Nike · Socks · University Red", read off the catalogue (`productMeta` in `product-data.js`), so look-alike products are told apart. Don't invent "New in" or "Staff picks" rows: the catalogue has no such markers yet.
  - the product sheet ends with "Pairs well with" (three, from other categories) and Previous / Next in shelf order; both swap the sheet in place like the Colour row.
- **Shelf cards:**
  - no borders, rings or panels around them
  - hovering only lifts the card and zooms the photo, with no gold
  - tags have square-ish corners (5 px radius)
- **Desktop scale (`css/desktop-scale.css`):**
  - laptops (up to 1799 px wide, with a mouse or trackpad): 80% for the site, 90% for the store
  - large monitors: 90% for the site, 100% for the store
  - the store's header always matches the other pages' header
- **Phones:**
  - The status bar area is black on the dark pages and white in the store (`html.lx-store`), with no line showing under it (the owner's call, 1 Jan 2027; it was white everywhere before). The bar behind Safari's address bar is white while a product sheet is open (`css/statusbar.css`).
    - iOS 26 Safari ignores `theme-color`. It colours each bar from the CSS `background-color` of the frontmost fixed element at that edge, and skips any element 10 px tall or less.
    - `.lx-statusbar` (top, every page) and `.lx-chin` (bottom, store) are 12 px strips whose colour is clipped to an empty box: Safari reads it, nothing is drawn. Don't make them thinner, give them a border, or let their colour show.
    - `theme-color` matches each page's strip, for older iPhones and Android: `#000000` on the dark pages and in `site.webmanifest`, `#ffffff` in the store and on `404.html` (light, no strip).
  - Nothing may be wider than the screen: a sideways swipe must never move the page (the owner's rule). Check `document.body.scrollWidth` against the screen width at 320–430 px after any layout change. Sideways rows (the store shelf) run to the edges by exactly their container's padding (`--shelf-pad`), and the store keeps `overflow-x` guards on phones.
  - Full-screen overlays must be `visibility: hidden` when closed. iOS Safari paints the colour of fixed layers behind its bars, which showed up as black bands.
- **Home page:** don't redesign it without asking first. A type-led "sentence as layout" redesign was rejected. Keep the current brand look: the plum "LOCKED IN?", the section labels, and the event cards with the moving border.
  - First-time visitors didn't know there was a store. On the home page the header's Store link is a "Store" pill that appears with the nav bar on scroll (the owner wants it hidden until then). Under the WhatsApp pill (faces, "Join the group chat", green button) sits its twin for the store (product shots from `assets/images/home-store/`, "Shop the store", and the bag icon from the store's bag button in black on white). A busier store card that turned through products and prices was tried and removed at the owner's request.
  - **New Year card** (the owner's call, 29 Dec 2026): the 2 January 2027 run has "2027" in gold foil balloons on top of its card, with a basketball that drops in as the 0, fireworks and confetti (`javascript/new-year.js`, `css/new-year.css`, `assets/images/new-year/`). Only that date gets it, and it goes when the run ends. After that the files and their two lines in `index.html` can be deleted.
  - On phones the hero is only as tall as its content, so the upcoming runs show below it.
  - The hero shares the store hero's motion: a light through "LOCKED IN?", the label above it decoding, and a scroll cue (computers and tall phones). On phones the stats sit in one row.

## Orders, order emails and the Sheet script

- An order goes to WhatsApp with a short link, `lockedinlx.com/o/#XU4F-K7M2P9` (the reference, then a random key from `crypto.getRandomValues`). `o/index.html` asks the Sheet for the full order link and forwards to `order.html?s=…`, whose scan code then encodes the short link. The key stops anyone walking references to other people's addresses.
- The bag asks for an optional "Email for order updates". It goes to the Sheet only, never into the order link.
- `docs/google-apps-script.gs` runs behind the Player Roster Sheet. The owner pastes it into Extensions → Apps Script and then has to Deploy → New version; the site and Matrix only see the deployed version.
  - Keep that file plain ASCII: write special characters as `’`-style escapes. Pasted through the clipboard, anything else arrived garbled (`,Äô` for `’`). Copy it with `LANG=en_US.UTF-8 pbcopy`.
  - Order emails are sent by hand from Matrix (the owner's call: an accidental Status edit in the Sheet must not email a customer). Matrix uses `?orderEmail=<ref>&key=…[&status&to&note&eta][&send=1]` and the status route `{kind:'status', ref, status, key}`, both locked behind the Sheet's `MATRIX_KEY`. Automatic sending exists but is off unless the Sheet's Locked In menu turns it on.
  - Emails go out from support@lockedinlx.com (iCloud+ domain, through Gmail's "Send mail as"), with the Gmail account as fallback.
  - Email photos are 132 px JPGs on white in `assets/images/email/p/` (same paths as `assets/images/products/`), made by `tools/email-thumbs.sh` during `./bump-assets.sh`, because not every mail app shows WebP. A new product photo gets one on the next bump.
  - Locked In → "Send test emails…" sends all seven designs to any address; "Repair Signups & Roster" rebuilds those tabs if they are turned into a Google Sheets Table again.

## Legal pages

- Privacy Policy, Cookie Policy, Store Terms (`whatsap_merchandise_disclaimer.html`, kept at that address), Terms of Participation and the Injury Waiver were rewritten in plain English on 3 Nov 2026, set for reading with `css/legal.css`. Update the "Last updated" line with any change.
- The owner's name is not shown anywhere on the site (their choice): it's "Locked In Lx, Lisbon, Portugal" and support@lockedinlx.com.
- The facts they state, which must stay in step with the site: refunds for runs and training are full if cancelled 2+ hours before, 50% after that, full if Locked In cancels (the home FAQ says the same); data is kept 12 months, accounting records 10 years; payment is MB WAY, bank transfer or cash, on delivery or at pickup (posted orders paid before sending); shipping is free in Lisbon (1000–1999), 3€ Greater Lisbon (2600–2899), 6€ rest of Portugal, 38€ EU, all set in `javascript/shipping.js` (bag, order slip, Google data) and written into each order link; customers pay postage on returns from outside Lisbon unless faulty; 30-day returns; order links close on delivery, cancellation or after 18 days.

## Things that need the owner's Mac

- The Matrix stock sync. In the cloud, `sync-stock.mjs` finds no Matrix, keeps the last stock and shoe prices, and the rest of the build still runs.
- Photos in `~/Downloads` and in Matrix's media folder. Images for the site need to be committed to the repo first.

## Google

The product pages, sitemap and Merchant Center feed are already built. Search Console and Merchant Center are the owner's own steps. Don't suggest a Google Business Profile: the owner can't have one.
