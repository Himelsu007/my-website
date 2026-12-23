#!/usr/bin/env node
// ========================================
// RUNS FOR SEARCH ENGINES
// ========================================
// The run cards are drawn by JavaScript from javascript/events.js. This writes
// the upcoming ones into index.html as event data (the lx:events block), so
// Google can show them in event results, and dates the home page in
// sitemap.xml. bump-assets.sh runs it, so a run pushed from Matrix is covered.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOME = "https://www.lockedinlx.com/";
const at = f => path.join(ROOT, f);
const pad = n => String(n).padStart(2, "0");
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

const src = fs.readFileSync(at("javascript/events.js"), "utf8").match(/const events\s*=\s*(\[[\s\S]*?\n\]);/);
if (!src) throw new Error("build-events: no events list in events.js");
const events = vm.runInNewContext(`(${src[1]})`);

// "December 26th" has no year: the nearest such day to today, as on the site.
function dayOf(label, now) {
    const m = String(label).toLowerCase().match(/([a-z]{3})[a-z]*\.?\s*(\d{1,2})/);
    const mi = m ? MONTHS.indexOf(m[1]) : -1;
    if (mi < 0) return null;
    const near = [-1, 0, 1].map(y => new Date(Date.UTC(now.getUTCFullYear() + y, mi, +m[2], 12)));
    return near.sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
}
// "8:15PM-10PM" as ["20:15", "22:00"].
function timesOf(label) {
    return [...String(label).matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)]
        .map(m => `${pad(+m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0))}:${m[2] || "00"}`);
}
// Lisbon is +00:00 in winter and +01:00 in summer.
function offset(day) {
    const h = +new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", hourCycle: "h23" }).format(day);
    return `+${pad(h - 12)}:00`;
}

const now = new Date();
const today = now.toISOString().slice(0, 10);
const runs = events.flatMap(e => {
    const day = dayOf(e.date, now);
    const [start, end] = timesOf(e.newTime || e.time);
    if (!day || !start) return [];
    const iso = day.toISOString().slice(0, 10);
    if (iso < today) return [];
    const stamp = t => `${iso}T${t}:00${offset(day)}`;
    const price = String(e.price).match(/\d+(?:[.,]\d+)?/);
    return [{
        "@type": "SportsEvent",
        "@id": `${HOME}#run-${iso}`,
        name: `Pickup Basketball in Lisbon: ${/5v5/i.test(e.title) ? "Full Court 5v5" : e.title}`,
        description: "Indoor pickup basketball run in Lisbon with Locked In Lx. Sign up on your own or with friends; teams are made on the night.",
        sport: "Basketball",
        startDate: stamp(start),
        ...(end ? { endDate: stamp(end) } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        maximumAttendeeCapacity: e.spotsTotal,
        image: [`${HOME}assets/images/og-banner.png`],
        url: HOME,
        location: {
            "@type": "Place",
            name: e.location.trim(),
            ...(/^https?:/.test(e.map) ? { hasMap: e.map } : {}),
            address: { "@type": "PostalAddress", addressLocality: "Lisbon", addressCountry: "PT" }
        },
        organizer: { "@type": "Organization", name: "Locked In Lx", url: HOME },
        ...(price ? { offers: {
            "@type": "Offer",
            price: price[0].replace(",", "."),
            priceCurrency: "EUR",
            availability: `https://schema.org/${e.spotsTaken >= e.spotsTotal ? "SoldOut" : "InStock"}`,
            url: HOME
        } } : {})
    }];
}).sort((a, b) => (a.startDate < b.startDate ? -1 : 1));

const BLOCK = /<!-- lx:events[\s\S]*?<!-- \/lx:events -->/;
const html = fs.readFileSync(at("index.html"), "utf8");
if (!BLOCK.test(html)) throw new Error("build-events: no lx:events block in index.html");
const json = runs.length
    ? `\n<script type="application/ld+json">\n${JSON.stringify({ "@context": "https://schema.org", "@graph": runs }, null, 2).replace(/</g, "\\u003c")}\n</script>` : "";
const next = html.replace(BLOCK, () => `<!-- lx:events: written by tools/build-events.mjs -->${json}\n<!-- /lx:events -->`);
if (next !== html) {
    fs.writeFileSync(at("index.html"), next);
    const map = fs.readFileSync(at("sitemap.xml"), "utf8");
    fs.writeFileSync(at("sitemap.xml"), map.replace(/(<loc>https:\/\/www\.lockedinlx\.com\/<\/loc>\s*<lastmod>)[^<]*/, `$1${today}`));
}
console.log(`events build -> ${runs.length} upcoming runs`);
