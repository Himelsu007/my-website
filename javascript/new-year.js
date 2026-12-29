/* =====================================================
   NEW YEAR ARTWORK on the 2 January 2027 run card
   -----------------------------------------------------
   Gold foil balloons spell the year on the card's top edge, and a basketball
   drops in as the 0, like the ball on New Year's Eve. Fireworks go up behind
   it, and each one lights the foil from its own side.
   The balloons and the ball are pictures (assets/images/new-year/), rendered
   once in 3D: one plain, and one lit from each side for the bursts to fade in.
   Fireworks and confetti are drawn in a worker, away from the page, so they
   can't make scrolling stutter, and they stop when the card is off screen.
   Styles: css/new-year.css. javascript/events.js decides which card gets it.
   ===================================================== */
(function () {
    "use strict";

    var DIR = "assets/images/new-year/";
    var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var LAND = 0.56;                 // seconds from the start until the ball touches down (css: ny-drop)

    /* ---- the show ---- runs in the worker, so it can't use anything outside itself */
    function show(back, front, tell) {
        var A = back.getContext("2d"), B = front.getContext("2d");
        var W = 1, H = 1, K = 1, L = 0, R = 1, FLOOR = 1;
        var now = 0, next = 0, side = 1, turn = 0, drift = 0, shells = [], bits = [];
        var rnd = function (a, b) { return a + Math.random() * (b - a); };
        var TINT = { gold: "255,196,64", white: "255,244,224", plum: "226,58,150" };
        var FOIL = [[255, 204, 60], [214, 150, 24], [255, 236, 170], [190, 44, 124], [245, 245, 245]];

        function size(m) {
            W = m.w; H = m.h; K = m.k; L = m.l; R = m.r; FLOOR = m.floor;
            [back, front].forEach(function (c) { c.width = Math.round(W * K); c.height = Math.round(H * K); });
        }
        function shell(x, y, big, kind, rise) {
            var willow = kind === "willow", n = Math.round((willow ? 54 : 78) * (big > 60 ? 1 : 0.8)), v = [];
            for (var i = 0; i < n; i++) {
                // a sphere of sparks, seen from the front
                var z = rnd(-1, 1), a = rnd(0, 6.2832), q = Math.sqrt(1 - z * z), s = big * (willow ? rnd(0.55, 1) : rnd(0.86, 1));
                v.push(Math.cos(a) * q * s, Math.sin(a) * q * s, Math.random());
            }
            shells.push({ x: x, y: y, big: big, v: v, t: -(rise || 0), rise: rise || 0, willow: willow,
                tint: TINT[willow ? "gold" : kind], life: willow ? 2.7 : 1.9, lit: false });
        }
        function throwPaper(n) {
            for (var i = 0; i < n; i++) {
                var a = rnd(-2.75, -0.4), s = rnd(150, 430);
                bits.push(paper((L + R) / 2 + rnd(-70, 70), FLOOR - rnd(20, 70), Math.cos(a) * s, Math.sin(a) * s));
            }
        }
        function paper(x, y, vx, vy) {
            return { x: x, y: y, vx: vx, vy: vy, w: rnd(4, 7), h: rnd(2.6, 4), a: rnd(0, 6.28), s: rnd(-4, 4), f: rnd(0, 6.28), fs: rnd(5, 11),
                c: FOIL[Math.floor(Math.random() * FOIL.length)], sway: rnd(0, 6.28), rest: 0 };
        }
        function begin() {
            var half = (R - L) / 2, mid = (L + R) / 2;
            shell(mid - half * 0.66, H * 0.38, 78, "gold");
            shell(mid + half * 0.70, H * 0.35, 86, "white");
            throwPaper(64);
            next = now + 1.0;
        }
        function step(dt) {
            now += dt;
            if (next && now > next) {
                var plan = ["plum", "willow", "white", "gold", "willow", "plum", "gold", "white"];
                var mid = (L + R) / 2, half = Math.min((R - L) / 2, W / 2 - 30);
                shell(mid + side * half * rnd(0.3, 0.86), H * rnd(0.27, 0.44), rnd(54, 90), plan[turn++ % plan.length], rnd(0.55, 0.75));
                side = -side;
                next = now + rnd(0.75, 1.5);
            }
            shells.forEach(function (s) {
                s.t += dt;
                if (!s.lit && s.t >= 0) { s.lit = true; tell({ side: s.x < (L + R) / 2 ? 0 : 1, tint: s.tint, power: Math.min(1, s.big / 80) }); }
            });
            shells = shells.filter(function (s) { return s.t < s.life; });
            if (next && now > drift) { drift = now + rnd(0.35, 0.8); if (bits.length < 90) bits.push(paper(rnd(L, R), -6, rnd(-10, 10), 30)); }
            bits.forEach(function (b) {
                if (b.rest) { b.rest += dt; return; }
                var drag = Math.exp(-2.6 * dt);
                b.vx *= drag; b.vy = b.vy * drag + 150 * dt;
                b.sway += dt * 3;
                b.x += (b.vx + Math.sin(b.sway) * 14) * dt; b.y += b.vy * dt;
                b.a += b.s * dt; b.f += b.fs * dt;
                if (b.vy > 0 && b.y > FLOOR - 1.5 && b.x > L + 14 && b.x < R - 14) { b.y = FLOOR - 1.5; b.rest = 0.001; b.f = 0.35; b.a = rnd(-0.25, 0.25); }
            });
            bits = bits.filter(function (b) { return b.y < H + 12 && b.rest < 9; });
        }
        function draw() {
            A.setTransform(K, 0, 0, K, 0, 0); A.clearRect(0, 0, W, H);
            A.globalCompositeOperation = "lighter"; A.lineCap = "round";
            shells.forEach(function (s) {
                if (s.t < 0) {                                       // on its way up
                    var u = 1 + s.t / s.rise, e = 1 - (1 - u) * (1 - u), y = FLOOR + (s.y - FLOOR) * e, tail = 26 * (1 - u) + 4;
                    var g = A.createLinearGradient(0, y, 0, y + tail);
                    g.addColorStop(0, "rgba(255,226,160," + 0.9 * Math.min(1, u * 4) + ")"); g.addColorStop(1, "rgba(255,190,90,0)");
                    A.strokeStyle = g; A.lineWidth = 1.5; A.beginPath(); A.moveTo(s.x, y); A.lineTo(s.x + Math.sin(u * 9) * 0.6, y + tail); A.stroke();
                    return;
                }
                var age = s.t / s.life, k = s.willow ? 2.1 : 3.1, fall = s.willow ? 17 : 9, lag = s.willow ? 0.42 : 0.2;
                var at = function (t, i) { t = Math.max(0, t); var o = 1 - Math.exp(-k * t); return [s.x + s.v[i] * o, s.y + s.v[i + 1] * o + fall * t * t]; };
                var glow = Math.exp(-s.t * 5) * 0.75 + Math.max(0, 1 - age) * 0.10;     // the flash, then lit smoke
                var gr = A.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.big * 1.25);
                gr.addColorStop(0, "rgba(" + s.tint + "," + glow * 0.75 + ")"); gr.addColorStop(0.35, "rgba(" + s.tint + "," + glow * 0.22 + ")"); gr.addColorStop(1, "rgba(" + s.tint + ",0)");
                A.fillStyle = gr; A.fillRect(s.x - s.big * 1.3, s.y - s.big * 1.3, s.big * 2.6, s.big * 2.6);
                var fade = Math.pow(1 - age, 1.25);
                // three lengths of tail, brighter towards the spark
                [[1, 0.55, 0.28, 0.9], [0.55, 0.2, 0.6, 1.2], [0.2, 0, 1, 1.5]].forEach(function (seg) {
                    A.beginPath();
                    for (var i = 0; i < s.v.length; i += 3) {
                        if (age > 0.55 && Math.sin(s.t * 38 + s.v[i + 2] * 40) < (age - 0.55) * 2.4) continue;    // crackle as they die
                        var p = at(s.t - lag * seg[0], i), q = at(s.t - lag * seg[1], i);
                        A.moveTo(p[0], p[1]); A.lineTo(q[0], q[1] + 0.01);
                    }
                    A.strokeStyle = "rgba(" + s.tint + "," + fade * seg[2] + ")"; A.lineWidth = seg[3]; A.stroke();
                });
                A.beginPath();
                for (var j = 0; j < s.v.length; j += 3) { if (age > 0.55 && Math.sin(s.t * 38 + s.v[j + 2] * 40) < (age - 0.55) * 2.4) continue; var h = at(s.t, j); A.moveTo(h[0] + 0.9, h[1]); A.arc(h[0], h[1], 0.9, 0, 6.2832); }
                A.fillStyle = "rgba(255,250,235," + fade * (age < 0.5 ? 1 : 0.7) + ")"; A.fill();
            });
            B.setTransform(1, 0, 0, 1, 0, 0); B.clearRect(0, 0, W * K, H * K);
            bits.forEach(function (b) {
                var c = Math.cos(b.f), lit = 0.42 + 0.58 * Math.abs(Math.sin(b.f * 1.3 + b.a)), sp = Math.pow(Math.abs(c), 14) * 0.55 * (b.rest ? 0 : 1);
                B.setTransform(K, 0, 0, K, b.x * K, b.y * K); B.rotate(b.a); B.scale(1, Math.max(0.12, Math.abs(c)) * (b.rest ? 0.5 : 1));
                B.globalAlpha = b.rest > 7 ? Math.max(0, (9 - b.rest) / 2) : 1;
                B.fillStyle = "rgb(" + b.c.map(function (v) { return Math.round(Math.min(255, v * lit + 255 * sp)); }).join() + ")";
                B.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
            });
            B.globalAlpha = 1;
        }
        return { size: size, begin: begin, step: step, draw: draw };
    }

    /* the worker's own loop */
    function work() {
        var it, on = false, last = 0;
        var frame = self.requestAnimationFrame ? function (f) { self.requestAnimationFrame(f); } : function (f) { setTimeout(function () { f(performance.now()); }, 16); };
        function loop(t) {
            if (!on) return;
            if (t - last > 11) { it.step(Math.min(0.05, (t - last) / 1000)); last = t; it.draw(); }
            frame(loop);
        }
        self.onmessage = function (e) {
            var m = e.data;
            if (m.back) it = show(m.back, m.front, function (f) { self.postMessage(f); });
            if (m.w) { it.size(m); it.draw(); }
            if (m.begin) it.begin();
            if ("on" in m && m.on !== on) { on = m.on; last = performance.now(); if (on) frame(loop); }
        };
    }

    var art = null;                  // one piece of art, kept when the cards are drawn again

    function pic(name, side) {
        return '<img' + (side === undefined ? "" : ' class="ny-flash" data-side="' + side + '"') + ' src="' + DIR + name + '.webp" alt="" decoding="async">';
    }

    function build() {
        var ny = document.createElement("div");
        ny.className = "ny";
        ny.setAttribute("aria-hidden", "true");
        ny.innerHTML = '<div class="ny-spill"></div><canvas class="ny-sky"></canvas>'
            + '<div class="ny-year"><div class="ny-foil">' + pic("2027") + pic("lit-left", 0) + pic("lit-right", 1) + '</div>'
            + '<div class="ny-ball">' + pic("ball") + pic("ball-lit-left", 0) + pic("ball-lit-right", 1) + '</div></div>'
            + '<canvas class="ny-sky"></canvas>';
        var sky = ny.querySelectorAll(".ny-sky"), lit = [0, 1].map(function (n) { return [].slice.call(ny.querySelectorAll('.ny-flash[data-side="' + n + '"]')); }), spill = ny.querySelector(".ny-spill");
        var a = { el: ny, card: null, started: false, seen: false, ready: false, send: null };

        function sizes() {
            var w = sky[0].offsetWidth, h = sky[0].offsetHeight, x = -sky[0].offsetLeft, cw = ny.offsetWidth;
            return { w: w, h: h, k: Math.min(2, window.devicePixelRatio || 1), l: x, r: x + cw, floor: ny.offsetHeight - sky[0].offsetTop };
        }
        function flash(f) {
            if (!spill.animate) return;
            lit[f.side].forEach(function (i) { i.animate([{ opacity: 0 }, { opacity: 0.95 * f.power, offset: 0.06 }, { opacity: 0.4 * f.power, offset: 0.3 }, { opacity: 0 }], { duration: 1300, easing: "ease-out" }); });
            spill.style.setProperty("--tint", f.tint);
            spill.style.setProperty("--from", f.side ? "78%" : "22%");
            spill.animate([{ opacity: 0.35 }, { opacity: 1, offset: 0.06 }, { opacity: 0.35 }], { duration: 1300, easing: "ease-out" });
        }
        a.wake = function () {
            if (!a.ready || !a.card) return;
            if (still) {                                             // a still picture: one moment of the show
                if (a.started) return;
                a.started = true;
                var one = show(sky[0], sky[1], function () { });
                one.size(sizes()); one.begin();
                for (var i = 0; i < 34; i++) one.step(1 / 60);
                one.draw();
                a.card.classList.add("ny-go");
                return;
            }
            if (!a.send && a.seen) {
                if (sky[0].transferControlToOffscreen && window.Worker) {
                    var src = show.toString() + "\n(" + work.toString() + ")();";
                    var w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
                    w.onmessage = function (e) { flash(e.data); };
                    a.send = function (m, t) { w.postMessage(m, t || []); };
                    var b = sky[0].transferControlToOffscreen(), f = sky[1].transferControlToOffscreen();
                    a.send({ back: b, front: f }, [b, f]);
                } else {                                             // older browsers: the same show on the page itself
                    var it = show(sky[0], sky[1], flash), on = false, last = 0;
                    var loop = function (t) { if (!on) return; it.step(Math.min(0.05, Math.max(0, t - last) / 1000)); last = t; it.draw(); requestAnimationFrame(loop); };
                    a.send = function (m) {
                        if (m.w) { it.size(m); it.draw(); }
                        if (m.begin) it.begin();
                        if ("on" in m && m.on !== on) { on = m.on; last = performance.now(); if (on) requestAnimationFrame(loop); }
                    };
                }
                a.send(sizes());
            }
            if (a.send) a.send({ on: a.seen && !document.hidden });
            if (a.seen && !a.started) {
                a.started = true;
                a.card.classList.add("ny-go");
                setTimeout(function () { a.send({ begin: true }); }, LAND * 1000);
            }
        };
        document.addEventListener("visibilitychange", a.wake);
        window.addEventListener("resize", function () { if (a.send && a.card) a.send(sizes()); });
        a.watch = "IntersectionObserver" in window
            ? new IntersectionObserver(function (e) { a.seen = e[e.length - 1].isIntersecting; a.wake(); }, { threshold: 0.6 }) : null;

        Promise.all([].map.call(ny.querySelectorAll("img"), function (i) { return i.decode ? i.decode() : 1; })).then(function () {
            a.ready = true; a.wake();
        }, function () {                                             // no pictures: an ordinary card, no empty space
            a.failed = true; ny.remove();
            if (a.card) a.card.classList.remove("bk-card--newyear");
        });
        return a;
    }

    window.lxNewYear = {
        wants: function (at) { return !!at && at.getFullYear() === 2027 && at.getMonth() === 0 && at.getDate() === 2; },
        mount: function (card) {
            var again = !!art && art.started;
            if (!art) art = build();
            if (art.failed) { card.classList.remove("bk-card--newyear"); return; }
            art.card = card;
            if (again) card.classList.add("ny-go", "ny-set");        // the ball is already down
            card.prepend(art.el);
            if (art.watch) { art.watch.disconnect(); art.watch.observe(art.el); } else { art.seen = true; }
            art.wake();
        }
    };
})();
