/* The upcoming runs on the Portuguese page (basquetebol-lisboa.html), read
   from javascript/events.js, which must load first. Places taken come from
   the Sheet when it answers, as on the home page. */
(function () {
    "use strict";
    var list = document.getElementById("pt_runs");
    if (!list || typeof events === "undefined") return;

    var DAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
    var MON = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

    // "8:15PM-10PM" as "20h15 às 22h00"
    function hours(t) {
        return (String(t).match(/\d{1,2}(?::\d{2})?\s*[AP]M/gi) || []).map(function (x) {
            var m = x.match(/(\d+)(?::(\d+))?\s*([AP])/i);
            return (+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0)) + "h" + (m[2] || "00");
        }).join(" às ");
    }
    function esc(s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; }

    function draw(tally) {
        var next = events.map(function (e, i) { return { e: e, i: i, at: runEndsAt(e) }; })
            .filter(function (r) { return r.at && !isPastRun(r.e); })
            .sort(function (a, b) { return a.at - b.at; });
        if (!next.length) {
            list.innerHTML = '<p class="pt-empty">Ainda não há data marcada. Os próximos jogos aparecem primeiro no grupo de WhatsApp.</p>';
            return;
        }
        list.innerHTML = next.map(function (r) {
            var e = r.e, total = e.spotsTotal || 0;
            var taken = (e.spotsTaken || 0) + (tally && typeof runKey === "function" ? Number(tally[runKey(e)]) || 0 : 0);
            var full = total > 0 && taken >= total;
            var href = "private_run_sign_up.html?run=" + r.i + "&event=" + encodeURIComponent(e.title) + (full ? "&status=waitlist" : "");
            var title = /5v5/i.test(e.title) ? "Jogo 5x5, campo inteiro" : /4v4/i.test(e.title) ? "Jogo 4x4" : esc(e.title);
            var waitlist = typeof e.waitlist === "boolean" ? e.waitlist : SHOW_WAITLIST;
            return '<article class="pt-run"><div class="pt-run-date">' + r.at.getDate() + "<small>" + MON[r.at.getMonth()] + "</small></div>" +
                "<div><h3>" + title + "</h3><p>" + DAYS[r.at.getDay()] + ", " + hours(e.time) + "<br>" + esc(e.location.trim()) + "</p></div>" +
                '<span class="pt-run-price">' + esc(String(e.price).replace(/^€\s*(.+)$/, "$1€")) + "</span>" +
                (full && !waitlist ? '<span class="pt-empty">Esgotado</span>'
                    : '<a class="pt-run-btn" href="' + esc(href) + '">' + (full ? "Lista de espera" : "Reservar lugar") + "</a>") + "</article>";
        }).join("");
    }
    draw(typeof cachedSignupTally === "function" ? cachedSignupTally() : null);
    if (typeof fetchSignupTally === "function") fetchSignupTally().then(function (t) { if (t) draw(t); });
})();
