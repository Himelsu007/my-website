// ========================================
// PRODUCT RENDERING
// ========================================
// The catalogue itself lives in product-catalog.js — edit prices, colours and
// stock there. This file only turns it into a storefront.


// ========================================
// PRODUCT LOADER
// ========================================
// Builds one card. Shared by the main shelf and the "Back Soon" rail so the
// two can never drift apart. It is a link to the product's own page
// (store/<slug>/, written by tools/build-store.mjs) so Google can follow it;
// a plain click opens the sheet here instead.
// A product's own page (store/<slug>/) opens on that product's sheet.
const onProductPage = !!document.body.dataset.productSlug;

// `position` is the card's place on the shelf. The first row peeks under the
// store hero, so those photos are fetched at once rather than when the lazy
// loader gets to them, but after the hero's own photo.
function buildProductCard(product, position = Infinity) {
    const absoluteIndex = products.indexOf(product);
    const loading = position < 4 ? "eager" : "lazy";
    const card = document.createElement("a");
    card.href = product.onRequest ? "/merch.html" : productPath(product);
    card.className = `products_box ${isSoldOutP(product) ? "is_sold_out" : ""} ${isSoon(product) ? "is_coming_soon" : ""}`;
    card.setAttribute("data-product-index", absoluteIndex);
    card.setAttribute("aria-label", `View details for ${product.name}, ${displayPrice(product)}`);
    card.innerHTML = `
        <div class="product_image_wrapper tile-${product.tile || "photo"}">
            <img src="${product.image}" alt="${product.name}" class="product_image" loading="${loading}" decoding="async">
            ${product.tag || (product.onRequest && product.priceEUR != null)
                ? `<span class="product_badge">${product.tag || "On request"}</span>` : ""}
        </div>
        <div class="product_info">
            <span class="product_meta">${esc(productMeta(product))}</span>
            <span class="product_name barlow-condensed-regular">${product.shelfName || product.name}</span>
            <span class="product_price">${displayPrice(product)}</span>
        </div>`;
    return card;
}

/* "Nike \u00b7 Tank": who makes it and what it is, read off the catalogue's own
   name and category, so it can't say anything the catalogue doesn't. */
function productMeta(p) {
    const n = String(p.name || "");
    const maker = /wilson/i.test(n) ? "Wilson" : /jordan/i.test(n) ? "Jordan" : /nike|nba/i.test(n) ? "Nike"
                : /adidas/i.test(n) ? "adidas" : /puma/i.test(n) ? "Puma" : /new balance/i.test(n) ? "New Balance"
                : /under armour/i.test(n) ? "Under Armour" : /converse/i.test(n) ? "Converse" : "";
    const kind = p.category === "shoes" ? "Shoes"
               : /tank/i.test(n) ? "Tank"
               : /long sleeves?/i.test(n) ? "Long sleeve"
               : /short sleeves|tee\b|t-shirt/i.test(n) ? "Tee"
               : /tights|leggings/i.test(n) ? "Tights"
               : /\bshorts\b/i.test(n) ? "Shorts"
               : /headband/i.test(n) ? "Headband"
               : /wristband/i.test(n) ? "Wristbands"
               : /sleeve/i.test(n) ? "Shooting sleeve"
               : ({ socks: "Socks", balls: "Basketball", apparel: "Apparel", accessories: "Accessory" })[p.category] || "";
    return [maker, kind, variantOf(p)].filter(Boolean).join(" \u00b7 ");
}

/* What tells this one apart on a shelf of look-alikes: its colour, or the
   part of its full name the shorter shelf name leaves off ("Pink",
   "Brooklyn Nets City Edition"). */
function variantOf(p) {
    if (p.colorName) return p.colorName;
    const name = String(p.name || ""), shelf = String(p.shelfName || "");
    if (!shelf) return "";
    if (name.toLowerCase().startsWith(shelf.toLowerCase()))
        return name.slice(shelf.length).replace(/^[\s\-\u2013(]+|[)\s]+$/g, "");
    return name.replace(/^(nike|nba)\s+/i, "");
}

/* The "All" shelf as rows with a purpose, after curated stores: the
   best-seller row (tanks and tees) first, as the shelf always led with,
   then the rest by category. Order inside each row is the catalogue's. */
const SHELF_ROWS = [
    { title: "Compression gear", filter: "apparel",     test: p => p.category === "apparel" },
    { title: "Shoes on request", filter: "shoes",   test: p => p.category === "shoes" },
    { title: "Elite crew socks", filter: "socks",   test: p => p.category === "socks" },
    { title: "Basketballs", filter: "balls",        test: p => p.category === "balls" },
    { title: "Accessories", filter: "accessories",  test: p => p.category === "accessories" }
];

/* Every buyable product in the order the "All" shelf shows them, for the
   sheet's Previous and Next. */
function shelfOrder() {
    const buyable = products.filter(isBuyable);
    const seen = new Set();
    return SHELF_ROWS.flatMap(r => buyable.filter(p => r.test(p)))
        .concat(buyable)
        .filter(p => !seen.has(p) && seen.add(p));
}

/* What goes with this: other categories first (a tank pairs with socks and
   a sleeve, not with the other tank), one of each colour family, three at most. */
const PAIR_WITH = { apparel: ["socks", "accessories"], socks: ["apparel", "accessories"],
                    balls: ["socks", "apparel"], accessories: ["apparel", "socks"],
                    shoes: ["socks", "apparel"] };
function pairsFor(product) {
    // Taken in turns from each paired category (socks, then an accessory,
    // then socks again), so three suggestions are three different things.
    const lanes = (PAIR_WITH[product.category] || []).map(c => {
        const families = new Set();
        return products.filter(p => p.category === c && isBuyable(p)).filter(p => {
            const fam = p.colorGroup || p.name;
            return !families.has(fam) && families.add(fam);
        });
    });
    const out = [];
    for (let i = 0; out.length < 3 && lanes.some(l => l[i]); i++)
        lanes.forEach(l => { if (l[i] && out.length < 3) out.push(l[i]); });
    return out;
}

function loadProducts(filter = "all") {
    const container = document.getElementById("products_grid");
    const emptyState = document.getElementById("products_empty_state");
    const soonSection = document.getElementById("products_unavailable");
    const soonGrid = document.getElementById("products_unavailable_grid");
    if (!container) return;

    container.innerHTML = "";
    if (soonGrid) soonGrid.innerHTML = "";

    const inFilter = p => {
        if (filter === "all") return true;
        if (filter === "coming-soon") return isSoon(p);
        return p.category === filter;
    };

    // The shelf only shows what can actually be bought. Anything sold out or
    // still coming drops to its own section underneath, so the storefront does
    // not read as picked over — more than half the catalogue is unbuyable.
    // The "Coming Soon" chip is the one filter where unavailable IS the intent.
    const wantsUnavailable = filter === "coming-soon";
    const visible = products.filter(p => inFilter(p) && (wantsUnavailable || isBuyable(p)));
    const unavailable = wantsUnavailable
        ? []
        : products.filter(p => inFilter(p) && !isBuyable(p));

    if (emptyState) {
        emptyState.hidden = visible.length > 0;
        // "No products in this category yet" is wrong when the category is full
        // of sold-out stock — say what is actually true.
        emptyState.textContent = unavailable.length
            ? "Nothing in stock in this category right now — see Back Soon below."
            : "No products in this category yet.";
    }

    if (soonSection) {
        soonSection.hidden = unavailable.length === 0;
        unavailable.forEach(product => soonGrid.appendChild(buildProductCard(product)));
    }

    // Behind a product's sheet the shelf stays lazy: its photos would only
    // compete with the sheet's.
    container.classList.toggle("is-rows", filter === "all");
    if (filter === "all") {
        // With the carousel above it (store-rail.js), the shelf starts further
        // down, and its photos can wait.
        let pos = document.getElementById("store_rail") ? 4 : 0;
        const placed = new Set();
        const rows = [];
        SHELF_ROWS.concat([{ title: "More gear", filter: "all", test: () => true }]).forEach(row => {
            const items = visible.filter(p => !placed.has(p) && row.test(p));
            if (!items.length) return;
            items.forEach(p => placed.add(p));
            // A row of one or two leaves a field of empty paper: small rows
            // share one ("Basketballs & accessories").
            const last = rows[rows.length - 1];
            if (last && (last.items.length < 3 || items.length < 3) && last.items.length + items.length <= 4) {
                last.title = last.title + " & " + row.title.toLowerCase();
                last.filter = "all";
                last.items = last.items.concat(items);
            } else {
                rows.push({ title: row.title, filter: row.filter, items });
            }
        });
        rows.forEach(row => {
            const items = row.items;
            const section = document.createElement("section");
            section.className = "shelf_row";
            section.setAttribute("aria-label", row.title);
            section.innerHTML = `<div class="shelf_row_head"><h2 class="shelf_row_title">${row.title}</h2>${
                row.filter !== "all" ? `<button class="shelf_row_all" type="button" data-see="${row.filter}">See all <span aria-hidden="true">\u2192</span></button>` : ""}</div>`;
            const grid = document.createElement("div");
            grid.className = "shelf_row_grid";
            items.forEach(product => grid.appendChild(buildProductCard(product, onProductPage ? Infinity : pos++)));
            section.appendChild(grid);
            container.appendChild(section);
        });
    } else {
        visible.forEach((product, i) => {
            container.appendChild(buildProductCard(product, onProductPage ? Infinity : i));
        });
    }
    container.dataset.loaded = "1";   // releases the height held for it in merch.css
}

// ========================================
// IMAGE PRELOADER (avoids modal slideshow stutter)
// ----------------------------------------
// This used to fetch every image of every product 1.5s after load, which
// pulled the entire catalogue down on arrival and made the lazy-loading on the
// grid pointless. Now a product's gallery is fetched only when someone shows
// intent to open it, so the slideshow is still warm without the up-front cost.
// ========================================
const _preloaded = new Set();

function preloadProduct(product) {
    if (!product || _preloaded.has(product.name)) return;
    _preloaded.add(product.name);
    (product.images || [product.image]).forEach(src => {
        if (!src) return;
        const img = new Image();
        img.decoding = "async";
        img.src = src;
    });
}

// Hovering or starting a tap on a card is a strong signal the modal is next.
function initPreloadOnIntent() {
    const warm = e => {
        const card = e.target.closest("[data-product-index]");
        if (!card) return;
        preloadProduct(products[Number(card.dataset.productIndex)]);
    };
    ["products_grid", "products_unavailable_grid"].forEach(id => {
        const grid = document.getElementById(id);
        if (!grid) return;
        grid.addEventListener("pointerenter", warm, true);
        grid.addEventListener("pointerdown", warm, true);
    });
}

// ========================================
// FILTER BAR HANDLER
// ========================================
function initFilterBar() {
    const bar = document.getElementById("product_filter_bar");
    if (!bar) return;
    // With nothing marked "soon" the chip would only open an empty shelf, so
    // it stays out of the row until a product is announced again.
    const soonChip = bar.querySelector('[data-filter="coming-soon"]');
    if (soonChip) soonChip.hidden = !products.some(isSoon);
    const shoeChip = bar.querySelector('[data-filter="shoes"]');
    if (shoeChip) shoeChip.hidden = !products.some(p => p.category === "shoes");
    document.getElementById("products_grid")?.addEventListener("click", (e) => {
        const see = e.target.closest(".shelf_row_all");
        if (!see) return;
        const chip = bar.querySelector(`.filter_chip[data-filter="${see.dataset.see}"]`);
        if (chip) { chip.click(); bar.scrollIntoView({ behavior: "smooth", block: "start" }); }
    });
    bar.addEventListener("click", (e) => {
        const chip = e.target.closest(".filter_chip");
        if (!chip) return;
        bar.querySelectorAll(".filter_chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        loadProducts(chip.dataset.filter);
    });
}

// ========================================
// HELPERS
// ========================================
// Colour names come from the catalogue, but anything interpolated into markup
// gets escaped — cheap insurance against a stray quote breaking an attribute.
function esc(s) {
    return String(s == null ? "" : s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function slugify(s) {
    return (s || "").toLowerCase().replace(/[^\w]+/g, "-").replace(/^-|-$/g, "");
}

// Each product has a page at /store/<slug>/. tools/build-store.mjs uses the
// same rule, so keep the two in step; a product can pin its own `slug` in the
// catalogue to keep its address through a rename.
const productSlug = p => p.slug || slugify(p.name);
const productPath = p => `/store/${productSlug(p)}/`;
const productUrl  = p => `${window.location.origin}${productPath(p)}`;
// Same as pageTitle in tools/build-store.mjs: about 60 characters fit in search.
const productTitle = p => {
    const t = `${p.name} | Locked In Lx Lisbon`;
    return t.length <= 60 ? t : `${p.name} | Locked In Lx`;
};
let storeTitle = "";

// Euro after the figure, the way it is written in Portugal.
function formatPrice(value) {
    return `${Number.isInteger(value) ? value : value.toFixed(2)}€`;
}

// ---- status ----
// `status` is the single source of truth: "available" | "soldout" | "soon".
// It replaced a price string that doubled as a status ("SOLD OUT"), which meant
// the price field could not be used for schema, sorting or totals — and had
// already drifted out of step with the old isSoldOut flag on one product.
const STATUS_LABEL = { available: "", soldout: "Sold Out", soon: "Coming Soon" };

const isBuyable   = p => p && p.status === "available";
const isSoon      = p => p && p.status === "soon";
const isSoldOutP  = p => p && p.status === "soldout";

// Shows the price when one is known, otherwise the status. Sold-out items with
// a recorded price will show the price and the badge together.
function displayPrice(p) {
    if (!p) return "";
    if (p.priceEUR != null) return formatPrice(p.priceEUR);
    if (p.onRequest) return "On request";
    return STATUS_LABEL[p.status] || "";
}

// ---- quantity ----
// How many of a product (in one size) a single order can take: what Matrix
// says is left (product-stock.js), and never more than 10 at once.
const MAX_PER_ORDER = 10;
function stockLeft(p, option) {
    return typeof lxStockFor === "function" ? lxStockFor(p, option) : null;
}
function maxQty(p, option) {
    const left = stockLeft(p, option);
    return left == null ? MAX_PER_ORDER : Math.max(0, Math.min(MAX_PER_ORDER, left));
}
// "Only 2 left" once it is worth saying.
function leftLabel(left) {
    return left != null && left > 0 && left <= 5 ? `Only ${left} left` : "";
}

function qtyStepperHTML(title, max, left, unitPrice, enabled) {
    return `
        <div class="modal_variant_group modal_qty_group">
            <div class="modal_variant_header">
                <h4 class="inter-medium">${title}</h4>
            </div>
            <div class="qty_stepper" data-min="1" data-max="${max}" data-unit-price="${unitPrice ?? ""}">
                <button class="qty_btn minus" type="button" aria-label="Decrease quantity" disabled>−</button>
                <input class="qty_input" type="number" min="1" max="${max}" value="1" inputmode="numeric" aria-label="Quantity">
                <button class="qty_btn plus" type="button" aria-label="Increase quantity" ${enabled && max > 1 ? "" : "disabled"}>+</button>
            </div>
            <p class="qty_left" aria-live="polite">${leftLabel(left)}</p>
        </div>`;
}

// Keeps the stepper inside 1..max and the buttons honest about it.
function syncStepper(stepper, max) {
    if (!stepper) return;
    const input = stepper.querySelector(".qty_input");
    if (max != null) { stepper.dataset.max = String(max); input.max = String(max); }
    const hi = Math.max(1, parseInt(stepper.dataset.max, 10) || 1);
    const val = Math.max(1, Math.min(hi, parseInt(input.value, 10) || 1));
    input.value = val;
    stepper.querySelector(".qty_btn.minus").disabled = val <= 1;
    stepper.querySelector(".qty_btn.plus").disabled = val >= hi;
}

// ========================================
// MODAL STATE
// ========================================
let slideshowState = {
    interval: null,
    timeline: null,
    currentIndex: 0,
    total: 0,
    auto: true,
    openerElement: null
};

function clearSlideshow() {
    clearInterval(slideshowState.interval);
    if (slideshowState.timeline) clearTimeout(slideshowState.timeline);
    slideshowState.interval = null;
    slideshowState.timeline = null;
}

// ========================================
// FOCUS TRAP
// ========================================
function trapFocus(container) {
    const focusables = container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (!focusables.length) return () => {};
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    function handler(e) {
        if (e.key !== "Tab") return;
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }
    container.addEventListener("keydown", handler);
    return () => container.removeEventListener("keydown", handler);
}

// ========================================
// SLIDESHOW
// ========================================
const SLIDE_DURATION = 2400;

function gotoSlide(modal, index, { resumeAuto = false } = {}) {
    const imgs = modal.querySelectorAll(".modal_image_wrapper > img");
    const dots = modal.querySelectorAll(".slide_dot");
    if (!imgs.length) return;

    slideshowState.currentIndex = (index + imgs.length) % imgs.length;
    imgs.forEach((im, i) => im.classList.toggle("active", i === slideshowState.currentIndex));
    dots.forEach((d, i) => d.classList.toggle("active", i === slideshowState.currentIndex));
    modal.querySelectorAll(".modal_thumb").forEach((t, i) =>
        t.classList.toggle("active", i === slideshowState.currentIndex));

    if (resumeAuto && slideshowState.auto && imgs.length > 1) {
        startAutoSlideshow(modal);
    }
}

function startAutoSlideshow(modal) {
    clearSlideshow();
    const imgs = modal.querySelectorAll(".modal_image_wrapper > img");
    if (imgs.length <= 1) return;
    slideshowState.auto = true;
    slideshowState.interval = setInterval(() => {
        gotoSlide(modal, slideshowState.currentIndex + 1);
    }, SLIDE_DURATION);
}

function stopAutoSlideshow() {
    slideshowState.auto = false;
    clearSlideshow();
}

// ========================================
// OPEN / CLOSE MODAL
// ========================================
/* opts.initial: the visitor landed on this product's own page — nothing to
   push, and the name is the page's main heading.
   opts.fromHistory: Forward brought them back onto the product's entry.
   opts.swap: the Colour row switched to another colour of the same model —
   the sheet stays open and the address changes without a new Back step.
   opts.size: a size to keep picked, if the new colour has it in stock. */
function openProductModal(index, opener, opts = {}) {
    const modal = document.getElementById("product_modal");
    const product = products[index];
    if (!modal || !product) return;

    // Covers the paths that bypass the grid (related-product clicks, deep links).
    preloadProduct(product);

    if (opener) slideshowState.openerElement = opener;

    const isSoldOut = isSoldOutP(product);
    const isComingSoon = isSoon(product);
    const isAvailable = isBuyable(product);
    const isQuantity = (product.optionTitle || "").toLowerCase().includes("quantity");
    // Shoes on request: every size can be asked for, one pair per request,
    // and the sheet sends a request instead of an order.
    const onRequest = !!product.onRequest;
    const titleId = `modal_title_${slugify(product.name)}`;
    const unitPrice = product.priceEUR;

    // ---- IMAGES + SKELETON ----
    const imagesToLoad = (product.images || [product.image]).filter(Boolean);
    const imagesHTML = imagesToLoad.map((src, i) =>
        `<img src="${src}" alt="${product.name} — view ${i + 1}" class="${i === 0 ? "active" : ""}" draggable="false" loading="${i === 0 ? "eager" : "lazy"}" decoding="async">`
    ).join("");

    // ---- DOTS / ARROWS ----
    const hasMultiple = imagesToLoad.length > 1;
    const dotsHTML = hasMultiple
        ? `<div class="slide_dots" role="tablist" aria-label="Product images">${
            imagesToLoad.map((_, i) =>
                `<button class="slide_dot ${i === 0 ? "active" : ""}" data-slide="${i}" type="button" role="tab" aria-label="Show image ${i + 1}"></button>`
            ).join("")
          }</div>`
        : "";
    const arrowsHTML = hasMultiple
        ? `<button class="slide_arrow prev" type="button" aria-label="Previous image">‹</button>
           <button class="slide_arrow next" type="button" aria-label="Next image">›</button>`
        : "";

    // ---- COLOUR (optional second dimension) ----
    // Add or remove a colour by editing the `colors` array on the product in the
    // catalogue above — same style as events.js. Whatever is picked here rides
    // along on the WhatsApp message and the bag line automatically.
    let colorHTML = "";
    if (product.colors && product.colors.length) {
        const onlyOneColor = product.colors.length === 1;
        const swatches = product.colors.map(c =>
            `<button class="pill color_pill${onlyOneColor ? " active" : ""}" type="button"
                     data-color="${esc(c)}" ${!isAvailable ? "disabled" : ""}>
                <span class="color_dot" data-swatch="${esc(c.toLowerCase())}"></span>${esc(c)}
             </button>`
        ).join("");
        colorHTML = `
            <div class="modal_variant_group modal_color_group">
                <div class="modal_variant_header">
                    <h4 class="inter-medium">Colour</h4>
                </div>
                <div class="variant_pills color_pills">${swatches}</div>
            </div>`;
    }

    // ---- OTHER COLOURS (colorGroup) ----
    // Each colour of a model is its own product with its own card on the
    // shelf; inside the sheet they sit side by side as buttons, and tapping
    // one swaps the sheet over to that product.
    let siblingHTML = "";
    const family = product.colorGroup
        ? products.filter(p => p.colorGroup === product.colorGroup) : [];
    if (family.length > 1) {
        siblingHTML = `
            <div class="modal_variant_group modal_sibling_group">
                <div class="modal_variant_header">
                    <h4 class="inter-medium">Colour</h4>
                </div>
                <div class="sibling_pills" role="group" aria-label="Colour">${
                    family.map(p => {
                        const on = p === product;
                        const label = p.colorName || p.name;
                        return `<button class="pill sibling_pill${on ? " active" : ""}" type="button"
                                    data-sibling="${products.indexOf(p)}" aria-pressed="${on}"
                                    ${on ? "" : `aria-label="Show it in ${esc(label)}"`}>
                                <span class="color_dot" data-swatch="${esc(label.toLowerCase())}"></span>${esc(label)}
                            </button>`;
                    }).join("")
                }</div>
            </div>`;
    }

    // ---- VARIANT UI (pills OR quantity stepper) ----
    const outOptions = new Set(product.unavailable || []);
    const sizeChoices = (product.options || []).filter(o => !outOptions.has(o));
    let variantsHTML = "";
    if (product.options && product.options.length > 0) {
        if (isQuantity) {
            variantsHTML = isAvailable
                ? qtyStepperHTML(product.optionTitle || "Quantity", maxQty(product), stockLeft(product), unitPrice, true)
                : "";
        } else {
            // Sizes that are out stay on show, dimmed and disabled, so the range
            // is visible; if only one is left it comes pre-picked.
            const onlyOne = sizeChoices.length === 1;
            const pillsHTML = product.options.map(opt => {
                const out = outOptions.has(opt);
                // Out-of-stock sizes are aria-disabled rather than disabled: a
                // disabled button gets no hover or tap, and these have to say why.
                return `<button class="pill${onlyOne && !out ? " active" : ""}${out ? " is-out" : ""}" type="button"${!isAvailable ? " disabled" : ""}${out ? ` aria-disabled="true" aria-label="${opt}, out of stock" data-tip="Out of stock"` : ""}>${opt}</button>`;
            }).join("");
            variantsHTML = `
                <div class="modal_variant_group">
                    <div class="modal_variant_header">
                        <h4 class="inter-medium">${product.optionTitle || "Select Size"}</h4>
                        ${onRequest ? "" : `<button class="size_chart_link" type="button" aria-label="View size chart">View size chart ›</button>`}
                    </div>
                    <div class="variant_pills">${pillsHTML}</div>
                    <div class="size_chart_inline" hidden>${getSizeChartHTML(product)}</div>
                </div>
            `;
            // How many, up to what is left of the size picked (or, before a
            // pick, of the best-stocked size).
            if (isAvailable && !onRequest) {
                const picked = onlyOne ? sizeChoices[0] : null;
                const max = picked ? maxQty(product, picked) : Math.max(1, ...sizeChoices.map(o => maxQty(product, o)));
                variantsHTML += qtyStepperHTML("<strong>Quantity</strong>", max,
                    picked ? stockLeft(product, picked) : null, unitPrice, true);
            }
        }
    }

    // ---- CTA ----
    let ctaHTML;
    if (isComingSoon) {
        ctaHTML = `<button id="whatsapp_notify_btn" class="whatsapp_btn" type="button">Notify Me on WhatsApp</button>`;
    } else if (isSoldOut) {
        // Back Soon promises a nudge when it lands, so the sheet offers one.
        ctaHTML = `<button id="whatsapp_notify_btn" class="whatsapp_btn" type="button">Out of stock · Notify me</button>`;
    } else {
        // A quantity stepper already has a valid default of 1, and a product
        // offered in exactly one size (both Wilson balls, size 7) has nothing
        // to choose — gating the CTAs on either left the buy buttons dead at
        // 45% opacity with no obvious way to wake them.
        const needsSize  = !!product.options && !isQuantity && sizeChoices.length > 1;
        // (The quantity stepper always holds a valid number, so it never gates.)
        const needsColor = !!product.colors && product.colors.length > 1;
        const requiresPick = needsSize || needsColor;
        // Two paths on purpose: order this one thing now, or collect several and
        // send them as a single message from the bag.
        /* The reference's bar: a round bag button and one wide pill. Until every
           choice is made, the pill itself says what is missing — the job the
           separate hint line used to do, without adding a line above the bar. */
        const pickLabel = needsSize && needsColor ? "Pick a colour and size"
                        : needsColor ? "Pick a colour" : "Pick a size";
        ctaHTML = `<div class="modal_cta_row">
            <button id="add_to_bag_btn" class="bag_btn ${requiresPick ? "disabled" : ""}" type="button"
                    data-index="${products.indexOf(product)}" aria-label="Add to bag">
                <!-- The same bag the floating bag button uses, so it reads as
                     "the bag" on sight; the + says this puts something in it. -->
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                <span class="bag_plus" aria-hidden="true">+</span>
                <span class="bag_label">Add to bag</span>
                <!-- Swapped in for a moment after each add (desktop): the
                     label rises out and this rises in. The toast still
                     announces it to screen readers. -->
                <span class="bag_added" aria-hidden="true"><b class="bag_added_n">+1</b>Added</span>
            </button>
            <button id="whatsapp_order_btn" class="whatsapp_btn ${requiresPick ? "disabled" : ""}" type="button"
                    data-index="${products.indexOf(product)}" data-pick="${requiresPick ? pickLabel : ""}">
                <span class="cta_label">${requiresPick ? pickLabel : "Order on WhatsApp"}</span>
                <span class="cta_total" data-unit-price="${unitPrice ?? ""}"></span>
            </button>
        </div>`;
    }

    // A shoe on request: one wide button that sends the request.
    if (onRequest && isAvailable) {
        const needsSize = (product.options || []).length > 1;
        ctaHTML = `<div class="modal_cta_row">
            <button id="whatsapp_order_btn" class="whatsapp_btn is-request ${needsSize ? "disabled" : ""}" type="button"
                    data-index="${products.indexOf(product)}" data-go="Request on WhatsApp">
                <span class="cta_label">${needsSize ? "Pick a size" : "Request on WhatsApp"}</span>
            </button>
        </div>`;
    }

    // ---- BUILD ----
    // What sits where the reference has its rating. A true fact the buyer
    // wants, not a number nobody has given.
    const CATEGORY_LABEL = { socks: "Socks", balls: "Basketballs", apparel: "Apparel", accessories: "Accessories", shoes: "Shoes" };
    const catLabel = CATEGORY_LABEL[product.category] || "";
    const availability = isAvailable ? (onRequest ? "On request \u00b7 5\u201310 days" : "Express Delivery in Lisbon")
                       : isComingSoon ? "Coming soon" : "Sold out";
    // Basketballs don't carry the delivery line; their row reads "Basketballs |
    // In stock". A sold-out or coming-soon ball would still say so.
    const showAvailability = !(isAvailable && product.category === "balls");

    modal.innerHTML = `
        <div class="modal_content" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
            <!-- Pinned above the scroll, so the way out is always where the
                 thumb expects it. A back chevron on a phone, a cross on desktop. -->
            <div class="modal_topbar">
                <button class="close_modal" type="button" aria-label="Close">
                    <svg class="ic-back" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
                    <svg class="ic-close" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
                <span class="modal_topbar_title">Product Details</span>
                <span class="modal_topbar_crumb">Store <i aria-hidden="true">/</i> ${catLabel || "Gear"} <i aria-hidden="true">/</i> <b>${product.name}</b></span>
                <span class="modal_topbar_spacer" aria-hidden="true"></span>
            </div>

            <div class="modal_scroll">
            <div class="modal_image_wrapper tile-${product.tile || "photo"} ${isSoldOut ? "sold_out_img" : ""}" data-zoomable="true" data-cat="${product.category}">
                <div class="modal_image_skeleton"></div>
                ${imagesHTML}
                ${product.tag ? `<span class="product_badge">${product.tag}</span>` : ""}
                ${arrowsHTML}
                ${dotsHTML}
                <button class="lightbox_trigger" type="button" aria-label="Open fullscreen view">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>
                </button>
            </div>

            ${hasMultiple ? `<div class="modal_thumbs" role="tablist" aria-label="Product images">${
                imagesToLoad.map((src, i) =>
                    `<button class="modal_thumb${i === 0 ? " active" : ""}" type="button" data-slide="${i}" aria-label="Show image ${i + 1}"><img src="${src}" alt="${product.name} — view ${i + 1}" loading="lazy" decoding="async"></button>`
                ).join("")}</div>` : ""}

            <div class="modal_details">
                <div class="modal_headrow">
                    <${opts.initial ? "h1" : "h2"} id="${titleId}" class="modal_title">${product.name}</${opts.initial ? "h1" : "h2"}>
                    <div class="modal_price">${displayPrice(product)}</div>
                </div>
                <div class="modal_meta">
                    ${catLabel ? `<span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12V4h8l9 9-8 8z"/><circle cx="7.5" cy="8" r="1.4"/></svg>${catLabel}</span>${showAvailability ? `<i aria-hidden="true">|</i>` : ""}` : ""}
                    ${showAvailability ? `<span class="${isAvailable ? "" : "is-off"}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h11v9H3z"/><path d="M14 9.5h3.6L21 13v2.5h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg>${availability}</span>` : ""}
                    ${isAvailable && !onRequest ? `<i aria-hidden="true" class="meta_sep_stock">|</i><span class="meta_stock">In stock</span>` : ""}
                </div>

                <div class="modal_section">
                    <h3 class="modal_section_title">Details</h3>
                    ${product.lead ? `<p class="modal_lead">${product.lead}</p>` : ""}
                    <p class="modal_description">${product.description || "Premium gear for elite performance."}</p>
                </div>

                ${onRequest ? `<div class="modal_section modal_request">
                    <h3 class="modal_section_title">How it works</h3>
                    <ol class="request_steps">
                        <li><span><b>Pick your size</b> and send the request on WhatsApp.</span></li>
                        <li><span><b>We confirm the price and the date</b>, usually 5\u201310 days.</span></li>
                        <li><span><b>Pay to place the order</b>, by MB WAY or bank transfer.</span></li>
                        <li><span><b>Try them on at a Saturday run</b>, or get them delivered.</span></li>
                    </ol>
                </div>` : ""}

                ${siblingHTML}

                <div class="modal_options">
                    ${colorHTML}
                    ${variantsHTML}
                </div>

                <!-- Desktop only: the facts a phone screen has no room for. All
                     of them already stated elsewhere on the site — nothing new
                     is promised here. -->
                ${onRequest ? `<ul class="modal_facts">
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span><b>Ordered for you</b>In 5\u201310 days</span></li>
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a15 15 0 0 0 0 18M12 3a15 15 0 0 1 0 18M3.5 9h17M3.5 15h17"/></svg><span><b>Try them at a run</b>Collect at a Saturday game</span></li>
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span><b>Price confirmed first</b>On WhatsApp, before you pay</span></li>
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12.5a8.3 8.3 0 0 1-12.2 7.3L3 21l1.3-4.6A8.3 8.3 0 1 1 20 12.5z"/></svg><span><b>No online payment</b>MB WAY or bank transfer</span></li>
                </ul>` : `                <ul class="modal_facts">
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h11v9H3z"/><path d="M14 9.5h3.6L21 13v2.5h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg><span><b>Express delivery</b>Free anywhere in Lisbon</span></li>
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a15 15 0 0 0 0 18M12 3a15 15 0 0 1 0 18M3.5 9h17M3.5 15h17"/></svg><span><b>Pick up at a run</b>Free, at your next game</span></li>
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/></svg><span><b>30-day returns</b>Just message us</span></li>
                    <li><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12.5a8.3 8.3 0 0 1-12.2 7.3L3 21l1.3-4.6A8.3 8.3 0 1 1 20 12.5z"/></svg><span><b>No online payment</b>Confirm on WhatsApp</span></li>
                </ul>`}
                ${(() => {
                    const pairs = pairsFor(product);
                    return pairs.length ? `<div class="modal_section modal_pairs">
                        <h3 class="modal_section_title">Pairs well with</h3>
                        <div class="pairs_list">${pairs.map(p => `<button class="pair_item" type="button" data-pair="${products.indexOf(p)}">
                            <span class="pair_img tile-${p.tile || "photo"}"><img src="${p.image}" alt="" loading="lazy" decoding="async"></span>
                            <span class="pair_text"><span class="pair_meta">${esc(productMeta(p))}</span><span class="pair_name">${esc(p.shelfName || p.name)}</span></span>
                            <span class="pair_price">${displayPrice(p)}</span>
                        </button>`).join("")}</div>
                    </div>` : "";
                })()}
                ${(() => {
                    const order = shelfOrder();
                    const at = order.indexOf(product);
                    if (at < 0 || order.length < 2) return "";
                    const prev = order[(at - 1 + order.length) % order.length];
                    const next = order[(at + 1) % order.length];
                    return `<nav class="modal_flip" aria-label="More products">
                        <button class="flip_btn" type="button" data-pair="${products.indexOf(prev)}"><span class="flip_dir">\u2190 Previous</span><span class="flip_name">${esc(prev.name)}</span></button>
                        <button class="flip_btn flip_next" type="button" data-pair="${products.indexOf(next)}"><span class="flip_dir">Next \u2192</span><span class="flip_name">${esc(next.name)}</span></button>
                    </nav>`;
                })()}
                ${product.sku ? `<p class="modal_sku">SKU <span>${esc(product.sku)}</span></p>` : ""}
            </div>
            </div><!-- /.modal_scroll -->

            <!-- Pinned: the sheet exists to sell this, so the action never scrolls away. -->
            <div class="modal_footer">
                <div class="whatsapp_container">
                    ${ctaHTML}
                </div>
            </div>
        </div>

        <!-- LIGHTBOX -->
        <div class="lightbox" id="image_lightbox" aria-hidden="true">
            <button class="lightbox_close" type="button" aria-label="Close fullscreen">&times;</button>
            <img class="lightbox_img" src="" alt="${product.name}">
        </div>
    `;

    /* Opening a product is a step the Back button should undo. Without this
       entry, Back on a phone — or the iOS edge swipe, which is how most people
       leave anything — skipped straight past the sheet and out of the store.
       Pushed before the scroll lock, so the entry remembers the real scroll
       position rather than the locked one. */
    /* The entry carries the product's own address, so the bar shows a link
       that can be shared or reloaded straight back onto this product. */
    if (opts.swap) {
        try {
            history.replaceState({ lxModal: true, lxSlug: productSlug(product) }, "", product.onRequest ? location.pathname + location.search : productPath(product));
        } catch (e) {}
    } else if (opts.initial) {
        pageProductOpen = true;
    } else if (opts.fromHistory) {
        modalHistoryPushed = true;
    } else if (!modalHistoryPushed) {
        try {
            history.pushState({ lxModal: true, lxSlug: productSlug(product) }, "", product.onRequest ? location.pathname + location.search : productPath(product));
            modalHistoryPushed = true;
        } catch (e) {}
    }
    document.title = productTitle(product);
    /* The skeleton is a loading placeholder, not a backdrop. It was never
       taken away, so it sat behind every photo running its shimmer forever,
       and a transparent cut-out showed it through — the black socks, tagged
       for a white card like their shelf tile, opened on near-black. */
    const skeleton = modal.querySelector(".modal_image_skeleton");
    const firstImg = modal.querySelector(".modal_image_wrapper img");
    if (skeleton) {
        if (!firstImg || (firstImg.complete && firstImg.naturalWidth)) skeleton.remove();
        else {
            const drop = () => skeleton.remove();
            firstImg.addEventListener("load", drop, { once: true });
            firstImg.addEventListener("error", drop, { once: true });
        }
    }

    modal.dataset.productIndex = String(index);
    modal.classList.add("active");
    if (window.LXScrollLock) LXScrollLock.lock("productModal");

    // ---- INIT SLIDESHOW STATE ----
    slideshowState.currentIndex = 0;
    slideshowState.total = imagesToLoad.length;
    slideshowState.auto = hasMultiple;
    if (hasMultiple) startAutoSlideshow(modal);

    // ---- INIT QUANTITY STEPPER TOTAL ----
    updateQuantityTotal(modal);

    // ---- SWIPE GESTURES (mobile) ----
    initSwipe(modal);

    // ---- FOCUS TRAP + INITIAL FOCUS ----
    if (slideshowState._releaseFocusTrap) slideshowState._releaseFocusTrap();
    const content = modal.querySelector(".modal_content");
    slideshowState._releaseFocusTrap = trapFocus(content);
    if (content) content.scrollTop = 0;  // always start at the image
    const firstFocusable = modal.querySelector(".close_modal");
    if (firstFocusable) firstFocusable.focus({ preventScroll: true });

    // Switched colour: keep the size they had picked, if this colour has it.
    if (opts.size) {
        const same = [...modal.querySelectorAll(".variant_pills:not(.color_pills) .pill")]
            .find(p => p.innerText.trim() === opts.size && !p.classList.contains("is-out") && !p.disabled);
        if (same && !same.classList.contains("active")) same.click();
    }
    if (opts.swap) {
        const pill = modal.querySelector(".sibling_pill.active");
        if (pill) pill.focus({ preventScroll: true });
    }
}

let modalHistoryPushed = false;
let pageProductOpen = false;

/* fromHistory: true when Back closed it, so the entry is already gone. Any
   other way out (×, backdrop, Esc, swipe) has to consume that entry itself,
   or the next Back press would appear to do nothing. */
function closeProductModal(fromHistory) {
    const modal = document.getElementById("product_modal");
    if (!modal || !modal.classList.contains("active")) return;
    modal.classList.remove("active");
    if (modalHistoryPushed) {
        modalHistoryPushed = false;
        if (fromHistory !== true) { try { history.back(); } catch (e) {} }
    } else if (pageProductOpen) {
        // Arrived on the product's page: closing it leaves them in the store.
        try { history.replaceState(null, "", "/merch.html"); } catch (e) {}
    }
    pageProductOpen = false;
    if (storeTitle) document.title = storeTitle;
    // A drag-to-dismiss leaves inline transforms behind; clear them so the
    // next open slides up from the stylesheet's position, not from wherever
    // the finger let go.
    const sheet = modal.querySelector(".modal_content");
    if (sheet) { sheet.style.transform = ""; sheet.style.transition = ""; }
    modal.style.removeProperty("--lx-drag");
    if (window.LXScrollLock) LXScrollLock.release("productModal");
    clearSlideshow();
    if (slideshowState._releaseFocusTrap) {
        slideshowState._releaseFocusTrap();
        slideshowState._releaseFocusTrap = null;
    }
    // Blur any lingering focus on the opener card so the gold ring doesn't stick
    if (slideshowState.openerElement && typeof slideshowState.openerElement.blur === "function") {
        slideshowState.openerElement.blur();
    }
    slideshowState.openerElement = null;
    if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
    }
}

// ========================================
// QUANTITY STEPPER TOTAL
// ========================================
function updateQuantityTotal(modal) {
    const stepper = modal.querySelector(".qty_stepper");
    const totalEl = modal.querySelector(".cta_total");
    if (!totalEl) return;
    const unit = parseFloat(totalEl.dataset.unitPrice);
    if (!unit) { totalEl.textContent = ""; return; }
    const qty = stepper ? (parseInt(stepper.querySelector(".qty_input").value, 10) || 1) : 1;
    if (qty > 1) {
        totalEl.textContent = ` — ${formatPrice(unit * qty)}`;
    } else {
        totalEl.textContent = "";
    }
}

// ========================================
// SWIPE GESTURES (mobile slideshow + dismiss)
// ========================================
/*
 * One gesture surface, two jobs. Sideways changes the photo; downwards, on a
 * phone, when the sheet is scrolled to the top, pulls the whole sheet down to
 * close it — which is what the grab handle has always promised and never did.
 *
 * The axis is decided once, after the finger has moved 8px, and then held, so
 * a slightly diagonal swipe through the photos cannot turn into a dismiss
 * halfway through. A downward drag on a sheet that is scrolled into its
 * details is left to scroll; it only becomes a dismiss from the top.
 */
function initSwipe(modal) {
    const wrapper = modal.querySelector(".modal_image_wrapper");
    const topbar = modal.querySelector(".modal_topbar");
    const sheet = modal.querySelector(".modal_content");
    const scroller = modal.querySelector(".modal_scroll");
    if (!wrapper || !sheet) return;
    const isSheet = () => window.matchMedia("(max-width: 640px)").matches;

    // Two places take a drag: the photo (sideways = next photo, down = close,
    // but only from the top of the scroll) and the bar with the handle, which
    // never scrolls — so pulling it down always closes the sheet.
    let startX = 0, startY = 0, startT = 0, dx = 0, dy = 0, axis = null, live = false, fromPhoto = false;

    const start = (e, photo) => {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startT = Date.now();
        dx = dy = 0; axis = null; live = true; fromPhoto = photo;
    };

    // Not passive: once a drag is a dismiss, the page's own pull-to-bounce has
    // to be cancelled or iOS fights the sheet for the same finger.
    const move = (e) => {
        if (!live) return;
        dx = e.touches[0].clientX - startX;
        dy = e.touches[0].clientY - startY;
        if (!axis) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            if (Math.abs(dx) > Math.abs(dy)) axis = "x";
            else if (dy > 0 && isSheet() && (!fromPhoto || !scroller || scroller.scrollTop <= 0)) axis = "dismiss";
            else axis = "scroll";
        }
        if (axis === "dismiss") {
            e.preventDefault();
            const pull = Math.max(0, dy);
            sheet.style.transition = "none";
            sheet.style.transform = `translateY(${pull}px)`;
            // The backdrop lifts as the sheet goes, so it reads as leaving.
            modal.style.setProperty("--lx-drag", Math.min(1, pull / 320).toFixed(3));
        }
    };

    const finish = () => {
        if (!live) return;
        live = false;
        if (axis === "x" && fromPhoto && Math.abs(dx) > 50) {
            stopAutoSlideshow();
            gotoSlide(modal, slideshowState.currentIndex + (dx < 0 ? 1 : -1));
        } else if (axis === "dismiss") {
            const speed = dy / Math.max(1, Date.now() - startT);   // px per ms
            // Far enough, or a quick flick: either reads as "go away".
            if (dy > 110 || (dy > 36 && speed > 0.55)) {
                sheet.style.transition = "transform 0.24s cubic-bezier(0.33, 1, 0.68, 1)";
                sheet.style.transform = "translateY(105%)";
                setTimeout(() => closeProductModal(), 200);
            } else {
                sheet.style.transition = "transform 0.42s cubic-bezier(0.34, 1.3, 0.44, 1)";
                sheet.style.transform = "";
                modal.style.removeProperty("--lx-drag");
                setTimeout(() => { sheet.style.transition = ""; }, 440);
            }
        }
        axis = null; dx = dy = 0;
    };

    [[wrapper, true], [topbar, false]].forEach(([el, photo]) => {
        if (!el) return;
        el.addEventListener("touchstart", (e) => start(e, photo), { passive: true });
        el.addEventListener("touchmove", move, { passive: false });
        el.addEventListener("touchend", finish);
        el.addEventListener("touchcancel", finish);
    });
}

// ========================================
// SIZE CHART
// ========================================
function getSizeChartHTML(product) {
    const cat = product.category;
    if (cat === "socks") {
        return `
            <table class="size_chart_table">
                <thead><tr><th>EU Size</th><th>UK</th><th>US</th></tr></thead>
                <tbody>
                    <tr><td>34 – 38</td><td>2 – 5</td><td>3 – 6</td></tr>
                    <tr><td>38 – 42</td><td>5 – 8</td><td>6 – 9</td></tr>
                    <tr><td>42 – 45</td><td>8 – 10.5</td><td>9 – 11.5</td></tr>
                    <tr><td>46 – 49</td><td>11 – 13</td><td>12 – 14</td></tr>
                </tbody>
            </table>`;
    }
    // apparel default
    return `
        <table class="size_chart_table">
            <thead><tr><th>Size</th><th>Chest (cm)</th><th>Length (cm)</th></tr></thead>
            <tbody>
                <tr><td>S</td><td>92 – 96</td><td>68</td></tr>
                <tr><td>M</td><td>97 – 102</td><td>70</td></tr>
                <tr><td>L</td><td>103 – 108</td><td>72</td></tr>
                <tr><td>XL</td><td>109 – 114</td><td>74</td></tr>
            </tbody>
        </table>`;
}

// ========================================
// LIGHTBOX
// ========================================
function openLightbox(src, alt) {
    const lightbox = document.getElementById("image_lightbox");
    if (!lightbox) return;
    const img = lightbox.querySelector(".lightbox_img");
    img.src = src;
    img.alt = alt || "";
    lightbox.setAttribute("aria-hidden", "false");
    lightbox.classList.add("visible");
}

function closeLightbox() {
    const lightbox = document.getElementById("image_lightbox");
    if (!lightbox) return;
    lightbox.classList.remove("visible");
    lightbox.setAttribute("aria-hidden", "true");
}

// Enables the CTAs only once every pill group in the sheet has a selection.
/*
 * Both buttons are off until every choice is made — and the sheet says which
 * choice is still missing.
 *
 * It used to just grey them out. Two buttons went dead at once, in two
 * different ways, with nothing to read: the only way to find out why was to
 * click one and watch the size row flinch. Naming the missing thing is the
 * whole fix; the styling below only stops the dead state looking like a
 * rendering fault.
 */
function refreshCtaGate(modal) {
    const missing = [];
    modal.querySelectorAll(".variant_pills").forEach(g => {
        if (g.querySelector(".pill.active")) return;
        missing.push(g.classList.contains("color_pills") ? "colour" : "size");
    });

    const ready = missing.length === 0;
    ["whatsapp_order_btn", "add_to_bag_btn"].forEach(id => {
        const btn = document.getElementById(id);
        if (!btn) return;
        btn.classList.toggle("disabled", !ready);
        btn.setAttribute("aria-disabled", String(!ready));
    });

    // The pill says what is missing until nothing is: "Pick a colour and
    // size", then "Pick a size", then the action itself.
    const label = modal.querySelector("#whatsapp_order_btn .cta_label");
    if (label) {
        const go = modal.querySelector("#whatsapp_order_btn").dataset.go || "Order on WhatsApp";
        label.textContent = ready ? go : "Pick " + (missing.length === 2
            ? "a colour and size"
            : "a " + missing[0]);
    }
}

/* The photo for the colour that was picked, if that colour has its own. */
function imageFor(product, color) {
    return (color && product.colorImages && product.colorImages[color]) || product.image;
}

/* The button answers the click itself: "Add to bag" rises out, "+1 Added"
   rises in, then the label comes back. Clicking again mid-way restarts it
   with the new count rather than queueing a second run. */
function celebrateAdd(btn, qty) {
    const n = btn.querySelector(".bag_added_n");
    if (n) n.textContent = "+" + qty;
    clearTimeout(btn._addedTimer);
    btn.classList.remove("is-added", "is-leaving");
    void btn.offsetWidth;
    btn.classList.add("is-added");
    btn._addedTimer = setTimeout(() => {
        btn.classList.replace("is-added", "is-leaving");
        btn._addedTimer = setTimeout(() => btn.classList.remove("is-leaving"), 650);
    }, 1600);
}

// ========================================
// MAIN MODAL CONTROLLER
// ========================================
function initModal() {
    const modal = document.getElementById("product_modal");
    const container = document.getElementById("products_grid");
    if (!modal || !container) return;

    // Open from either shelf — the main grid or the "Back Soon" rail.
    const openFromCard = (e) => {
        const card = e.target.closest(".products_box");
        if (!card) return;
        // Cmd/Ctrl/Shift-click opens the product's page in a new tab or window.
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        const index = parseInt(card.getAttribute("data-product-index"), 10);
        openProductModal(index, card);
    };
    container.addEventListener("click", openFromCard);
    document.getElementById("products_unavailable_grid")
        ?.addEventListener("click", openFromCard);

    // The white strip behind Safari's address bar (css/statusbar.css) lies
    // over the bottom of the backdrop while the sheet is open, so a tap on it
    // is a tap on the backdrop.
    document.querySelector(".lx-chin")?.addEventListener("click", () => {
        if (modal.classList.contains("active")) closeProductModal();
    });

    // All modal interactions are delegated here
    modal.addEventListener("click", (e) => {
        // CLOSE (backdrop or X)
        if (e.target === modal || e.target.closest(".close_modal")) {
            closeProductModal();
            return;
        }

        // LIGHTBOX TRIGGER
        const lightboxBtn = e.target.closest(".lightbox_trigger");
        if (lightboxBtn) {
            const wrapper = modal.querySelector(".modal_image_wrapper");
            const activeImg = wrapper.querySelector("img.active") || wrapper.querySelector("img");
            if (activeImg) openLightbox(activeImg.src, activeImg.alt);
            return;
        }

        // LIGHTBOX CLOSE (clicking the lightbox)
        const lightbox = e.target.closest("#image_lightbox");
        if (lightbox && (e.target === lightbox || e.target.closest(".lightbox_close"))) {
            closeLightbox();
            return;
        }

        // SLIDESHOW: arrow nav
        const thumb = e.target.closest(".modal_thumb");
        if (thumb) {
            stopAutoSlideshow();
            gotoSlide(modal, Number(thumb.dataset.slide));
            return;
        }

        const arrow = e.target.closest(".slide_arrow");
        if (arrow) {
            stopAutoSlideshow();
            gotoSlide(modal, slideshowState.currentIndex + (arrow.classList.contains("next") ? 1 : -1));
            return;
        }

        // SLIDESHOW: dot nav
        const dot = e.target.closest(".slide_dot");
        if (dot) {
            stopAutoSlideshow();
            gotoSlide(modal, parseInt(dot.dataset.slide, 10));
            return;
        }

        // SIZE CHART link
        if (e.target.closest(".size_chart_link")) {
            const inline = modal.querySelector(".size_chart_inline");
            const link = modal.querySelector(".size_chart_link");
            if (inline) {
                const willOpen = inline.hasAttribute("hidden");
                inline.toggleAttribute("hidden");
                link.textContent = willOpen ? "Hide size chart ›" : "View size chart ›";
            }
            return;
        }

        // PAIRS WELL WITH, PREVIOUS / NEXT: the sheet swaps to that product,
        // like the Colour row, and starts again at the top.
        const pairBtn = e.target.closest("[data-pair]");
        if (pairBtn) {
            openProductModal(Number(pairBtn.dataset.pair), slideshowState.openerElement, { swap: true });
            modal.querySelector(".modal_scroll")?.scrollTo({ top: 0 });
            return;
        }

        // OTHER COLOUR of the same model: swap the sheet over to it.
        const sibling = e.target.closest(".sibling_pill");
        if (sibling) {
            if (sibling.classList.contains("active")) return;
            const picked = modal.querySelector(".variant_pills:not(.color_pills) .pill.active");
            openProductModal(Number(sibling.dataset.sibling), slideshowState.openerElement, {
                swap: true,
                size: picked ? picked.innerText.trim() : ""
            });
            return;
        }

        // SIZE / COLOUR PILL select — closest(), because a tap on a colour
        // swatch lands on the dot inside the pill, not on the pill itself.
        const pill = e.target.closest(".variant_pills .pill");
        if (pill) {
            if (pill.disabled) return;
            if (pill.classList.contains("is-out")) {
                // A phone has no hover, so a tap shows the label for a moment.
                pill.classList.add("tip-on");
                clearTimeout(pill._tipTimer);
                pill._tipTimer = setTimeout(() => pill.classList.remove("tip-on"), 1600);
                return;
            }
            const pillContainer = pill.closest(".variant_pills");
            pillContainer.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
            pill.classList.add("active");
            // A colour with its own photo brings that photo to the front.
            const shown = products[Number(modal.dataset.productIndex)];
            const colorSrc = pill.dataset.color && shown && shown.colorImages && shown.colorImages[pill.dataset.color];
            if (colorSrc) {
                const slide = [...modal.querySelectorAll(".modal_image_wrapper img")].findIndex(img => img.getAttribute("src") === colorSrc);
                if (slide >= 0) { stopAutoSlideshow(); gotoSlide(modal, slide); }
            }
            // A size has its own stock, so the stepper follows it.
            if (shown && !pill.dataset.color) {
                const size = pill.innerText.trim();
                syncStepper(modal.querySelector(".qty_stepper"), maxQty(shown, size));
                const hint = modal.querySelector(".qty_left");
                if (hint) hint.textContent = leftLabel(stockLeft(shown, size));
                updateQuantityTotal(modal);
            }
            // Two dimensions now: picking a colour must not unlock the CTAs
            // while the size is still unchosen, and vice versa.
            refreshCtaGate(modal);
            return;
        }

        // QUANTITY STEPPER
        const qtyBtn = e.target.closest(".qty_btn");
        if (qtyBtn) {
            const stepper = qtyBtn.closest(".qty_stepper");
            const input = stepper.querySelector(".qty_input");
            const min = parseInt(stepper.dataset.min, 10) || 1;
            const max = parseInt(stepper.dataset.max, 10) || 99;
            let val = parseInt(input.value, 10) || min;
            val += qtyBtn.classList.contains("plus") ? 1 : -1;
            val = Math.max(min, Math.min(max, val));
            input.value = val;
            syncStepper(stepper);
            updateQuantityTotal(modal);
            return;
        }

        // WHATSAPP ORDER
        // ---- ADD TO BAG ----
        const bagBtn = e.target.closest("#add_to_bag_btn");
        if (bagBtn) {
            if (bagBtn.classList.contains("disabled")) {
                const variantGroup = modal.querySelector(".modal_variant_group");
                if (variantGroup) {
                    variantGroup.classList.add("needs-attention");
                    variantGroup.scrollIntoView({ behavior: "smooth", block: "center" });
                    setTimeout(() => variantGroup.classList.remove("needs-attention"), 1400);
                }
                return;
            }
            const product = products[Number(bagBtn.dataset.index)];
            if (!product || typeof LXBag === "undefined") return;
            const colorPill  = modal.querySelector(".color_pills .pill.active");
            const activePill = modal.querySelector(".variant_pills:not(.color_pills) .pill.active");
            const qtyInput = modal.querySelector(".qty_input");
            // Colour + size together identify the line, so black 42-46 and
            // white 42-46 stay separate rows in the bag.
            const parts = [];
            if (colorPill) parts.push(colorPill.dataset.color);
            if (activePill) parts.push(activePill.innerText.trim());
            const qty = qtyInput ? (parseInt(qtyInput.value, 10) || 1) : 1;
            // The bag holds no more than is left, so it may take fewer.
            const added = LXBag.add({
                name: product.name,
                sku: product.sku || "",
                option: parts.join(" · "),
                price: product.priceEUR,
                qty,
                image: imageFor(product, colorPill && colorPill.dataset.color)
            });
            if (added > 0) celebrateAdd(bagBtn, added);
            return;
        }

        const waBtn = e.target.closest("#whatsapp_order_btn");
        if (waBtn) {
            if (waBtn.classList.contains("disabled")) {
                // Highlight the variant group instead of shaking the button
                const variantGroup = modal.querySelector(".modal_variant_group");
                if (variantGroup) {
                    variantGroup.classList.add("needs-attention");
                    variantGroup.scrollIntoView({ behavior: "smooth", block: "center" });
                    setTimeout(() => variantGroup.classList.remove("needs-attention"), 1400);
                }
                return;
            }
            const colorPill  = modal.querySelector(".color_pills .pill.active");
            const activePill = modal.querySelector(".variant_pills:not(.color_pills) .pill.active");
            const qtyInput = modal.querySelector(".qty_input");
            const product = products[Number(waBtn.dataset.index)];

            // A shoe on request: ask for it; the price and date come back in the chat.
            if (product && product.onRequest) {
                const size = activePill ? activePill.innerText.trim() : "";
                const price = product.priceEUR != null ? ` (${formatPrice(product.priceEUR)} on the site)` : "";
                const text = `Hi Locked In! I'd like to request the ${product.name}${size ? `, size EU ${size}` : ""}${price}.` +
                    `\n\nCan you confirm the price and when they'd arrive?`;
                window.open(`https://wa.me/351911861637?text=${encodeURIComponent(text)}`, "_blank");
                return;
            }

            // Same composer as the bag, so one product and five products arrive
            // in the chat looking identical — header, reference, order slip.
            // Only the choices differ, and they are picked exactly the way the
            // Add to Bag branch picks them so the two can never disagree.
            if (product && typeof LXBag !== "undefined" && LXBag.sendOrder) {
                const parts = [];
                if (colorPill) parts.push(colorPill.dataset.color);
                if (activePill) parts.push(activePill.innerText.trim());
                LXBag.sendOrder([{
                    name: product.name,
                    sku: product.sku || "",
                    option: parts.join(" · "),
                    price: product.priceEUR,
                    qty: qtyInput ? (parseInt(qtyInput.value, 10) || 1) : 1
                }]);
                return;
            }

            // Fallback for the one case the composer cannot cover: bag.js
            // missing. Better a clumsy message than a dead button.
            const selected = activePill ? activePill.innerText : "";
            const qty = qtyInput ? parseInt(qtyInput.value, 10) : null;
            const productName = modal.querySelector(".modal_title").innerText;
            const productPrice = modal.querySelector(".modal_price").innerText;
            const url = productUrl(products[Number(modal.dataset.productIndex)]);

            let extras = "";
            if (colorPill) extras += ` — Colour: ${colorPill.dataset.color}`;
            if (selected) extras += ` — Size: ${selected}`;
            if (qty && qty > 1) extras += ` — Quantity: ${qty}`;

            const phoneNumber = "351911861637";
            const textMessage = `Hello! I'd like to order ${productName} (${productPrice})${extras}.\n\nProduct: ${url}`;
            window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(textMessage)}`, "_blank");
            return;
        }

        // WHATSAPP NOTIFY (coming soon)
        const notifyBtn = e.target.closest("#whatsapp_notify_btn");
        if (notifyBtn) {
            const productName = modal.querySelector(".modal_title").innerText;
            const url = productUrl(products[Number(modal.dataset.productIndex)]);
            const phoneNumber = "351911861637";
            const textMessage = `Hi! Please notify me when "${productName}" is back in stock.\n\nProduct: ${url}`;
            window.open(`https://wa.me/${phoneNumber}?text=${encodeURIComponent(textMessage)}`, "_blank");
            return;
        }
    });

    // Quantity input direct change
    modal.addEventListener("input", (e) => {
        if (e.target.classList.contains("qty_input")) {
            const stepper = e.target.closest(".qty_stepper");
            const min = parseInt(stepper.dataset.min, 10) || 1;
            const max = parseInt(stepper.dataset.max, 10) || 99;
            let val = parseInt(e.target.value, 10);
            if (isNaN(val)) val = min;
            val = Math.max(min, Math.min(max, val));
            e.target.value = val;
            syncStepper(stepper);
            updateQuantityTotal(modal);
        }
    });

    window.addEventListener("popstate", (e) => {
        if (modal.classList.contains("active")) { closeProductModal(true); return; }
        modalHistoryPushed = false;
        const slug = e.state && e.state.lxSlug;
        const index = slug ? products.findIndex(p => productSlug(p) === slug) : -1;
        if (index >= 0) openProductModal(index, null, { fromHistory: true });
    });

    // Global keys
    document.addEventListener("keydown", (e) => {
        if (!modal.classList.contains("active")) return;

        // Lightbox open? Esc closes it
        const lightbox = document.getElementById("image_lightbox");
        if (lightbox && lightbox.classList.contains("visible")) {
            if (e.key === "Escape") {
                closeLightbox();
                e.stopPropagation();
            }
            return;
        }

        if (e.key === "Escape") {
            closeProductModal();
        } else if (e.key === "ArrowLeft" && slideshowState.total > 1) {
            stopAutoSlideshow();
            gotoSlide(modal, slideshowState.currentIndex - 1);
        } else if (e.key === "ArrowRight" && slideshowState.total > 1) {
            stopAutoSlideshow();
            gotoSlide(modal, slideshowState.currentIndex + 1);
        }
    });
}

// On the store the shelf is the page. The cards need nothing beyond this file
// and the catalogue, so it is drawn as soon as this deferred script runs (the
// page is parsed by then) instead of waiting for bag.js and the scripts after
// it, and its photos start loading that much sooner. On a product's page the
// sheet comes first, and the shelf is drawn with it as before: drawn early,
// its photos landed and decoded just as the sheet opened, and held up the
// sheet's first frame by two seconds on a phone.
const drawShelfNow = !onProductPage && document.readyState !== "loading";
if (drawShelfNow) loadProducts("all");

document.addEventListener("DOMContentLoaded", () => {
    storeTitle = document.body.dataset.storeTitle || document.title;
    if (!drawShelfNow) loadProducts("all");
    initFilterBar();
    initModal();
    // On a product's own page (store/<slug>/) its sheet is open from the start.
    const pageSlug = document.body.dataset.productSlug;
    if (pageSlug) {
        const index = products.findIndex(p => productSlug(p) === pageSlug);
        if (index >= 0) openProductModal(index, null, { initial: true });
        else try { history.replaceState(null, "", "/merch.html"); } catch (e) {}
    }
    // Preload secondary images after a short delay so it doesn't compete with the LCP
    initPreloadOnIntent();
});
