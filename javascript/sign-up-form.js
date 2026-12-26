document.addEventListener("DOMContentLoaded", () => {

    /* =========================================
       1. AUTO-FILL EVENT NAME
    ========================================= */
    const urlParams = new URLSearchParams(window.location.search);
    const eventName = urlParams.get("event") || "Private Run";
    const isWaitlist = urlParams.get("status") === "waitlist";
    const eventInput = document.getElementById("event-name");

    if(eventInput) eventInput.value = isWaitlist ? `${eventName} (Waitlist)` : eventName;

    /* =========================================
       1b. RUN SUMMARY CARD
       Looks the run up in the shared `events` array (events.js) so the
       date / time / venue / price never drift from the booking cards.
    ========================================= */
    let selectedRun = null;
    let isPastSelectedRun = false;
    let isFullRun = false;
    let lastSent = "";              // what the Sheet already has from this visit

    (function fillRunSummary(){
        if (typeof events === "undefined" || !document.getElementById("run-summary")) return;

        const idx = parseInt(urlParams.get("run"), 10);
        let run = Number.isInteger(idx) ? events[idx] : null;
        // Fall back to matching on title (e.g. an old link without ?run=)
        if (!run) run = events.find(e => e && e.title === eventName) || null;
        if (!run) return;                       // leave the neutral defaults in place
        selectedRun = run;
        if (typeof hasRegistered === "function" && hasRegistered(run)) setTimeout(showRegisteredBadge, 0);

        const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };

        set("rs-tag", run.type || "Pickup Game");
        set("rs-title", run.title);

        // Date chip — reuse the same parser the booking cards use
        const d = (typeof parseEventDate === "function") ? parseEventDate(run.date) : null;
        const dateEl = document.getElementById("rs-date");
        if (dateEl && d) {
            dateEl.querySelector(".rs-weekday").textContent = d.wk || "\u00A0";
            dateEl.querySelector(".rs-day").textContent = d.day;
            dateEl.querySelector(".rs-month").textContent = d.mon;
        }

        const timeEl = document.querySelector("#rs-time span");
        if (timeEl && run.time) timeEl.textContent = run.time;

        // Venue + map
        const loc = (run.location || "").trim();
        set("rs-loc-name", loc);
        const locLink = document.getElementById("rs-location");
        if (locLink) {
            if (run.map) locLink.href = run.map;
            else locLink.removeAttribute("target");
            locLink.setAttribute("aria-label", `View ${loc} on the map`);
        }
        const mapImg = document.getElementById("rs-map-img");
        if (mapImg) {
            mapImg.src = run.image || (typeof venueImage === "function" ? venueImage(loc) : mapImg.src);
            mapImg.alt = loc;
        }

        // Price + spots left. Same maths as the booking cards: the number in
        // events.js is the manual count, the Sheet adds the form sign-ups.
        set("rs-price", run.price || "\u2014");
        const total = run.spotsTotal || 0;
        const spotsEl = document.getElementById("rs-spots");

        function showSpots(tally) {
            if (!spotsEl) return;
            const shared = (tally && typeof runKey === "function")
                ? (Number(tally[runKey(run)]) || 0) : 0;
            const taken = Math.min(total, (run.spotsTaken || 0) + shared);
            const left  = Math.max(0, total - taken);
            spotsEl.textContent = total ? left : "\u2014";
            spotsEl.classList.toggle("is-full", total > 0 && left === 0);
            spotsEl.classList.toggle("is-low",  left > 0 && left <= 5);
            if (tally && !isWaitlist && !isPastSelectedRun && total > 0 && left === 0) closeFullRun();
        }

        // Reached from an old link or a tab left open: a full run follows the
        // same rule as its card on the home page.
        function closeFullRun() {
            if (isFullRun || lastSent) return;
            const waitlistOn = (typeof run.waitlist === "boolean") ? run.waitlist
                : (typeof SHOW_WAITLIST !== "undefined" && SHOW_WAITLIST);
            if (waitlistOn) {
                urlParams.set("status", "waitlist");
                window.location.replace(window.location.pathname + "?" + urlParams);
                return;
            }
            isFullRun = true;
            const btn = document.getElementById("generate-pdf");
            if (!btn) return;
            btn.innerText = "THIS RUN IS FULL";
            btn.disabled = true;
            btn.style.opacity = "0.55";
            btn.style.cursor = "default";
        }

        // A finished run reads its final number from events.js only, so an old
        // link can't add rows to the Sheet for a game that already happened.
        if (typeof isPastRun === "function" && isPastRun(run)) {
            showSpots(null);
            lockPastRun();
        } else {
            showSpots((typeof cachedSignupTally === "function") ? cachedSignupTally() : null);
            if (typeof fetchSignupTally === "function") fetchSignupTally().then(showSpots);
        }

        // Waitlist runs get a different step 2/3 wording
        if (isWaitlist) {
            const steps = document.querySelectorAll(".rs-step");
            if (steps[1]) steps[1].innerHTML = '<span class="rs-step-n">2</span> We add you to the waitlist';
            if (steps[2]) steps[2].innerHTML = '<span class="rs-step-n">3</span> Pay only if a spot opens';
        }
    })();

    /* =========================================
       2. GUEST COUNTER
    ========================================= */
    // Guests are split by what they're there for: only players take up a spot.
    const guests = { play: 0, watch: 0 };
    const totalEl = document.getElementById("guest-total");

    /** One name box per guest. Keeps whatever's already been typed. */
    function renderGuestNames() {
        const wrap = document.getElementById("guest-names");
        if (!wrap) return;

        const keep = {};
        wrap.querySelectorAll("input[data-gn]").forEach(i => { keep[i.dataset.gn] = i.value; });

        const group = (kind, label, n) => {
            if (!n) return "";
            let rows = "";
            for (let i = 1; i <= n; i++) {
                const id = kind + "-" + i;
                const val = (keep[id] || "").replace(/"/g, "&quot;");
                rows += `<div class="gn-row"><span class="gn-num">${i}</span>` +
                        `<input type="text" data-gn="${id}" value="${val}" ` +
                        `placeholder="Guest ${i} name" autocomplete="off"></div>`;
            }
            return `<div><p class="gn-group-label">${label}</p><div class="gn-group">${rows}</div></div>`;
        };

        const html = group("play", "Guests playing", guests.play) +
                     group("watch", "Guests watching", guests.watch);
        wrap.innerHTML = html;
        wrap.hidden = !html;
    }

    /** Names typed for one guest kind, blanks dropped. */
    function guestNames(kind) {
        return [...document.querySelectorAll(`input[data-gn^="${kind}-"]`)]
            .map(i => i.value.trim())
            .filter(Boolean);
    }

    function refreshGuests() {
        const play = document.getElementById("guest-play-count");
        const watch = document.getElementById("guest-watch-count");
        if (play)  play.textContent  = guests.play;
        if (watch) watch.textContent = guests.watch;
        renderGuestNames();
        const spots = 1 + guests.play;                 // the player themselves + playing guests
        if (totalEl) totalEl.innerHTML = `Spots needed: <strong>${spots}</strong>`;

        // Keep the amount due in step with the number of playing spots
        const amountEl = document.getElementById("pay-amount");
        if (amountEl && selectedRun) {
            const unit = parseFloat(String(selectedRun.price || "").replace(/[^\d.]/g, ""));
            if (Number.isFinite(unit)) {
                const total = unit * spots;
                amountEl.textContent = "\u20AC" + (Number.isInteger(total) ? total : total.toFixed(2));
            }
        }
    }

    function wireCounter(kind, plusId, minusId) {
        const plus = document.getElementById(plusId);
        const minus = document.getElementById(minusId);
        if (!plus || !minus) return;
        plus.addEventListener("click", () => {
            if (guests[kind] < 20) { guests[kind]++; refreshGuests(); }
        });
        minus.addEventListener("click", () => {
            if (guests[kind] > 0) { guests[kind]--; refreshGuests(); }
        });
    }

    wireCounter("play",  "guest-play-plus",  "guest-play-minus");
    wireCounter("watch", "guest-watch-plus", "guest-watch-minus");
    refreshGuests();

    /** This run is over - stop it accepting any more registrations. */
    function lockPastRun() {
        isPastSelectedRun = true;

        const tag = document.getElementById("rs-tag");
        if (tag) tag.textContent = "Completed";

        const steps = document.querySelector(".rs-steps");
        if (steps) steps.remove();

        const card = document.querySelector(".rs-inner");
        if (card && !card.querySelector(".rs-over")) {
            const el = document.createElement("div");
            el.className = "rs-registered rs-over";
            el.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>' +
                           "<span>This run has already been played</span>";
            card.insertBefore(el, card.firstChild);
        }

        const btn = document.getElementById("generate-pdf");
        if (btn) {
            btn.innerText = "THIS RUN IS OVER";
            btn.disabled = true;
            btn.style.opacity = "0.55";
            btn.style.cursor = "default";
        }
    }

    /** Swap the summary card into a confirmed state after sending. */
    function showRegisteredBadge() {
        const card = document.querySelector(".rs-inner");
        if (!card || card.querySelector(".rs-registered")) return;
        const el = document.createElement("div");
        el.className = "rs-registered";
        el.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' +
                       "<span>You\u2019re registered \u2014 confirm on WhatsApp</span>";
        card.insertBefore(el, card.firstChild);
    }

    /* ===== Copy the MB WAY number ===== */
    (function wireCopy(){
        const btn = document.getElementById("copy-mbway");
        if (!btn) return;
        btn.addEventListener("click", async () => {
            const value = btn.dataset.copy || "";
            const label = btn.querySelector("span");
            try {
                await navigator.clipboard.writeText(value);
            } catch (e) {
                // Older browsers / insecure origins
                const tmp = document.createElement("textarea");
                tmp.value = value; document.body.appendChild(tmp); tmp.select();
                try { document.execCommand("copy"); } catch (e2) {}
                tmp.remove();
            }
            btn.classList.add("copied");
            if (label) label.textContent = "Copied";
            setTimeout(() => {
                btn.classList.remove("copied");
                if (label) label.textContent = "Copy";
            }, 1800);
        });
    })();

    /* ===== Phone number =====
       Asked so a sign-up can be reached even if its WhatsApp message was never
       sent. Goes to the Sheet only. A waitlist request isn't logged there, so
       it isn't asked for one. docs/google-apps-script.gs has the same rule. */
    const phoneInput = document.getElementById("player-phone");
    if (isWaitlist) {
        const group = document.getElementById("phone-group");
        if (group) group.remove();
    }

    /** "912 345 678" or "+44 7700 900123" -> "+351912345678"; "" if it isn't a number. */
    function cleanPhone(raw) {
        let v = String(raw || "").replace(/[^\d+]/g, "").replace(/^00/, "+");
        if (/^9\d{8}$/.test(v)) v = "+351" + v;
        else if (/^3519\d{8}$/.test(v)) v = "+" + v;
        return /^\+[1-9]\d{7,14}$/.test(v) ? v : "";
    }

    function getSelectedAgeGroup() {
        const selected = document.querySelector('input[name="age_group"]:checked');
        return selected ? selected.value : null;
    }

    /* =========================================
       3. SEND REGISTRATION VIA WHATSAPP
    ========================================= */
    const generateBtn = document.getElementById("generate-pdf");

    // Waitlist users get a different button label up front
    if (isWaitlist && generateBtn) {
        generateBtn.innerText = "REQUEST WAITLIST SPOT";
    }

    if(generateBtn) {
        generateBtn.addEventListener("click", function() {

            if (isPastSelectedRun || isFullRun) return;   // finished or full - nothing to send

            const playerName = document.getElementById("player-name").value.trim();
            const ageGroup = getSelectedAgeGroup();

            /* ===== VALIDATION =====
               signup-motion.js shakes the field and says what it needs. */
            const missing = (field, msg) => (window.lxSignup ? lxSignup.flag(field, msg) : alert(msg));
            if (!playerName) return missing(document.getElementById("player-name"), "Add your first name.");
            const phone = isWaitlist ? "" : cleanPhone(phoneInput && phoneInput.value);
            if (!isWaitlist && phoneInput && !phone) {
                return missing(phoneInput, phoneInput.value.trim()
                    ? "Check the number. From outside Portugal, start with your country code, like +44."
                    : "Add your phone number.");
            }
            if (!ageGroup) return missing(document.querySelector(".age-selector"), "Pick your age group.");

            /* ===== PREPARE MESSAGE ===== */
            const spotsNeeded = 1 + guests.play;

            // Quote the run details straight from the shared events data
            let runLines = `*Run:* ${eventName}\n`;
            if (selectedRun) {
                runLines  = `*Run:* ${selectedRun.title}\n`;
                if (selectedRun.date || selectedRun.time) {
                    runLines += `*When:* ${[selectedRun.date, selectedRun.time].filter(Boolean).join(" \u00B7 ")}\n`;
                }
                if (selectedRun.location) runLines += `*Where:* ${selectedRun.location.trim()}\n`;
            }

            const playNames  = guestNames("play");
            const watchNames = guestNames("watch");

            let guestLines = "";
            if (guests.play) {
                guestLines += `*Guests playing:* ${guests.play}`;
                guestLines += playNames.length ? ` \u2014 ${playNames.join(", ")}\n` : `\n`;
            }
            if (guests.watch) {
                guestLines += `*Guests watching:* ${guests.watch}`;
                guestLines += watchNames.length ? ` \u2014 ${watchNames.join(", ")}\n` : `\n`;
            }
            if (!guests.play && !guests.watch) guestLines = `*Guests:* none\n`;

            const message = isWaitlist
                ? `\u{1F3C0} *LOCKED IN \u2014 WAITLIST REQUEST*\n\n` +
                runLines +
                `\n*Player:* ${playerName}\n` +
                `*Age Group:* ${ageGroup}\n` +
                guestLines +
                `*Spots needed:* ${spotsNeeded}\n\n` +
                `This run is sold out \u2014 please add me to the waitlist. I'll confirm and send payment the moment a spot opens up.`
                : `\u{1F3C0} *LOCKED IN RUN REGISTRATION*\n\n` +
                runLines +
                `\n*Player:* ${playerName}\n` +
                `*Age Group:* ${ageGroup}\n` +
                guestLines +
                `*Spots needed:* ${spotsNeeded}\n\n` +
                `I've completed my registration. Let me know where to send the payment receipt!`;

            const waUrl = `https://wa.me/351911861637?text=${encodeURIComponent(message)}`;

            /* ===== REDIRECT TO WHATSAPP ===== */
            // This works smoothly on both mobile and desktop
            window.open(waUrl, "_blank", "noopener,noreferrer");

            /* ===== RECORD THE SIGN-UP =====
               Logged to the shared Google Sheet (so the count is the same for
               everyone) and remembered locally just to show a confirmation. */
            if (!isWaitlist && selectedRun) {
                // A second tap reopens WhatsApp but must not take the spots twice
                if (typeof postSignup === "function" && lastSent !== message) {
                    lastSent = message;
                    postSignup({
                        runKey: (typeof runKey === "function") ? runKey(selectedRun) : selectedRun.title,
                        run:    selectedRun.title,
                        when:   [selectedRun.date, selectedRun.time].filter(Boolean).join(" \u00B7 "),
                        where:  (selectedRun.location || "").trim(),
                        player: playerName,
                        phone:  phone,
                        age:    ageGroup,
                        guestsPlaying:  guests.play,
                        guestsWatching: guests.watch,
                        playingNames:   playNames,
                        watchingNames:  watchNames,
                        spots:  spotsNeeded
                    });
                }
                if (typeof markRegistered === "function") markRegistered(selectedRun);
                showRegisteredBadge();
            }

            // The button draws a check and confetti goes up (signup-motion.js)
            if (window.lxSignup) {
                lxSignup.success(generateBtn, isWaitlist
                    ? { label: "Request sent \u2014 check WhatsApp", confetti: false }
                    : { label: "Sent \u2014 check WhatsApp" });
            } else {
                generateBtn.innerText = "OPENED IN WHATSAPP";
                generateBtn.style.opacity = "0.7";
            }
        });
    }
});