/* =====================================================
   STORE CAROUSEL: "Head to toe"
   -----------------------------------------------------
   Fills #store_rail (merch.html, css/store-rail.css) with one of everything
   that can be bought, taken in turns from each category, so a visitor sees
   the whole range before the shelf sorts it into rows. It reads the
   catalogue and its stock, so nothing here needs editing when products
   change.
   It moves on by itself, one card at a time, while it is on screen, and
   stops for good the moment someone touches it.
   Needs product-catalog.js, product-stock.js and product-data.js first.
   ===================================================== */
(function () {
    "use strict";

    var rail = document.getElementById("store_rail");
    var track = document.getElementById("rail_track");
    if (!rail || !track || typeof products === "undefined") return;

    var TURNS = ["accessories", "apparel", "socks", "shoes", "balls"];   // head to toe, then the ball
    var MOST = 12;
    var HOLD = 3200;   // ms between moves
    var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // One of each colour family, then a card from each category in turn.
    var lanes = TURNS.map(function (c) {
        var seen = {};
        return products.filter(function (p) {
            var family = p.colorGroup || p.name;
            return p.category === c && isBuyable(p) && !p.placeholder && !seen[family] && (seen[family] = true);
        });
    });
    var picks = [];
    for (var i = 0; picks.length < MOST && lanes.some(function (l) { return l[i]; }); i++) {
        lanes.forEach(function (l) { if (l[i] && picks.length < MOST) picks.push(l[i]); });
    }
    if (picks.length < 4) { rail.hidden = true; return; }

    var cards = picks.map(function (p, n) {
        var card = buildProductCard(p, onProductPage ? Infinity : n);
        track.appendChild(card);
        return card;
    });

    // ---- where we are ----
    var count = rail.querySelector(".rail_count");
    var btns = [].slice.call(rail.querySelectorAll(".rail_btn"));
    function step() { return cards[1].offsetLeft - cards[0].offsetLeft; }
    function end() { return track.scrollWidth - track.clientWidth; }
    function atEnd() { return track.scrollLeft >= end() - 4; }
    function two(n) { return (n < 10 ? "0" : "") + n; }
    var raf = 0;
    function read() {
        raf = 0;
        var at = atEnd() ? cards.length : Math.min(cards.length, Math.round(track.scrollLeft / step()) + 1);
        count.textContent = two(at) + " / " + two(cards.length);
        btns[0].disabled = track.scrollLeft < 4;
        btns[1].disabled = atEnd();
    }
    track.addEventListener("scroll", function () { if (!raf) raf = requestAnimationFrame(read); }, { passive: true });
    window.addEventListener("resize", read);
    read();

    // Quick taps add up: each starts from where the last one is heading, not
    // from wherever the slide has got to.
    var goal = null, settle = 0;
    function arrived() { clearTimeout(settle); goal = null; }
    function slide(by) {
        goal = Math.max(0, Math.min(end(), (goal === null ? track.scrollLeft : goal) + by));
        track.scrollTo({ left: goal, behavior: reduced ? "auto" : "smooth" });
        clearTimeout(settle);
        settle = setTimeout(arrived, 1200);      // for browsers without scrollend
    }
    track.addEventListener("scrollend", arrived);

    // ---- moving on by itself, until someone takes over ----
    var touched = reduced, onScreen = false, hovered = false, timer = 0;
    var sheet = document.getElementById("product_modal");
    function plan() {
        clearTimeout(timer);
        if (touched || !onScreen) return;
        timer = setTimeout(function () {
            if (!hovered && !document.hidden && !(sheet && sheet.classList.contains("active"))) {
                slide(atEnd() ? -end() : step());
            }
            plan();
        }, HOLD);
    }
    function takeOver() { touched = true; clearTimeout(timer); }
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (e) { onScreen = e[0].isIntersecting; plan(); }, { threshold: 0.6 }).observe(rail);
    }
    rail.addEventListener("pointerenter", function () { hovered = true; });
    rail.addEventListener("pointerleave", function () { hovered = false; });
    rail.addEventListener("pointerdown", takeOver);
    rail.addEventListener("focusin", takeOver);
    track.addEventListener("wheel", function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) takeOver(); }, { passive: true });

    // ---- arrows: as many cards as fit, less one, so you keep your place ----
    btns.forEach(function (b) {
        b.addEventListener("click", function () {
            var fit = Math.max(1, Math.floor(track.clientWidth / step()) - 1);
            slide(Number(b.dataset.dir) * fit * step());
        });
    });

    // ---- a card opens its sheet, as on the shelf ----
    track.addEventListener("click", function (e) {
        var card = e.target.closest(".products_box");
        if (!card || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openProductModal(Number(card.dataset.productIndex), card);
    });
    function warm(e) {
        var card = e.target.closest && e.target.closest("[data-product-index]");
        if (card) preloadProduct(products[Number(card.dataset.productIndex)]);
    }
    track.addEventListener("pointerenter", warm, true);
    track.addEventListener("pointerdown", warm, true);
})();
