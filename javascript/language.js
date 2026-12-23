/* Language choice between the home page and the Portuguese page.
   - The EN / PT switch in the menu, on both pages.
   - A small card on the home page, only when Portuguese is one of the browser's
     languages, once the cookie notice is answered. It never redirects: Google and shared
     links must always get the page they asked for.
   Any answer is kept in lx_lang, so the card asks only once. */
(function () {
    "use strict";
    var STORE = "lx_lang";
    function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function write(v) { try { localStorage.setItem(STORE, v); } catch (e) {} }

    document.addEventListener("click", function (e) {
        var a = e.target.closest("[data-lx-lang]");
        if (a) write(a.getAttribute("data-lx-lang"));
    });

    // A page can't see the keyboard. This is the browser's own list of languages.
    var langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ""];
    var hasPt = Array.prototype.some.call(langs, function (l) { return /^pt\b/i.test(l); });
    if (document.documentElement.lang !== "en" || !hasPt || read(STORE)) return;

    var shown = false;
    function show() {
        if (shown || read(STORE)) return;
        shown = true;
        var card = document.createElement("section");
        card.className = "lang-card";
        card.lang = "pt";
        card.setAttribute("aria-label", "Escolher idioma");
        card.innerHTML =
            '<p>Preferes ver em português?</p>' +
            '<div><a class="lang-yes" href="basquetebol-lisboa.html" data-lx-lang="pt">Ver em português</a>' +
            '<button type="button" class="lang-no" lang="en" data-lx-lang="en">Stay in English</button></div>';
        card.querySelector("button").addEventListener("click", function () { card.remove(); });
        document.body.appendChild(card);
    }
    if (read("lx_cookie_consent")) setTimeout(show, 1500);
    else document.addEventListener("lx:cookie-choice", function () { setTimeout(show, 700); }, { once: true });
})();
