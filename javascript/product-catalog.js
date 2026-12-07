// ========================================
// PRODUCT DATA
// ========================================

// `sku` is the permanent identifier for a product — it is what the Matrix
// business app matches an order line against to find the right inventory
// item, and what the Product schema publishes to Google.
//
// It is written out rather than derived from the name on purpose. It used to
// be computed as "LILX-" + the slugified name, which meant renaming a product
// silently changed its code and unlinked it from stock that was already
// counted against it. These are exactly the values that formula produced, so
// nothing already synced moves — but from here the name is free to change and
// the code is not. Never edit an existing sku; a new product gets a new one.
//
// `tile` is the ground the photo sits on: "light" for a pack shot on white
// (or a dark cut-out placed on white), "dark" for a white cut-out placed on
// black, "photo" for a full photograph.
//
// `lead` is the one-line headline over the description in the sheet.
//
// `colorGroup` ties the colours of one model together: the product sheet shows
// a Colour row with a button per colour (`colorName`), and tapping one swaps
// the sheet to that product. Each colour keeps its own card on the shelf.
//
// `shelfName` is what the card on the shelf says when the full name carries a
// colour: the photo already shows the colour, so the shelf reads like a
// showroom ("Porsche 911") and the sheet gives the full name ("Porsche 911,
// Guards Red"). `name` stays the full one everywhere else: the sheet, the
// order, Google, and the product's own page and address.
//
// Stock comes from Matrix: product-stock.js (written by tools/sync-stock.mjs)
// holds what is left of every product, and lxApplyStock below turns it into
// what can be bought. A size at 0 shows dimmed as "Out of stock", a product
// at 0 drops to Back Soon until Matrix has it again, and no one can order
// more than is left. `matrixSku` is the record's SKU in Matrix where it
// differs from ours; a product Matrix does not have yet can carry its own
// `stock` here — a number, or { size: count }.
//
// `unavailable` (options that exist but are out) is filled in from stock. It
// is only worth setting by hand on a product with no stock count at all.
// Shoes on request are not stocked: the customer picks a size and sends a
// request on WhatsApp, the price and date are confirmed there, and the pair is
// ordered for them. `onRequest` keeps a product out of Matrix's stock, the bag
// and Google; its sheet asks for a request instead of an order.
var LX_SHOE_SIZES = ["40", "40.5", "41", "42", "42.5", "43", "44", "44.5", "45", "46", "47"];
var LX_SHOE_PLACEHOLDER = "assets/images/products/shoes/shoe-placeholder.svg";

const products = [
    // The shelf shows products in this order: the best-seller row (tanks and
    // tees) first, then the newest arrivals, then the rest.
    {
        // Named and coded as in Matrix: its two "Nba Nike-Pro Combat
        // Compression Tank" records are told apart by colour tag, and these
        // SKUs are theirs, so an order lands on the right stock.
        name: "Nba Nike-Pro Combat Compression Tank (Black)",
        colorGroup: "compression-tank",
        colorName: "Black",
        shelfName: "Nba Nike-Pro Combat Compression Tank",
        sku: "SLA",
        matrixSku: "LILX-NIKE-NBA-ELITE-PRO-TANK-TOP-TB",
        tile: "light",
        priceEUR: 50,
        status: "available",
        category: "apparel",
        tag: "Best Seller",
        image: "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-black.webp",
        images: [
            "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-black.webp",
            "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-black-motion.webp",
            "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-black-worn-1.webp",
            "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-black-worn-2.webp"
        ],
        lead: "Our best seller. Sleeveless, second skin.",
        description: "The Nike Pro Combat NBA compression tank: Dri-FIT, light and tight to the body, with nothing on your shoulders between you and your shot.",
        optionTitle: "<strong>Size</strong>",
        options: ["S", "M", "L"]
    },
    {
        name: "Nba Nike-Pro Combat Compression Tank (White)",
        colorGroup: "compression-tank",
        colorName: "White",
        shelfName: "Nba Nike-Pro Combat Compression Tank",
        sku: "AU09282",
        matrixSku: "LILX-NIKE-NBA-ELITE-PRO-TANK-TOP-TW",
        tile: "light",
        priceEUR: 50,
        status: "available",
        category: "apparel",
        image: "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-white.webp",
        images: [
            "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-white.webp",
            "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-white-worn-1.webp",
            "assets/images/products/nike-pro-combat-tank/nike-pro-combat-tank-white-worn-2.webp"
        ],
        lead: "The tank, in white.",
        description: "The Nike Pro Combat NBA compression tank in white: Dri-FIT and tight to the body, made to be worn alone on warm nights or under your jersey.",
        optionTitle: "<strong>Size</strong>",
        options: ["S", "M", "L"]
    },
    {
        // Named as in Matrix ("Nike Nba Compression Short Sleeves"). The white
        // one carries Matrix's own SKU, so its orders land on that stock; the
        // black one follows Matrix's LILX-{category}-{item}-{colour} pattern.
        name: "Nike Nba Compression Short Sleeves (Black)",
        colorGroup: "compression-tee",
        colorName: "Black",
        shelfName: "Nike Nba Compression Short Sleeves",
        sku: "LILX-TOP-CMP-SS-BLK",
        matrixSku: "LILX-NIKE-NBA-ELITE-PRO-COMPRESSION-SB",
        tile: "light",
        priceEUR: 35,
        status: "available",
        category: "apparel",
        image: "assets/images/products/nike-compression-short-sleeves/nike-compression-short-sleeves-black.webp",
        images: [
            "assets/images/products/nike-compression-short-sleeves/nike-compression-short-sleeves-black.webp",
            "assets/images/products/nike-compression-short-sleeves/nike-compression-short-sleeves-black-worn.webp"
        ],
        lead: "The base layer, in black.",
        description: "The Nike Pro NBA compression tee: Dri-FIT, light and tight to the body, made to be worn alone or under your jersey.",
        optionTitle: "<strong>Size</strong>",
        options: ["S", "M", "L"]
    },
    {
        name: "Nike Nba Compression Short Sleeves (White)",
        colorGroup: "compression-tee",
        colorName: "White",
        shelfName: "Nike Nba Compression Short Sleeves",
        sku: "LILX-TOP-CMP-SS",
        matrixSku: "LILX-NIKE-NBA-ELITE-PRO-COMPRESSION-SW",
        tile: "light",
        priceEUR: 35,
        status: "available",
        category: "apparel",
        image: "assets/images/products/nike-compression-short-sleeves/nike-compression-short-sleeves-white.webp",
        lead: "The base layer, in white.",
        description: "The Nike Pro NBA compression tee in white: Dri-FIT, light and tight to the body, so it stays out of your way from warm-up to the last run.",
        optionTitle: "<strong>Size</strong>",
        options: ["S", "M", "L"]
    },
    {
        // New on 9 Nov 2026. Named exactly as in Matrix, which is how its stock
        // is found (the white one's Matrix SKU is a long LILX-NIKE-NBA-... one).
        name: "Nike Pro NBA Compression Long Sleeve \u2014 White",
        colorGroup: "compression-long-sleeve",
        colorName: "White",
        shelfName: "Nike Pro NBA Compression Long Sleeve",
        sku: "LILX-TOP-CMP-LS",
        tag: "New",
        tile: "light",
        priceEUR: 60,
        status: "available",
        category: "apparel",
        image: "assets/images/products/nike-compression-long-sleeves/nike-compression-long-sleeves-white.webp",
        lead: "The long-sleeve base layer, in white.",
        description: "The Nike Pro NBA compression long sleeve: Dri-FIT, light and tight to the body, with the arms covered for colder gyms or under your jersey.",
        optionTitle: "<strong>Size</strong>",
        options: ["M", "L", "XL"]
    },
    {
        name: "Nike Pro NBA Compression Long Sleeve \u2014 Black",
        colorGroup: "compression-long-sleeve",
        colorName: "Black",
        shelfName: "Nike Pro NBA Compression Long Sleeve",
        sku: "LILX-TOP-CMP-LS-BLK",
        tag: "New",
        tile: "light",
        priceEUR: 60,
        status: "available",
        category: "apparel",
        image: "assets/images/products/nike-compression-long-sleeves/nike-compression-long-sleeves-black.webp",
        lead: "The long-sleeve base layer, in black.",
        description: "The Nike Pro NBA compression long sleeve in black: Dri-FIT, light and tight to the body, with the arms covered for colder gyms or under your jersey.",
        optionTitle: "<strong>Size</strong>",
        options: ["M", "L", "XL"]
    },
    {
        // Named as in Matrix's inventory, so orders link to that stock.
        name: "Nike Nba Elite Crew Socks Pink",
        shelfName: "Nike NBA Elite Crew Socks",
        sku: "LILX-GEN-CREW-PNK",
        tile: "light",
        priceEUR: 20,
        status: "available",
        category: "socks",
        image: "assets/images/products/nba-elite-crew-socks/nike-elite-socks-pink.webp",
        images: [
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-pink.webp",
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-pink-side-v2.webp"
        ],
        lead: "Pink, locked in.",
        description: "The Nike NBA Elite crew in pink, with white stripes down the back and a white heel.",
        optionTitle: "<strong>Size</strong>",
        options: ["34 - 38", "38 - 42", "42 - 46"]
    },
    {
        // Matrix has no SKU on this one yet; this follows its pattern, and the
        // name matches Matrix exactly so orders still link to the stock.
        name: "Nike Nba Elite Crew Socks - Light Blue",
        shelfName: "Nike NBA Elite Crew Socks",
        sku: "LILX-GEN-CREW-LBL",
        matrixSku: "LILX-SOC-CREW-BLU-2",
        tile: "light",
        priceEUR: 20,
        status: "available",
        category: "socks",
        image: "assets/images/products/nba-elite-crew-socks/nike-elite-socks-light-blue.webp",
        images: [
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-light-blue.webp",
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-light-blue-side.webp"
        ],
        lead: "Light blue, same lockdown.",
        description: "The Nike NBA Elite crew in light blue, with white stripes down the back and a white heel.",
        optionTitle: "<strong>Size</strong>",
        options: ["34 - 38", "38 - 42", "42 - 46"]
    },
    {
        // Named and coded as in Matrix's inventory. This and the white pair
        // used to be one listing, "Nba Elite Crew Socks", with a colour
        // choice; `replaces` lets order links sent before the split still
        // find the right pair by the colour that was ordered.
        name: "Nike NBA Elite Crew Socks",
        sku: "LILX-NBA-ELITE-CREW-SOCKS",
        replaces: { name: "Nba Elite Crew Socks", colorIndex: 0 },
        tile: "light",
        priceEUR: 19,
        status: "available",
        category: "socks",
        image: "assets/images/products/nba-elite-crew-socks/nike-elite-socks-black-heel.webp",
        images: [
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-black-heel.webp",
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-black.webp",
            "assets/images/products/nba-elite-crew-socks/nba-elite-crew0001.webp",
            "assets/images/products/nba-elite-crew-socks/nba-elite-crew0003.webp"
        ],
        lead: "The classic, in black.",
        description: "The NBA Elite crew locks in from the first step and stays put until the final bucket: no slipping, no distractions. Black, with white stripes down the back.",
        optionTitle: "<strong>Size</strong>",
        options: ["38 - 41", "42 - 45", "46 - 49"]
    },
    {
        name: "Nike NBA Elite Crew Socks White",
        shelfName: "Nike NBA Elite Crew Socks",
        sku: "LILX-NBA-ELITE-CREW-SOCKS-SW",
        replaces: { name: "Nba Elite Crew Socks", colorIndex: 1 },
        tile: "light",
        priceEUR: 19,
        status: "available",
        category: "socks",
        image: "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-back.webp",
        images: [
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-back.webp",
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-pack.webp"
        ],
        lead: "The classic, in white.",
        description: "The NBA Elite crew locks in from the first step and stays put until the final bucket: no slipping, no distractions. White, with black stripes down the back.",
        optionTitle: "<strong>Size</strong>",
        options: ["38 - 41", "42 - 45", "46 - 49"]
    },
    {
        name: "Nike NBA Elite Crew Socks White/Red",
        shelfName: "Nike NBA Elite Crew Socks",
        sku: "LILX-NBA-ELITE-CREW-SOCKS-WR",
        tile: "light",
        priceEUR: 19,
        status: "available",
        category: "socks",
        image: "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-red-back-v2.webp",
        images: [
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-red-back-v2.webp",
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-red-side-v2.webp"
        ],
        lead: "The classic, with red stripes.",
        description: "The NBA Elite crew locks in from the first step and stays put until the final bucket: no slipping, no distractions. White, with red stripes down the back.",
        optionTitle: "<strong>Size</strong>",
        options: ["38 - 41", "42 - 45", "46 - 49"]
    },
    {
        name: "Nike NBA Elite Crew Socks White/Pink",
        shelfName: "Nike NBA Elite Crew Socks",
        sku: "LILX-NBA-ELITE-CREW-SOCKS-WP",
        tile: "light",
        priceEUR: 19,
        status: "available",
        category: "socks",
        image: "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-pink-back-v2.webp",
        images: [
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-pink-back-v2.webp",
            "assets/images/products/nba-elite-crew-socks/nike-elite-socks-white-pink-side-v2.webp"
        ],
        lead: "The classic, with pink stripes.",
        description: "The NBA Elite crew locks in from the first step and stays put until the final bucket: no slipping, no distractions. White, with pink stripes down the back.",
        optionTitle: "<strong>Size</strong>",
        options: ["38 - 41", "42 - 45", "46 - 49"]
    },
    {
        // Named and coded as in Matrix, so orders land on that stock.
        name: "Nike Brooklyn Nets City Edition",
        shelfName: "Nike NBA Elite Crew Socks",
        sku: "LILX-SOC-CREW-FADE",
        tile: "light",
        priceEUR: 20,
        status: "available",
        category: "socks",
        image: "assets/images/products/city-edition-socks/brooklyn-nets-city-edition-back.webp",
        images: [
            "assets/images/products/city-edition-socks/brooklyn-nets-city-edition-back.webp",
            "assets/images/products/city-edition-socks/brooklyn-nets-city-edition-side.webp",
            "assets/images/products/city-edition-socks/brooklyn-nets-city-edition-front.webp"
        ],
        lead: "Brooklyn, on your feet.",
        description: "Nike's Brooklyn Nets City Edition Elite crew: black, with the City Edition art down the side and BROOKLYN inside the cuff.",
        optionTitle: "<strong>Size</strong>",
        options: ["34 - 38", "38 - 42", "42 - 46"]
    },
    {
        name: "Miami Heat Nike Black-Pink 2020 City Edition",
        shelfName: "Nike NBA Elite Crew Socks",
        sku: "LILX-SOC-CREW-BLU",
        tile: "light",
        priceEUR: 18,
        status: "available",
        category: "socks",
        image: "assets/images/products/city-edition-socks/miami-heat-city-edition-back.webp",
        images: [
            "assets/images/products/city-edition-socks/miami-heat-city-edition-back.webp",
            "assets/images/products/city-edition-socks/miami-heat-city-edition-side.webp",
            "assets/images/products/city-edition-socks/miami-heat-city-edition-front.webp"
        ],
        lead: "Black, pink and blue.",
        description: "The Miami Heat 2020 City Edition Elite crew: black, with a pink-to-blue fade down the side and MIAMI at the cuff.",
        optionTitle: "<strong>Size</strong>",
        options: ["34 - 38", "38 - 42", "42 - 46"]
    },
    {
        // Not in Matrix yet; the SKU follows its LILX-{category}-{item}-{colour}
        // pattern, so a matching record there links up (and its stock then
        // replaces the count below).
        name: "Nike Elite Crew Socks University Red",
        shelfName: "Nike Elite Crew Socks",
        sku: "LILX-SOC-CREW-RED",
        tile: "light",
        priceEUR: 22,
        status: "available",
        category: "socks",
        image: "assets/images/products/nba-elite-crew-socks/nike-elite-socks-university-red.webp",
        lead: "Black with a red edge.",
        description: "The Nike Elite crew in black and University Red: red stripes down the back and a red heel.",
        optionTitle: "<strong>Size</strong>",
        options: ["34 - 38", "38 - 42", "42 - 46"],
        stock: { "42 - 46": 1 }    // not in Matrix yet
    },
    {
        name: "Wilson EVO NXT BAL Official Game Ball",
        sku: "LILX-BAL-EVO-NXT",
        tile: "light",
        priceEUR: 120,
        status: "available",
        category: "balls",
        image: "assets/images/products/wilson-evo-nxt/wilson-evo-nxt-01.webp",
        images: [
            "assets/images/products/wilson-evo-nxt/wilson-evo-nxt-01.webp",
            "assets/images/products/wilson-evo-nxt/wilson-evo-nxt-02.webp",
            "assets/images/products/wilson-evo-nxt/wilson-evo-nxt-03.webp",
            "assets/images/products/wilson-evo-nxt/wilson-evo-nxt-04.webp"
        ],
        lead: "Africa's game ball.",
        description: "Wilson's EVO NXT, the official game ball of the Basketball Africa League. Official size 7.",
        optionTitle: "<strong>Size</strong>",
        options: ["7"],
        stock: { "7": 1 }          // not in Matrix yet
    },
    {
        name: "Nba Nike Headband",
        sku: "LILX-NBA-NIKE-HEADBAND",
        tile: "light",
        priceEUR: 30,
        status: "available",
        category: "accessories",
        image: "assets/images/products/nike-nba-dri-fit-fury-classic-headband-black.webp",
        images: [
            "assets/images/products/nba-nike-headband-bg-02.webp",
            "assets/images/products/nba-nike-headband-bg.webp",
            "assets/images/products/nba-nike-headband-bg-03.webp",
            "assets/images/products/nba-nike-headband-bg-04.webp"
        ],
        lead: "Eyes on the rim, not the sweat.",
        description: "Nike's NBA headband catches sweat before it reaches your eyes, so nothing breaks your focus from warm-up to the last game of the night.",
        optionTitle: "<strong>Quantity</strong>",
        options: ["1", "2", "3", "4"]
    },
    {
        name: "Nba Nike Wristbands",
        sku: "LILX-NBA-NIKE-WRISTBANDS",
        tile: "light",
        priceEUR: 35,
        status: "available",
        category: "accessories",
        image: "assets/images/products/nba-wristband/nba-wristband.webp",
        images: [
            "assets/images/products/nba-wristband/nba-wristband.webp",
            "assets/images/products/nba-wristband/nba-wristband-worn.webp"
        ],
        lead: "Dry hands on every catch.",
        description: "Double-wide terry soaks up sweat before it runs into your hands, so the ball feels the same on your last shot as on your first. Sold as a pair.",
        optionTitle: "<strong>Quantity</strong>",
        options: ["1", "2", "3", "4"]
    },
    {
        name: "Wilson Alliance Series Platinum",
        sku: "LILX-WILSON-ALLIANCE-SERIES-PLATINUM",
        tile: "light",
        priceEUR: 80,
        status: "available",
        category: "balls",
        tag: "Exclusive",
        image: "assets/images/products/wilson-silver/wilson-official-ball-silver.webp",
        images: [
            "assets/images/products/wilson-silver/wilson-silver0002.webp",
            "assets/images/products/wilson-silver/wilson-silver0001.webp",
            "assets/images/products/wilson-silver/wilson-silver0003.webp"
        ],
        lead: "Made to be signed.",
        description: "The platinum edition of Wilson's Alliance Series, built to let autographs shine. Get it signed, give it a spot on the shelf, keep the moment. Official size 7.",
        optionTitle: "<strong>Size</strong>",
        options: ["7"]
    },
    {
        name: "Wilson NBA Authentic Series Indoor",
        sku: "LILX-WILSON-NBA-AUTHENTIC-SERIES-INDOOR",
        tile: "light",
        priceEUR: 50,
        status: "available",
        category: "balls",
        image: "assets/images/products/wilson-orange/wilson-official-ball.webp",
        images: [
            "assets/images/products/wilson-orange/wilson-orange0002.webp",
            "assets/images/products/wilson-orange/wilson-orange0001.webp",
            "assets/images/products/wilson-orange/wilson-orange0003.webp"
        ],
        lead: "Built for the hardwood.",
        description: "Wilson's NBA Authentic Series, made for indoor courts. Official size 7 — the ball to bring when the run is inside.",
        optionTitle: "<strong>Size</strong>",
        options: ["7"]
    },
    {
        name: "Nba Nike Elite Shooting Sleeve (White)",
        shelfName: "Nba Nike Elite Shooting Sleeve",
        sku: "LILX-NBA-NIKE-ELITE-SHOOTING-SLEEVE-WHITE",
        tile: "dark",
        priceEUR: 35,
        status: "available",
        category: "accessories",
        image: "assets/images/products/nba-shooting-sleeve.webp",
        images: [
            "assets/images/white-shooting-sleeve-bg.avif",
            "assets/images/products/nba-shooting-sleeve.webp"
        ],
        lead: "Same release, every quarter.",
        description: "Compression that keeps your shooting arm warm and supported, so your release feels in the fourth quarter the way it did in warm-ups. In clean white.",
        optionTitle: "<strong>Quantity</strong>",
        options: ["1", "2", "3", "4"]
    },
    {
        name: "Nba Nike Elite Shooting Sleeve (Black)",
        shelfName: "Nba Nike Elite Shooting Sleeve",
        sku: "LILX-NBA-NIKE-ELITE-SHOOTING-SLEEVE-BLACK",
        tile: "light",
        priceEUR: 35,
        status: "available",
        category: "accessories",
        image: "assets/images/products/shooting-sleeve-black.webp",
        images: [
            "assets/images/black-shooting-sleeve-bg.avif",
            "assets/images/products/shooting-sleeve-black.webp"
        ],
        lead: "Your shooting arm, locked in.",
        description: "Compression that keeps your arm warm and supported from the first shot of the night to the last. In black.",
        optionTitle: "<strong>Quantity</strong>",
        options: ["1", "2", "3", "4"]
    },

    // ---- Shoes on request ----
    // Ordered per request, not stocked (see LX_SHOE_SIZES above). Only the
    // sizes the owner sources are offered: EU 44.5, 45 and 46 where the
    // supplier has them (adidas sizes in thirds: 44 2/3, 45 1/3, 46). No
    // priceEUR: none here. `watch` names the shoe in Matrix's Shoe watch, and
    // sync-stock.mjs writes its site price (shop price +20€ under 120€, +10€
    // from 120€) into product-stock.js. With no reading it shows "On request".
    // The price is still confirmed on WhatsApp. A new model can start as a
    // `placeholder: true` card (LX_SHOE_PLACEHOLDER), shown only in preview.
    {
        name: "Nike KD19 University Red",
        shelfName: "Nike KD19",
        sku: "LILX-SHOES-NIKE-KD19-UR",
        watch: "kd19-red",
        onRequest: true, category: "shoes", status: "available", tile: "light",
        colorName: "University Red",
        image: "assets/images/products/shoes/nike-kd19-university-red-1.webp",
        images: ["assets/images/products/shoes/nike-kd19-university-red-1.webp", "assets/images/products/shoes/nike-kd19-university-red-2.webp", "assets/images/products/shoes/nike-kd19-university-red-3.webp", "assets/images/products/shoes/nike-kd19-university-red-4.webp", "assets/images/products/shoes/nike-kd19-university-red-5.webp", "assets/images/products/shoes/nike-kd19-university-red-6.webp"],
        optionTitle: "Select Size (EU)",
        options: ["44.5", "45"],
        lead: "Kevin Durant's 19th, in full red.",
        description: "The KD19 in University Red with University Gold and Stadium Green details. A dagger-shaped TPU frame locks the foot in on every cut, and Air Zoom Strobel cushioning gives energy back on every jump. Ordered for you: pick your size and we confirm the price and date on WhatsApp."
    },
    {
        name: "adidas Harden Volume 10 Ruby Red",
        shelfName: "adidas Harden Volume 10",
        sku: "LILX-SHOES-ADIDAS-HARDEN-10-RR",
        watch: "harden10-ruby",
        onRequest: true, category: "shoes", status: "available", tile: "light",
        colorName: "Ruby Red",
        image: "assets/images/products/shoes/adidas-harden-vol-10-ruby-red-1.webp",
        images: ["assets/images/products/shoes/adidas-harden-vol-10-ruby-red-1.webp", "assets/images/products/shoes/adidas-harden-vol-10-ruby-red-2.webp", "assets/images/products/shoes/adidas-harden-vol-10-ruby-red-3.webp", "assets/images/products/shoes/adidas-harden-vol-10-ruby-red-4.webp", "assets/images/products/shoes/adidas-harden-vol-10-ruby-red-5.webp", "assets/images/products/shoes/adidas-harden-vol-10-ruby-red-6.webp"],
        optionTitle: "Select Size (EU)",
        options: ["44 2/3", "45 1/3", "46"],
        lead: "James Harden's 10th, in Ruby Red.",
        description: "The Harden Volume 10 in Pure Ruby with Core Black and Solar Lemon. adidas sizes run in thirds, so these are the closest to EU 44.5, 45 and 46. Ordered for you: pick your size and we confirm the price and date on WhatsApp."
    },
    {
        name: "Nike KD19 SE White/Lagoon Pulse",
        shelfName: "Nike KD19 SE",
        sku: "LILX-SHOES-NIKE-KD19-SE-WL",
        watch: "kd19-se",
        onRequest: true, category: "shoes", status: "available", tile: "light",
        colorName: "White/Lagoon Pulse",
        image: "assets/images/products/shoes/nike-kd19-se-white-lagoon-1.webp",
        images: ["assets/images/products/shoes/nike-kd19-se-white-lagoon-1.webp", "assets/images/products/shoes/nike-kd19-se-white-lagoon-2.webp", "assets/images/products/shoes/nike-kd19-se-white-lagoon-3.webp", "assets/images/products/shoes/nike-kd19-se-white-lagoon-4.webp", "assets/images/products/shoes/nike-kd19-se-white-lagoon-5.webp", "assets/images/products/shoes/nike-kd19-se-white-lagoon-6.webp"],
        optionTitle: "Select Size (EU)",
        options: ["44.5", "45", "46"],
        lead: "The KD19 SE, in white and lagoon blue.",
        description: "The KD19 SE in White, Lagoon Pulse, Stadium Green and Metallic Silver, on an icy translucent sole. A triple stack of on-court tech for a responsive, locked-in ride. Ordered for you: pick your size and we confirm the price and date on WhatsApp."
    }
];

// Placeholder shoes show only in preview: merch.html?shoes (remembered for
// the visit), or the site served on this Mac. The build tools keep them and
// skip every `onRequest` product themselves.
(function () {
    if (typeof location === "undefined") return;
    var preview = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    try {
        if (/[?&]shoes(=|&|$)/.test(location.search)) sessionStorage.setItem("lxShoesPreview", "1");
        if (sessionStorage.getItem("lxShoesPreview") === "1") preview = true;
    } catch (e) {
        if (/[?&]shoes(=|&|$)/.test(location.search)) preview = true;
    }
    if (preview) return;
    for (var i = products.length - 1; i >= 0; i--) if (products[i].placeholder) products.splice(i, 1);
})();

// ========================================
// SHORT PRODUCT CODES
// ========================================
// order.html has to name the products in a bag that reached it through a URL,
// and a WhatsApp message with the full names spelled out in the link is the
// wall of text we are trying to get rid of. So each product gets a 4-character
// code derived from its name, and the link carries codes instead.
//
// Derived, not stored, so there is no second list to keep in sync — but that
// also means RENAMING a product invalidates any order link already sent for
// it. The slip degrades to "item not in the catalogue" rather than showing the
// wrong product, and the total in the WhatsApp message is independent of all
// this, so an order is never lost. Rename between sending and opening a link
// and you just have to read the items off the chat.
function lxProductCode(name) {
    var h = 0x811c9dc5;                       // FNV-1a, 32-bit
    for (var i = 0; i < name.length; i++) {
        h ^= name.charCodeAt(i);
        h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
    }
    return ("000" + (h % 1679616).toString(36)).slice(-4);   // 36^4
}

function lxFindProductByCode(code, colorIndex) {
    for (var i = 0; i < products.length; i++) {
        if (lxProductCode(products[i].name) === code) return products[i];
    }
    // A product that took over from an older listing (one colour of a former
    // two-colour product) still answers to the old code, so order links sent
    // before the change keep resolving to the pair that was ordered.
    for (var j = 0; j < products.length; j++) {
        var r = products[j].replaces;
        if (r && lxProductCode(r.name) === code &&
            (r.colorIndex == null || colorIndex == null || r.colorIndex === colorIndex)) return products[j];
    }
    return null;
}


// ========================================
// STOCK
// ========================================
// How many of a product are left, for one size or (no size given) in all.
// null when the product has no count at all, which means no limit.
function lxStockNorm(s) { return String(s).replace(/\s+/g, "").toLowerCase(); }

function lxStockFor(p, option) {
    var s = p && p.stock;
    if (s == null) return null;
    if (typeof s === "number") return s;           // not split by size
    if (option == null || option === "") {
        return Object.keys(s).reduce(function (n, k) { return n + s[k]; }, 0);
    }
    var want = lxStockNorm(option);
    for (var k in s) if (lxStockNorm(k) === want) return s[k];
    return 0;                                      // a size Matrix doesn't have
}

// Called by product-stock.js with the site price of each shoe on request,
// keyed by our sku (worked out from Matrix's Shoe watch by sync-stock.mjs).
function lxApplyPrices(prices) {
    products.forEach(function (p) {
        if (p.onRequest && prices && typeof prices[p.sku] === "number") p.priceEUR = prices[p.sku];
    });
}

// Sizes follow Matrix, whatever was listed here.
//  - Clothing (S / M / L / XL): every size Matrix holds, in that order; one at
//    0 shows dimmed as "Out of stock". (A list of S, M, L once hid the white
//    tank's XL and offered an S it never had.)
//  - Anything else (socks' 42 - 46, a ball's 7): only the sizes in stock, so
//    socks bought in 42 - 46 alone don't offer 34 - 38 and 38 - 42 greyed out.
//    With nothing in stock, all of Matrix's sizes stay for the Back Soon card.
var LX_SIZES = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL"];
function lxSizeRank(s) { return LX_SIZES.indexOf(String(s).replace(/\s+/g, "").toUpperCase()); }
function lxSizeStart(s) { var m = String(s).match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 0; }

// Called by product-stock.js with Matrix's counts, keyed by our sku. Matrix
// wins over a count set here by hand; a product neither of them counts keeps
// its status and `unavailable` as written.
function lxApplyStock(counts) {
    products.forEach(function (p) {
        if (p.onRequest) return;                // ordered per request, never stocked
        if (counts && Object.prototype.hasOwnProperty.call(counts, p.sku)) p.stock = counts[p.sku];
        if (p.stock == null || p.status === "soon") return;
        var sized = p.options && p.options.length && !/quantity/i.test(p.optionTitle || "");
        if (sized && typeof p.stock === "object") {
            var held = Object.keys(p.stock);
            var letters = function (o) { return lxSizeRank(o) >= 0; };
            if (held.length && held.every(letters) && p.options.every(letters)) {
                p.options = held.map(function (k) { return LX_SIZES[lxSizeRank(k)]; })
                    .sort(function (a, b) { return lxSizeRank(a) - lxSizeRank(b); });
            } else if (held.length && !held.some(letters) && !p.options.some(letters)) {
                var have = held.filter(function (k) { return p.stock[k] > 0; });
                p.options = (have.length ? have : held)
                    .sort(function (a, b) { return lxSizeStart(a) - lxSizeStart(b); });
            }
        }
        if (sized) p.unavailable = p.options.filter(function (o) { return lxStockFor(p, o) <= 0; });
        p.status = lxStockFor(p) > 0 ? "available" : "soldout";
    });
}
