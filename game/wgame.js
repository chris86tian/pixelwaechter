/* Pixel-Wächter – Spiellogik: Trupp auf 3 Positionen, Dauerfeuer, Monster, Tore, Waffenkisten, Bosse.
   Eigenes Spiel im Pixel-Block-Look (Basis: PixelRunner-Engine). */
(function (G) {
    'use strict';
    var W = G.NSW, T = G.THREE;
    var Q = { on: false };
    G.PWG = Q;
    var LANES = W.LANES, NZ = W.ZONES.length, ZONE_LEN = 450, LOOP_LEN = ZONE_LEN * NZ, MAXS = 24, MAXB = 220;
    var H = null, cb = {};
    var monsters = [], bullets = [], gates = [], crates = [];
    var soldierMesh = null, bulletMesh = null, pools = {};

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    function zoneOf(d) { return Math.floor(Math.max(0, d) / ZONE_LEN) % NZ; }
    function themeOf(z) { return W.ZONES[z].th; }
    Q.ZONE_LEN = ZONE_LEN; Q.LOOP_LEN = LOOP_LEN;

    /* ---------- Waffen ---------- */
    Q.WEAPONS = [
        { id: 'blaster', name: 'Sternblaster', icon: '✨', rate: 3.2, dmg: 1, per: 1, speed: 60, range: 40, color: 0xffe14d },
        { id: 'double', name: 'Doppelblaster', icon: '💫', price: 40, rate: 4.2, dmg: 1, per: 2, speed: 66, range: 44, color: 0x5ef2ff },
        { id: 'laser', name: 'Laser', icon: '🔆', price: 90, rate: 3.8, dmg: 2, per: 1, pierce: 3, speed: 95, range: 56, color: 0xff4fb8 },
        { id: 'spread', name: 'Funkenwerfer', icon: '🎇', price: 140, rate: 4.2, dmg: 1.6, per: 1, spread: true, speed: 62, range: 38, color: 0xff8a3d },
        { id: 'rocket', name: 'Raketen', icon: '🚀', price: 220, rate: 2.0, dmg: 5, per: 1, splash: 2.2, speed: 48, range: 46, color: 0xffffff },
        { id: 'thunder', name: 'Blitzkanone', icon: '⚡', price: 340, rate: 2.4, dmg: 3.2, per: 1, pierce: 2, splash: 1.3, speed: 100, range: 54, color: 0x7df9ff }
    ];
    var MAX_STARS = 3, STAR_BONUS = 0.2, MAX_SQUAD = 99;    // Kraft-Sterne gibt es nur im Shop
    /* ---------- Monster (eigene Entwürfe) ---------- */
    var MONS = {
        krabbler: { name: 'Krabbler', hp: 4, speed: 9, power: 1, gold: 1, size: 1.0 },
        brumm: { name: 'Brummklotz', hp: 12, speed: 6, power: 3, gold: 2, size: 1.5 },
        bat: { name: 'Fledermaus', hp: 3, speed: 12, power: 1, gold: 1, size: 0.9 },
        koloss: { name: 'Steinkoloss', hp: 70, speed: 4, power: 8, gold: 8, size: 2.2 },
        feuer: { name: 'Feuerkugel', hp: 6, speed: 15, power: 3, gold: 1, size: 1.0 },
        // Grusel
        geist: { name: 'Gruselgeist', icon: '👻', hp: 6, speed: 7, power: 2, gold: 2, size: 1.3, tip: 'Nur treffbar, wenn er sichtbar ist!' },
        knall: { name: 'Knallkopf', icon: '💣', hp: 5, speed: 11, power: 0, gold: 3, size: 1.2, boom: true, tip: 'Abschießen, bevor er bei dir explodiert!' },
        skelett: { name: 'Klapperskelett', icon: '💀', hp: 6, speed: 9, power: 1, gold: 2, size: 1.1 },
        koenig: { name: 'Knochenkönig', icon: '💀', boss: true, hp: 320, speed: 2, power: 26, gold: 100, size: 3.8 },
        schaedel: { name: 'Feuerschädel', icon: '💀', hazard: true, small: true, speed: 18, size: 1.3 },
        geysir: { name: 'Lava-Geysir', icon: '🌋', hazard: true, speed: 0, size: 2.2, ob: 'fire', th: 'hell' },
        // Bosse
        frosti: { name: 'Frosti XXL', icon: '⛄', boss: true, hp: 260, speed: 2, power: 22, gold: 70, size: 3.6 },
        boss: { name: 'Riesen-Brummi', icon: '👑', boss: true, hp: 240, speed: 2, power: 20, gold: 60, size: 3.4 },
        golem: { name: 'Kristall-Golem', icon: '💎', boss: true, hp: 210, speed: 2, power: 24, gold: 80, size: 3.6 },
        // Hindernisse: nicht zerstörbar – nur Ausweichen hilft
        schneeball: { name: 'Riesen-Schneeball', icon: '⚪', hazard: true, speed: 6, size: 2.4, ob: 'snowball' },
        lore: { name: 'Lore', icon: '🛒', hazard: true, speed: 12, size: 2.6, ob: 'cart', len: 2.6, th: 'bonbon' },
        kristall: { name: 'Kristallturm', icon: '💠', hazard: true, speed: 0, size: 2.6, ob: 'tower', len: 2.6, th: 'never' },
        flamme: { name: 'Flammenwand', icon: '🔥', hazard: true, speed: 6, size: 2.2, ob: 'fire', th: 'never' },
        wurf: { name: 'Schneeball', icon: '⚪', hazard: true, small: true, speed: 17, size: 1.4 },
        splitter: { name: 'Kristallsplitter', icon: '💠', hazard: true, small: true, speed: 19, size: 1.3 }
    };
    Q.MONS = MONS;
    // Boss-Reihenfolge wechselt jede Runde (Zone 0–2), in der Drachenschlucht wartet immer der Drache
    var BOSS_ORDER = [['frosti', 'boss', 'golem'], ['boss', 'golem', 'frosti'], ['golem', 'frosti', 'boss']];
    var HAZ_OF_ZONE = ['schneeball', 'lore', 'kristall', 'flamme', 'geysir'];

    /* ================= Modelle ================= */
    function setupModels() {
        if (H) return;
        H = W._h;
        // Trupp: instanzierte Block-Figuren (Beine, Körper, Kopf mit Gesicht, Helm)
        var faceTex = new T.CanvasTexture(H.faceCanvas('grin', '#f1c27d')); faceTex.magFilter = T.NearestFilter;
        var skin = new T.MeshLambertMaterial({ color: 0xf1c27d }), face = new T.MeshLambertMaterial({ map: faceTex });
        soldierMesh = {
            legs: new T.InstancedMesh(H.geo.box, H.lam(0x2b3a67), MAXS),
            body: new T.InstancedMesh(H.geo.box, new T.MeshLambertMaterial({ color: 0x3b82f6, map: H.tex('cloth', 2, 2) }), MAXS),
            head: new T.InstancedMesh(H.geo.box, [skin, skin, skin, skin, face, skin], MAXS),
            helm: new T.InstancedMesh(H.geo.box, H.lam(0xffa62b), MAXS),
            gun: new T.InstancedMesh(H.geo.box, H.lam(0xe9e3ff, 0x8f7cff), MAXS)
        };
        Object.keys(soldierMesh).forEach(function (k) { var m = soldierMesh[k]; m.count = 0; m.frustumCulled = false; H.scene.add(m); });
        bulletMesh = new T.InstancedMesh(H.geo.box, new T.MeshBasicMaterial({ color: 0xffffff }), MAXB);
        bulletMesh.count = 0; bulletMesh.frustumCulled = false; H.scene.add(bulletMesh);
        // Vorwärmen: jedes Modell einmal bauen
        ['krabbler', 'koloss', 'feuer', 'gate', 'crate', 'frosti', 'golem', 'wurf', 'splitter', 'geist', 'knall', 'skelett', 'koenig', 'schaedel'].forEach(function (k) { var g = take(k); free(g); });
    }
    function take(type) {
        var p = pools[type] = pools[type] || [], g = p.pop();
        if (!g) g = build(type);
        g.visible = true; g.scale.set(1, 1, 1); g.rotation.set(0, 0, 0);
        return g;
    }
    function free(g) { g.visible = false; (pools[g.userData.type] = pools[g.userData.type] || []).push(g); }
    function hpBar(g, w, y) {
        var back = H.box(g, w, 0.22, 0.1, 0, y, 0, H.lam(0x1f1f1f));
        var fill = H.box(g, w, 0.18, 0.12, 0, y, 0.02, H.lam(0x5df08a, 0x22c55e));
        g.userData.bar = fill; g.userData.barW = w;
    }
    function build(type) {
        var g = new T.Group(); g.userData.type = type;
        if (type === 'krabbler') {             // grüner Pixel-Käfer – nur 3 Teile (Gesicht als Pixelbild), schont den Fire TV
            if (!pools._kface) {
                var fc = document.createElement('canvas'); fc.width = fc.height = 8; var fg = fc.getContext('2d');
                fg.fillStyle = '#a6d94a'; fg.fillRect(0, 0, 8, 8); fg.fillStyle = '#ffffff'; fg.fillRect(1, 2, 2, 2); fg.fillRect(5, 2, 2, 2);
                fg.fillStyle = '#111111'; fg.fillRect(2, 3, 1, 1); fg.fillRect(5, 3, 1, 1); fg.fillRect(2, 6, 4, 1);
                var ft = new T.CanvasTexture(fc); ft.magFilter = T.NearestFilter; ft.minFilter = T.NearestFilter;
                var side = H.mat('leavesLime', 1, 1);
                pools._kface = [side, side, side, side, new T.MeshLambertMaterial({ map: ft }), side];
            }
            var kb = new T.Mesh(H.geo.box, pools._kface); kb.scale.set(1.1, 0.7, 1.3); kb.position.y = 0.6; g.add(kb);
            H.box(g, 0.9, 0.3, 0.6, 0, 1.05, -0.1, H.lam(0x2f7d32));
            var legs = H.box(g, 1.7, 0.14, 1.0, 0, 0.28, 0, H.lam(0x1f3d1f));
            g.userData.anim = function (t) { legs.scale.x = 1.7 + Math.sin(t * 22) * 0.12; kb.position.y = 0.6 + Math.abs(Math.sin(t * 11)) * 0.08; };
        } else if (type === 'koloss') {        // Steinkoloss mit glühenden Augen
            H.cube(g, 2.2, 2.0, 1.6, 0, 1.6, 0, 'cobble');
            H.cube(g, 1.4, 1.0, 1.2, 0, 3.1, 0.1, 'stone');
            H.box(g, 0.3, 0.22, 0.06, -0.32, 3.15, 0.72, H.lam(0xffb703, 0xff8a00)); H.box(g, 0.3, 0.22, 0.06, 0.32, 3.15, 0.72, H.lam(0xffb703, 0xff8a00));
            var aL = H.cube(g, 0.6, 1.6, 0.6, -1.5, 1.6, 0, 'cobble'), aR = H.cube(g, 0.6, 1.6, 0.6, 1.5, 1.6, 0, 'cobble');
            H.cube(g, 0.7, 0.7, 0.7, -0.55, 0.35, 0, 'stone'); H.cube(g, 0.7, 0.7, 0.7, 0.55, 0.35, 0, 'stone');
            hpBar(g, 2.2, 4.1);
            g.userData.anim = function (t) { aL.rotation.x = Math.sin(t * 4) * 0.4; aR.rotation.x = -Math.sin(t * 4) * 0.4; };
        } else if (type === 'feuer') {         // Feuerkugel des Drachen
            H.box(g, 1.0, 1.0, 1.0, 0, 1.0, 0, H.lam(0xffb703, 0xff8a00)); H.box(g, 0.7, 0.7, 1.4, 0, 1.0, 0, H.lam(0xff6a00, 0xff3d00)); H.box(g, 1.3, 0.6, 0.6, 0, 1.0, 0, H.lam(0xffe14d, 0xffb703));
            g.userData.anim = function (t) { g.rotation.z = t * 6; };
        } else if (type === 'frosti') {        // Boss: Riesen-Schneemann mit Zylinder, wirft Schneebälle
            H.cube(g, 3.0, 2.6, 3.0, 0, 1.3, 0, 'snow'); H.cube(g, 2.3, 2.0, 2.3, 0, 3.6, 0, 'snow'); H.cube(g, 1.7, 1.5, 1.7, 0, 5.35, 0, 'snow');
            H.box(g, 0.3, 0.3, 0.1, -0.4, 5.6, 0.86, H.lam(0x1f1f1f)); H.box(g, 0.3, 0.3, 0.1, 0.4, 5.6, 0.86, H.lam(0x1f1f1f));
            H.box(g, 0.3, 0.3, 1.0, 0, 5.3, 1.2, H.lam(0xff8a3d, 0x7a3300));
            H.box(g, 2.4, 0.35, 2.4, 0, 4.55, 0, H.lam(0xe8343b, 0x5a0a0a));
            H.box(g, 2.0, 0.18, 2.0, 0, 6.15, 0, H.lam(0x1f1f1f)); H.box(g, 1.3, 1.1, 1.3, 0, 6.8, 0, H.lam(0x1f1f1f)); H.box(g, 1.34, 0.25, 1.34, 0, 6.4, 0, H.lam(0x22c55e, 0x0a4a20));
            var fa = H.cube(g, 0.3, 0.3, 2.2, -1.6, 3.8, 0.4, 'log'), fb = H.cube(g, 0.3, 0.3, 2.2, 1.6, 3.8, 0.4, 'log');
            hpBar(g, 3.0, 7.8);
            g.userData.anim = function (t) { fa.rotation.x = Math.sin(t * 3) * 0.5; fb.rotation.x = -Math.sin(t * 3) * 0.5; };
        } else if (type === 'golem') {         // Boss: Kristall-Golem mit Schutzschild
            H.cube(g, 2.8, 2.6, 2.0, 0, 2.3, 0, 'crystal', { emissive: 0x8b5cf6 });
            H.cube(g, 1.7, 1.4, 1.5, 0, 4.3, 0.1, 'crystal', { emissive: 0x8b5cf6 });
            H.box(g, 0.4, 0.26, 0.08, -0.4, 4.4, 0.88, H.lam(0x5ef2ff, 0x5ef2ff)); H.box(g, 0.4, 0.26, 0.08, 0.4, 4.4, 0.88, H.lam(0x5ef2ff, 0x5ef2ff));
            var ga = H.cube(g, 0.9, 2.4, 0.9, -2.0, 2.4, 0, 'crystal', { emissive: 0x8b5cf6 }), gb = H.cube(g, 0.9, 2.4, 0.9, 2.0, 2.4, 0, 'crystal', { emissive: 0x8b5cf6 });
            H.cube(g, 0.9, 1.0, 0.9, -0.7, 0.5, 0, 'basalt'); H.cube(g, 0.9, 1.0, 0.9, 0.7, 0.5, 0, 'basalt');
            var sh = new T.Mesh(H.geo.box, new T.MeshBasicMaterial({ color: 0x5ef2ff, transparent: true, opacity: 0.28, depthWrite: false }));
            sh.scale.set(5.6, 6.0, 3.6); sh.position.y = 2.8; sh.visible = false; g.add(sh); g.userData.shield = sh;
            hpBar(g, 3.0, 5.6);
            g.userData.anim = function (t) { ga.rotation.x = Math.sin(t * 2.5) * 0.35; gb.rotation.x = -Math.sin(t * 2.5) * 0.35; sh.material.opacity = 0.22 + Math.sin(t * 8) * 0.08; };
        } else if (type === 'wurf') {          // Frostis Schneeball
            var wb = H.cube(g, 1.3, 1.3, 1.3, 0, 0.9, 0, 'snow');
            g.userData.anim = function (t) { wb.rotation.x = t * 9; };
        } else if (type === 'splitter') {      // Kristallsplitter des Golems
            var sp = H.box(g, 1.0, 1.0, 1.0, 0, 1.1, 0, H.lam(0xc4b5fd, 0x7c3aed)); sp.rotation.z = Math.PI / 4;
            g.userData.anim = function (t) { sp.rotation.y = t * 7; };
        } else if (type === 'geist') {         // Gruselgeist: halb durchsichtig, verschwindet immer wieder
            var gm = new T.MeshLambertMaterial({ color: 0xf2f4ff, emissive: 0x8fa0ff, emissiveIntensity: 0.55, transparent: true, opacity: 0.85 });
            var gb = new T.Group(); g.add(gb);
            H.box(gb, 1.3, 1.4, 1.0, 0, 1.5, 0, gm); H.box(gb, 1.0, 0.6, 0.8, 0, 0.55, 0, gm); H.box(gb, 0.5, 0.35, 0.6, 0.35, 0.15, 0, gm);
            var eye = new T.MeshBasicMaterial({ color: 0x111122 });
            H.box(gb, 0.28, 0.36, 0.08, -0.3, 1.7, 0.52, eye); H.box(gb, 0.28, 0.36, 0.08, 0.3, 1.7, 0.52, eye); H.box(gb, 0.3, 0.3, 0.08, 0, 1.2, 0.52, eye);
            g.userData.mat = gm; g.userData.gb = gb;
            g.userData.anim = function (t) { gb.position.y = Math.sin(t * 3 + g.id) * 0.25; gb.rotation.z = Math.sin(t * 2 + g.id) * 0.08; };
        } else if (type === 'knall') {         // Knallkopf: Zündschnur-Bombe mit grimmigem Gesicht (eigene Figur)
            if (!pools._knface) {
                var kc = document.createElement('canvas'); kc.width = kc.height = 8; var kg = kc.getContext('2d');
                kg.fillStyle = '#c0262d'; kg.fillRect(0, 0, 8, 8); kg.fillStyle = '#111111';
                kg.fillRect(1, 1, 2, 1); kg.fillRect(5, 1, 2, 1); kg.fillRect(1, 2, 2, 2); kg.fillRect(5, 2, 2, 2);
                kg.fillStyle = '#ffe14d'; kg.fillRect(2, 3, 1, 1); kg.fillRect(5, 3, 1, 1);
                kg.fillStyle = '#111111'; kg.fillRect(1, 5, 6, 2); kg.fillStyle = '#ffffff'; kg.fillRect(2, 5, 1, 1); kg.fillRect(4, 5, 1, 1); kg.fillRect(6, 6, 1, 1); kg.fillRect(3, 6, 1, 1);
                var kt = new T.CanvasTexture(kc); kt.magFilter = T.NearestFilter; kt.minFilter = T.NearestFilter;
                pools._knface = kt;
            }
            var side2 = new T.MeshLambertMaterial({ color: 0x8f1d22, emissive: 0x000000 }), front = new T.MeshLambertMaterial({ map: pools._knface, emissive: 0x000000 });
            var kb2 = new T.Mesh(H.geo.box, [side2, side2, side2, side2, front, side2]); kb2.scale.set(1.3, 1.3, 1.3); kb2.position.y = 0.9; g.add(kb2);
            H.box(g, 1.4, 0.25, 1.4, 0, 0.35, 0, H.lam(0x1f1f1f));
            H.box(g, 0.15, 0.55, 0.15, 0.2, 1.8, 0, H.lam(0x6b4a2a));
            var spark = H.box(g, 0.3, 0.3, 0.3, 0.2, 2.15, 0, H.lam(0xffe14d, 0xffb703));
            g.userData.flash = [side2, front];
            g.userData.anim = function (t) { var k = 0.7 + Math.abs(Math.sin(t * 20)) * 0.6; spark.scale.set(k, k, k); kb2.position.y = 0.9 + Math.abs(Math.sin(t * 9)) * 0.15; };
        } else if (type === 'skelett') {       // Klapperskelett (Hölle)
            H.cube(g, 0.9, 1.0, 0.5, 0, 1.15, 0, 'ribs');
            H.cube(g, 0.85, 0.8, 0.8, 0, 2.05, 0, 'skull', { glow: 'skullE' });
            var sl = H.box(g, 0.9, 0.65, 0.3, 0, 0.35, 0, H.lam(0xd8ccb2));
            g.userData.anim = function (t) { sl.scale.x = 0.9 + Math.sin(t * 18) * 0.25; };
        } else if (type === 'koenig') {        // Boss: Knochenkönig mit Krone und Umhang
            H.box(g, 3.0, 3.6, 0.3, 0, 2.6, -0.9, H.lam(0x7a0a12, 0x2a0004));
            H.cube(g, 2.6, 2.6, 1.4, 0, 2.6, 0, 'ribs');
            H.cube(g, 2.0, 1.9, 1.9, 0, 4.9, 0, 'skull', { glow: 'skullE' });
            var gold = H.lam(0xffd23f, 0x8a5a00);
            H.box(g, 2.1, 0.35, 2.0, 0, 6.0, 0, gold); [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8], [0, 0.85]].forEach(function (q) { H.box(g, 0.35, 0.6, 0.35, q[0], 6.45, q[1], gold); });
            var ka = H.cube(g, 0.6, 2.4, 0.6, -1.7, 2.6, 0, 'bone'), kb = H.cube(g, 0.6, 2.4, 0.6, 1.7, 2.6, 0, 'bone');
            H.cube(g, 0.7, 1.4, 0.7, -0.6, 0.7, 0, 'bone'); H.cube(g, 0.7, 1.4, 0.7, 0.6, 0.7, 0, 'bone');
            hpBar(g, 3.0, 7.2);
            g.userData.anim = function (t) { ka.rotation.x = Math.sin(t * 3) * 0.5; kb.rotation.x = -Math.sin(t * 3) * 0.5; };
        } else if (type === 'schaedel') {      // Feuerschädel des Knochenkönigs
            var sk = H.cube(g, 1.1, 1.1, 1.1, 0, 1.1, 0, 'skull', { glow: 'skullE' });
            H.box(g, 0.8, 0.8, 1.6, 0, 1.1, -0.9, H.lam(0xff6a00, 0xff3d00));
            g.userData.anim = function (t) { sk.rotation.y = Math.sin(t * 10) * 0.3; };
        } else if (type === 'gate') {          // Tor: +N / ×2 / −N (anschießen erhöht den Wert)
            var post = H.lam(0xe9e3ff);
            H.box(g, 0.3, 3.2, 0.3, -1.2, 1.6, 0, post); H.box(g, 0.3, 3.2, 0.3, 1.2, 1.6, 0, post);
            var pane = new T.Mesh(new T.PlaneGeometry(2.1, 2.7), new T.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false }));
            pane.position.set(0, 1.55, 0); g.add(pane);
            var c = document.createElement('canvas'); c.width = 256; c.height = 128;
            var lt = new T.CanvasTexture(c); lt.magFilter = T.NearestFilter;
            var lab = new T.Sprite(new T.SpriteMaterial({ map: lt, transparent: true, depthTest: false }));
            lab.scale.set(3.2, 1.6, 1); lab.position.set(0, 3.9, 0); lab.renderOrder = 5; g.add(lab);
            g.userData.pane = pane; g.userData.canvas = c; g.userData.ltex = lt;
        } else if (type === 'crate') {         // Waffenkiste: aufschießen
            H.cube(g, 2.0, 2.0, 2.0, 0, 1.1, 0, 'plank');
            H.box(g, 2.06, 0.3, 2.06, 0, 1.1, 0, H.lam(0xffd23f, 0x8a5a00)); H.box(g, 0.3, 2.06, 2.06, 0, 1.1, 0, H.lam(0xffd23f, 0x8a5a00));
            var c2 = document.createElement('canvas'); c2.width = 256; c2.height = 128;
            var t2 = new T.CanvasTexture(c2); t2.magFilter = T.NearestFilter;
            var lab2 = new T.Sprite(new T.SpriteMaterial({ map: t2, transparent: true, depthTest: false }));
            lab2.scale.set(3.2, 1.6, 1); lab2.position.set(0, 3.2, 0); lab2.renderOrder = 5; g.add(lab2);
            g.userData.canvas = c2; g.userData.ltex = t2;
        }
        H.scene.add(g);
        return g;
    }
    function drawLabel(g, text, bg, fg) {
        var c = g.userData.canvas, x = c.getContext('2d');
        x.clearRect(0, 0, 256, 128);
        x.fillStyle = bg; x.fillRect(8, 14, 240, 100); x.lineWidth = 8; x.strokeStyle = '#15151f'; x.strokeRect(8, 14, 240, 100);
        x.font = '700 64px PWNum, Pixelify, Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg || '#ffffff';
        x.fillText(text, 128, 66);
        g.userData.ltex.needsUpdate = true;
    }

    /* ================= Lauf ================= */
    Q.start = function (callbacks, opts) {
        setupModels();
        clear();
        cb = callbacks || {}; opts = opts || {};
        Q.on = true; Q.dead = false; Q.paused = false; Q.ended = false;
        Q.t = 0; Q.dist = 0; Q.lane = 1; Q.x = 0; Q.score = 0; Q.gold = 0; Q.kills = 0; Q.zone = 0; Q.loop = 0;
        Q.squad = opts.squad || 5; Q.maxSquad = Q.squad;
        Q.weapon = Math.min(opts.weapon || 0, Q.WEAPONS.length - 1); Q.rateBonus = opts.rate || 0;
        Q.fireT = 0; Q.inv = 0; Q.stars = 0; Q.shieldHits = 0; Q.bought = { squad: 0, shield: 0 }; Q.shopPending = false; Q.owned = {}; Q.owned[0] = Q.owned[Q.weapon] = true; Q.tunnelCrate = {}; Q.spawnT = 2; Q.crateT = 22; Q.hazT = 0; Q.seenHaz = {}; Q.seenMon = {}; Q.boss = null; Q.bossDone = {}; Q.dragonHits = 0; Q.spits = 0;
        Q.stats = { bosses: 0, dragon: 0, maxSquad: Q.squad, weapons: Q.weapon, gatesGood: 0 };
        W.resetZone(); W.dragonOn(false); W.coins = [];
        W.player.root.position.set(0, 0, 0); W.player.body.rotation.set(0, 0, 0); W.player.root.visible = true; W.player.shield.visible = false;
        W.camMode('run');
        // sanfter Start: ein gutes Tor vorne
        addGate(1, -40, 'add', 3);
    };
    Q.stop = function () { Q.on = false; clear(); W.dragonOn(false); W.speed = 0; };
    function clear() {
        monsters.forEach(function (m) { if (m.ob) W.freeObstacle(m.g); else free(m.g); }); monsters = [];
        gates.forEach(function (g) { free(g.g); }); gates = [];
        crates.forEach(function (c) { free(c.g); }); crates = [];
        bullets = [];
        if (soldierMesh) Object.keys(soldierMesh).forEach(function (k) { soldierMesh[k].count = 0; });
        if (bulletMesh) bulletMesh.count = 0;
    }
    Q.input = function (k) {
        if (!Q.on || Q.dead || Q.paused) return;
        if (k === 'left' && Q.lane > 0) Q.lane--;
        else if (k === 'right' && Q.lane < 2) Q.lane++;
    };
    Q.pause = function (on) { Q.paused = on; W.speed = on ? 0 : (Q.on && !Q.dead ? 7 : 0); };

    /* ---------- Erzeugen ---------- */
    function addMonster(type, lane, z) {
        var d = MONS[type], th = themeOf(zoneOf(Q.dist - z)), g, ob = false;
        if (d.ob) { g = W.getObstacle(d.ob, d.len || 0, d.th || th); ob = true; if ((type === 'flamme' || type === 'geysir') && g.userData.ball) g.userData.ball.position.y = 1.0; }
        else if (type === 'brumm' || type === 'bat') { g = W.getObstacle(type, 0, th); ob = true; }
        else if (type === 'boss') { g = W.getObstacle('brumm', 0, th); ob = true; g.scale.setScalar(2.3); }
        else g = take(type);
        if (d.boss) g.scale.setScalar(1.3);
        if (!Q.seenMon[type] && d.tip) { Q.seenMon[type] = true; cb.onNewMonster && cb.onNewMonster(d); }
        var hpMul = 1 + Math.min(Q.t, 480) / 100 + Q.loop * 1.0 + Math.max(0, Q.squad - 10) * 0.012;   // wird mit Zeit, Runde und Truppgröße zäher
        var hp = d.hazard ? Infinity : Math.ceil(d.hp * hpMul);
        var m = { type: type, lane: lane, x: LANES[lane], z: z, hp: hp, maxhp: hp, d: d, g: g, ob: ob, hop: 0, hopT: rnd(0.4, 1), fadeT: rnd(0.8, 1.6), faded: false };
        if (g.userData.mat) g.userData.mat.opacity = 0.85;
        if (g.userData.flash) g.userData.flash.forEach(function (mt) { mt.emissive.setHex(0x000000); });
        g.position.set(m.x, 0, z);
        monsters.push(m);
        return m;
    }
    function addGate(lane, z, kind, val) {
        var g = take('gate'), o = { lane: lane, x: LANES[lane], z: z, kind: kind, val: val, base: val, hits: 0, g: g, shown: '' };
        g.position.set(o.x, 0, z);
        gates.push(o); updGate(o);
        return o;
    }
    function updGate(o) {
        var good = o.kind === 'mul' || o.val > 0;
        var txt = o.kind === 'mul' ? '×' + o.val : (o.val > 0 ? '+' : '−') + Math.abs(Math.round(o.val));
        if (txt === o.shown) return;
        o.shown = txt;
        o.g.userData.pane.material.color.set(good ? (o.kind === 'mul' ? 0x22c55e : 0x3b82f6) : 0xef4444);
        drawLabel(o.g, txt, good ? (o.kind === 'mul' ? '#1fb04f' : '#2563eb') : '#e2483d');
    }
    /* Shop-Truhe: aufschießen → Shop öffnet sich (bezahlt wird mit dem Gold dieses Laufs) */
    function addCrate(lane, z, easy) {
        var hp = easy ? 6 : Math.ceil((10 + Q.loop * 12) * (1 + Q.weapon * 0.25));
        var g = take('crate'), c = { lane: lane, x: LANES[lane], z: z, hp: hp, maxhp: hp, g: g, shown: -1 };
        g.position.set(c.x, 0, z);
        crates.push(c); updCrate(c);
        return c;
    }
    function updCrate(c) { var v = Math.ceil(c.hp); if (v === c.shown) return; c.shown = v; drawLabel(c.g, '🛒 ' + v, '#7c3aed'); }

    function spawnWave() {
        var z = -110, zl = zoneOf(Q.dist - z), diff = Math.min(1.5, Q.t / 150) + Q.loop * 0.4;
        if (Q.boss) { packIn(pick([0, 1, 2]), z, zl, 0); return; }   // während des Bosskampfs nur kleine Monster
        if (Q.t > 18 && Q.hazT <= 0 && Math.random() < Math.min(0.34, 0.15 + diff * 0.08)) { spawnHazard(z, zl, diff); return; }
        if ((zl === 1 || zl === 4) && Math.random() < 0.24) {                  // Geister-Schwarm (Mine und Hölle)
            var gn = 2 + Math.floor(Math.random() * (2 + diff * 2));
            for (var gi = 0; gi < gn; gi++) addMonster('geist', pick([0, 1, 2]), z - gi * 4);
            cb.onGhosts && cb.onGhosts(); return;
        }
        if (Q.t > 40 && Math.random() < (zl === 4 ? 0.22 : 0.08 + diff * 0.04)) {   // Knallkopf-Kette
            var kl = pick([0, 1, 2]), kn = 1 + Math.floor(Math.random() * (zl === 4 ? 3 : 2));
            for (var ki = 0; ki < kn; ki++) addMonster('knall', ki ? pick([0, 1, 2]) : kl, z - ki * 5);
            if (Math.random() < 0.5) packIn(pick([0, 1, 2].filter(function (x) { return x !== kl; })), z - 3, zl, diff);
            return;
        }
        var r = Math.random();
        var lanes = [0, 1, 2].sort(function () { return Math.random() - 0.5; });
        if (Q.t > 35 && Math.random() < 0.12 + diff * 0.08) {          // Monster-Wand über alle Spuren
            [0, 1, 2].forEach(function (l) { packIn(l, z - l * 3, zl, diff * 0.6); });
            if (Math.random() < 0.4 + diff * 0.2) addMonster('koloss', pick([0, 1, 2]), z - 12);
            return;
        }
        if (r < 0.22) {                                         // Tor-Entscheidung: gut / schlecht / Monster
            var good = Math.random() < 0.25 ? ['mul', 2] : ['add', 3 + Math.floor(Math.random() * 4) + Q.loop * 2];
            addGate(lanes[0], z, good[0], good[1]);
            if (Math.random() < 0.85) addGate(lanes[1], z, 'add', -(1 + Math.floor(Math.random() * (2 + diff * 2))));
            else packIn(lanes[1], z, zl, diff);
            packIn(lanes[2], z - 6, zl, diff);
        } else if (r < 0.55) {                                  // Rudel in einer Spur
            packIn(lanes[0], z, zl, diff);
            if (Math.random() < 0.3 + diff * 0.3) packIn(lanes[1], z - 8, zl, diff);
        } else if (r < 0.75) {                                  // starkes Einzelmonster
            addMonster(Q.t > 20 && Math.random() < 0.4 + diff * 0.35 ? 'koloss' : 'brumm', lanes[0], z);
            if (Q.t > 40 && Math.random() < diff * 0.5) addMonster('koloss', lanes[1], z - 10);
            if (Math.random() < 0.5) addMonster('krabbler', lanes[1], z - 4);
        } else {                                               // Fledermaus-Schwarm
            var n = 2 + Math.floor(Math.random() * (2 + diff * 3));
            for (var i = 0; i < n; i++) addMonster('bat', pick([0, 1, 2]), z - i * 3);
        }
    }
    /* Hindernis-Welle: blockiert 1–2 Spuren, eine bleibt immer frei */
    function spawnHazard(z, zl, diff) {
        var type = HAZ_OF_ZONE[zl], lanes = [0, 1, 2].sort(function () { return Math.random() - 0.5; });
        Q.hazT = 3.2;
        addMonster(type, lanes[0], z);
        var r = Math.random();
        if (r < 0.3 + diff * 0.25) addMonster(type, lanes[1], z - 3);                // zwei Spuren dicht
        else if (r < 0.75) packIn(lanes[1], z - 5, zl, diff * 0.7);                  // daneben Monster: schießen oder ausweichen?
        else addGate(lanes[1], z - 4, 'add', 2 + Math.floor(Math.random() * 3) + Q.loop);   // Belohnung neben der Gefahr
        if (!Q.seenHaz[type]) { Q.seenHaz[type] = true; cb.onHazard && cb.onHazard(MONS[type]); }
    }
    function packIn(lane, z, zl, diff) {
        var n = 2 + Math.floor(Math.random() * (Q.t < 40 ? 2 : 2 + diff * 3));
        var base = zl === 4 ? 'skelett' : 'krabbler';
        for (var i = 0; i < n; i++) {
            var tp = base;
            if (i === n - 1) { if (zl === 1 && Math.random() < 0.5) tp = 'brumm'; else if (Q.t > 40 && Math.random() < (zl === 4 ? 0.35 : 0.12)) tp = 'knall'; }   // Rudel-Ende: Brummklotz (Mine) oder Knallkopf
            addMonster(tp, lane, z - i * 2.4);
        }
    }
    function spawnBoss() {
        var zl = zoneOf(Q.dist);
        if (zl === 4) {                                         // Totenkopf-Hölle: der Knochenkönig
            var km = addMonster('koenig', 1, -105);
            Q.boss = { m: km, kind: 'koenig', icon: '💀', hp: km.hp, maxhp: km.maxhp, name: 'Knochenkönig' + (Q.loop ? ' Stufe ' + (Q.loop + 1) : ''), phase: 'walk', atkT: 2.0, n: 0 };
            cb.onBoss && cb.onBoss(Q.boss); return;
        }
        if (zl === 3) {                                         // Drachenschlucht: der Drache ist der Endgegner
            var hp = Math.ceil(420 * (1 + Q.loop * 1.0));
            Q.boss = { dragon: true, icon: '🐉', hp: hp, maxhp: hp, spit: 2.5, name: 'Der Drache' + (Q.loop ? ' Stufe ' + (Q.loop + 1) : '') };
            W.dragonOn(true);
        } else {
            var kind = BOSS_ORDER[Q.loop % 3][zl], m = addMonster(kind, 1, -105);
            Q.boss = { m: m, kind: kind, icon: MONS[kind].icon, hp: m.hp, maxhp: m.maxhp, name: MONS[kind].name + (Q.loop ? ' Stufe ' + (Q.loop + 1) : ''),
                phase: 'walk', atkT: 2.2, shieldT: 2.5, shield: false, n: 0 };
        }
        cb.onBoss && cb.onBoss(Q.boss);
    }

    /* Boss-Angriffe während er vor dir steht */
    function bossAI(dt) {
        var B = Q.boss; if (!B || B.dragon || !B.m) return;
        var m = B.m, L = Q.loop;
        if (B.kind === 'golem') {                                    // Schild: an = unverwundbar, wirft Splitter
            B.shieldT -= dt;
            if (B.shieldT <= 0) { B.shield = !B.shield; B.shieldT = B.shield ? 2.2 + L * 0.3 : 3.6; m.g.userData.shield.visible = B.shield; cb.onShield && cb.onShield(B.shield); }
        }
        if (B.phase !== 'hold') return;
        B.atkT -= dt; if (B.atkT > 0) return;
        B.n++;
        if (B.kind === 'frosti') {                                   // Schneeball-Würfe, jeder 3. über zwei Spuren
            B.atkT = Math.max(0.75, 1.6 - L * 0.2);
            if (B.n % 3 === 0) { var fr = pick([0, 1, 2]); [0, 1, 2].forEach(function (l) { if (l !== fr) addMonster('wurf', l, m.z + 2); }); }
            else addMonster('wurf', Math.random() < 0.65 ? Q.lane : pick([0, 1, 2]), m.z + 2);
            cb.onThrow && cb.onThrow();
        } else if (B.kind === 'boss') {                              // ruft Krabbler und schickt Loren
            B.atkT = Math.max(1.4, 2.6 - L * 0.3);
            var ln = pick([0, 1, 2]); packIn(ln, m.z + 3, 1, 0.3 + L * 0.2);
            if (B.n % 2 === 0) addMonster('lore', pick([0, 1, 2].filter(function (x) { return x !== ln; })), -100);
            cb.onThrow && cb.onThrow();
        } else if (B.kind === 'koenig') {                            // Feuerschädel-Salven, ruft Skelette und Knallköpfe; ab halber Kraft wütend
            if (!B.rage && m.hp < m.maxhp / 2) { B.rage = true; cb.onRage && cb.onRage(B); }
            B.atkT = Math.max(0.7, 1.4 - L * 0.15) * (B.rage ? 0.7 : 1);
            if (B.n % 4 === 0) { var sl = pick([0, 1, 2]); packIn(sl, m.z + 3, 4, 0.4 + L * 0.2); addMonster('knall', pick([0, 1, 2].filter(function (x) { return x !== sl; })), m.z + 3); }
            else { var fs = pick([0, 1, 2]); [0, 1, 2].forEach(function (l) { if (l !== fs) addMonster('schaedel', l, m.z + 2); }); }
            cb.onThrow && cb.onThrow();
        } else if (B.kind === 'golem') {                             // Splitter-Salven, solange das Schild an ist
            if (!B.shield) { B.atkT = 0.3; return; }
            B.atkT = Math.max(0.8, 1.3 - L * 0.15);
            var free = pick([0, 1, 2]); [0, 1, 2].forEach(function (l) { if (l !== free && Math.random() < 0.8) addMonster('splitter', l, m.z + 2); });
            cb.onThrow && cb.onThrow();
        }
    }

    /* ---------- Schritt ---------- */
    var m4 = null, q4 = null, s4 = null, p4 = null, e4 = null;
    Q.step = function (dt) {
        if (!Q.on || Q.paused) return;
        if (!m4) { m4 = new T.Matrix4(); q4 = new T.Quaternion(); s4 = new T.Vector3(); p4 = new T.Vector3(); e4 = new T.Euler(); }
        var now = W.time();
        if (Q.dead) {
            Q.deadT += dt; W.speed = Math.max(0, W.speed - dt * 20);
            W.pose(W.player, dt, 'fall');
            drawSquad(now, 0);
            if (Q.deadT > 1.4 && !Q.ended) { Q.ended = true; Q.on = false; W.speed = 0; cb.onEnd && cb.onEnd(result()); }
            return;
        }
        Q.t += dt;
        var spd = Q.boss ? 3.5 : 7 + Math.min(4, Q.loop);       // beim Boss langsamer vorrücken
        W.speed = spd;
        Q.dist += spd * dt;
        // Zonen der Reise
        var z = zoneOf(Q.dist), nb = (Math.floor(Q.dist / ZONE_LEN) + 1) * ZONE_LEN;
        W.setZoneAhead(zoneOf(Q.dist + 240), nb - Q.dist);
        if (z !== Q.zone) {
            Q.zone = z; W.setZone(z);
            var lp = Math.floor(Q.dist / LOOP_LEN);
            if (lp > Q.loop) { Q.loop = lp; W.setRoundLook(lp); cb.onLoop && cb.onLoop(lp, W.LOOKS[lp % W.LOOKS.length].name); }
            cb.onZone && cb.onZone(z);
        }
        // Boss am Ende jeder Zone
        var key = Q.loop + ':' + z;
        if (!Q.boss && (Q.dist % ZONE_LEN) > ZONE_LEN - 70 && !Q.bossDone[key]) { Q.bossDone[key] = true; spawnBoss(); }
        // Trupp
        Q.x += (LANES[Q.lane] - Q.x) * (1 - Math.exp(-dt * 12));
        W.player.root.position.set(Q.x, 0, 0);
        W.pose(W.player, dt, 'run', 9);
        drawSquad(now, dt);
        // Wellen
        Q.spawnT -= dt; Q.hazT -= dt;
        if (Q.spawnT <= 0 && (!Q.boss || Math.random() < 0.35)) {
            Q.spawnT = Math.max(1.0 - Math.min(0.25, Q.loop * 0.08), 2.2 - Math.min(1.0, Q.t / 300) - Q.loop * 0.15) * (Q.boss ? 1.8 : 1);   // wird stetig dichter, auch in späten Runden
            spawnWave();
        }
        var lp2 = Q.dist % LOOP_LEN;
        if (!Q.tunnelCrate[Q.loop] && lp2 > ZONE_LEN - 140 && lp2 < ZONE_LEN) {
            Q.tunnelCrate[Q.loop] = true;
            if (addCrate(Q.lane, -80, true)) cb.onCrate && cb.onCrate(true);
        }
        Q.crateT -= dt;
        if (Q.crateT <= 0 && !Q.boss) { Q.crateT = rnd(26, 36); if (addCrate(pick([0, 1, 2]), -110)) cb.onCrate && cb.onCrate(false); }
        // Drache
        if (Q.boss && Q.boss.dragon) {
            Q.boss.spit -= dt;
            if (Q.boss.spit <= 0) {
                Q.boss.spit = Math.max(0.9, 1.9 - Q.loop * 0.2); Q.spits++;
                var ln = Math.random() < 0.55 ? Q.lane : pick([0, 1, 2]); W.dragonSpit(ln);
                if (Q.spits % 4 === 0) { [0, 1, 2].forEach(function (l) { if (l !== ln) addMonster('flamme', l, -72); }); }   // Flammenwand: nur eine Spur bleibt frei
                else addMonster('feuer', ln, -70);
                cb.onSpit && cb.onSpit();
            }
        }
        bossAI(dt);
        Q.inv = Math.max(0, Q.inv - dt);
        fire(dt);
        moveAll(dt, spd, now);
        hits();
        Q.score = Math.floor(Q.dist) + Q.kills * 10;
    };
    function fire(dt) {
        var w = Q.WEAPONS[Q.weapon];
        Q.fireT -= dt;
        if (Q.fireT > 0) return;
        Q.fireT = 1 / (w.rate * (1 + Q.rateBonus * 0.12));
        var shooters = Math.min(Q.squad, 8), dmgMul = (1 + Math.sqrt(Math.max(0, Q.squad - 8)) * 0.2) * (1 + Q.stars * STAR_BONUS);   // max. 8 sichtbare Schützen, größerer Trupp = stärkere Schüsse
        for (var i = 0; i < shooters; i++) {
            var sp = slotPos(i - 1);
            for (var k = 0; k < w.per; k++) {
                if (bullets.length >= MAXB) break;
                var vx = w.spread ? (i % 3 - 1) * 5 : 0;
                bullets.push({ x: sp.x + (k ? 0.25 : 0) * (k % 2 ? 1 : -1), y: 1.3, z: sp.z - 0.6, vx: vx, w: w, mul: dmgMul, pierce: w.pierce || 0, alive: true });
            }
        }
        cb.onShot && cb.onShot();
    }
    /* Position im Trupp: −1 = Anführer (Avatar), 0.. = Wächter in Reihen zu dritt dahinter */
    function slotPos(i) {
        if (i < 0) return { x: Q.x, z: 0 };
        var row = Math.floor(i / 3) + 1, c = i % 3;
        return { x: Q.x + (c - 1) * 0.66, z: row * 0.78 };
    }
    function drawSquad(now, dt) {
        var n = Math.min(Math.max(0, Q.squad - 1), MAXS), S = soldierMesh;
        for (var i = 0; i < n; i++) {
            var p = slotPos(i), bob = Math.abs(Math.sin(now * 10 + i)) * 0.1, sc = 0.62;
            q4.identity();
            p4.set(p.x, 0.36 * sc / 0.8 + bob, p.z); s4.set(0.5 * sc, 0.72 * sc, 0.4 * sc); m4.compose(p4, q4, s4); S.legs.setMatrixAt(i, m4);
            p4.set(p.x, 0.95 * sc / 0.8 + bob, p.z); s4.set(0.8 * sc, 0.75 * sc, 0.42 * sc); m4.compose(p4, q4, s4); S.body.setMatrixAt(i, m4);
            e4.set(0, Math.PI, 0); q4.setFromEuler(e4);
            p4.set(p.x, 1.48 * sc / 0.8 + bob, p.z); s4.set(0.58 * sc, 0.5 * sc, 0.5 * sc); m4.compose(p4, q4, s4); S.head.setMatrixAt(i, m4);
            q4.identity();
            p4.set(p.x, 1.74 * sc / 0.8 + bob, p.z); s4.set(0.66 * sc, 0.2 * sc, 0.58 * sc); m4.compose(p4, q4, s4); S.helm.setMatrixAt(i, m4);
            p4.set(p.x + 0.26, 1.05 * sc / 0.8 + bob, p.z - 0.3); s4.set(0.14, 0.14, 0.6); m4.compose(p4, q4, s4); S.gun.setMatrixAt(i, m4);
        }
        Object.keys(S).forEach(function (k) { S[k].count = n; S[k].instanceMatrix.needsUpdate = true; });
    }
    function moveAll(dt, spd, now) {
        // Geschosse
        var n = 0, w;
        for (var i = bullets.length - 1; i >= 0; i--) {
            var b = bullets[i];
            if (!b.alive || b.z < -(Q.boss ? (Q.boss.dragon ? 100 : Math.max(b.w.range, 52)) : b.w.range)) { bullets.splice(i, 1); continue; }   // begrenzte Reichweite: Monster kommen näher
            b.z -= b.w.speed * dt; b.x += b.vx * dt;
        }
        bulletMesh.material.color.set(Q.WEAPONS[Q.weapon].color);
        for (var j = 0; j < bullets.length && n < MAXB; j++) {
            var bb = bullets[j]; w = bb.w;
            p4.set(bb.x, bb.y, bb.z); q4.identity();
            if (w.id === 'rocket') s4.set(0.3, 0.3, 0.9); else if (w.id === 'laser') s4.set(0.12, 0.12, 1.6); else if (w.id === 'thunder') s4.set(0.26, 0.26, 1.5); else s4.set(0.2, 0.2, 0.55);
            m4.compose(p4, q4, s4); bulletMesh.setMatrixAt(n++, m4);
        }
        bulletMesh.count = n; bulletMesh.instanceMatrix.needsUpdate = true;
        // Monster
        for (var k = monsters.length - 1; k >= 0; k--) {
            var m = monsters[k], B = Q.boss;
            if (B && B.m === m) {                                // Boss: anlaufen → stehen und angreifen → losstürmen
                if (B.phase === 'walk') { m.z += (spd + 8) * dt; if (m.z >= -38) { m.z = -38; B.phase = 'hold'; B.holdT = Math.min(24, 15 + Q.loop * 2); } }
                else if (B.phase === 'hold') { B.holdT -= dt; if (B.holdT <= 0) { B.phase = 'charge'; if (B.shield) { B.shield = false; m.g.userData.shield.visible = false; } cb.onBossCharge && cb.onBossCharge(B); } }
                else m.z += (spd + 9 + Q.loop) * dt;
                m.hopT -= dt;
                if (m.hopT <= 0) { m.hopT = B.phase === 'charge' ? 0.7 : rnd(2.2, 3.6); m.lane = B.phase === 'charge' || Math.random() < 0.6 ? Q.lane : pick([0, 1, 2]); }
            } else m.z += (spd + m.d.speed) * dt;
            if (m.type === 'bat' && m.z < -35) {                 // Fledermäuse wechseln in der Ferne die Spur
                m.hopT -= dt; if (m.hopT <= 0) { m.hopT = rnd(0.8, 1.4); m.lane = m.lane === 1 ? pick([0, 2]) : 1; }
            }
            if (m.type === 'geist') {                            // erscheint und verschwindet, schwebt zur Spur des Trupps
                m.fadeT -= dt;
                if (m.fadeT <= 0) { m.faded = !m.faded; m.fadeT = m.faded ? 0.8 : rnd(1.1, 1.7); m.g.userData.mat.opacity = m.faded ? 0.12 : 0.85; }
                m.hopT -= dt; if (m.hopT <= 0 && m.z < -15) { m.hopT = rnd(1.2, 2.2); m.lane = Math.random() < 0.55 ? Q.lane : pick([0, 1, 2]); }
            }
            if (m.type === 'knall' && m.z > -16) {               // blinkt kurz vor der Explosion
                var fl = Math.sin(now * 28) > 0 ? 0xffffff : 0x000000; m.g.userData.flash.forEach(function (mt) { mt.emissive.setHex(fl); });
                if (m.z > -3) {
                    var dxk = Math.abs(m.x - Q.x);
                    explode(m.x, m.z);
                    if (dxk < 1.6) hurt(1, m); else if (dxk < 3.2) { m.half = true; hurt(1, m); }
                    killMonster(k, false); continue;
                }
            }
            m.x += (LANES[m.lane] - m.x) * (1 - Math.exp(-dt * 4));
            var hop = (m.type === 'brumm' || m.type === 'boss') ? Math.abs(Math.sin(now * 5 + k)) * (m.type === 'boss' ? 0.8 : 0.5) : 0;
            m.g.position.set(m.x, 0, m.z);
            if (m.g.userData.body) m.g.userData.body.position.y = hop;
            if (m.g.userData.anim) { if (m.ob) m.g.userData.anim(dt, now); else m.g.userData.anim(now); }
            if (m.g.userData.bar) { var f = Math.max(0.01, m.hp / m.maxhp); m.g.userData.bar.scale.x = m.g.userData.barW * f; m.g.userData.bar.position.x = -m.g.userData.barW * (1 - f) / 2; }
            // erreicht den Trupp
            if (m.z > -0.6 - m.d.size / 2) {
                if (Math.abs(m.x - Q.x) < (m.type === 'koloss' || m.d.boss ? 2.2 : m.d.hazard ? 1.5 : 1.4)) { hurt(Math.round((m.d.power || 0) * (1 + Q.loop * 0.3 + Math.min(0.6, Q.t / 400))), m); }
                if (m.d.boss && Q.boss && Q.boss.m === m) { Q.boss = null; cb.onBossEnd && cb.onBossEnd(false); }
                killMonster(k, false); continue;
            }
        }
        // Tore
        for (var g = gates.length - 1; g >= 0; g--) {
            var o = gates[g]; o.z += spd * dt; o.g.position.z = o.z;
            o.g.userData.pane.material.opacity = 0.35 + Math.sin(now * 5) * 0.1;
            if (o.z > -0.2) {
                if (o.lane === Q.lane) {
                    var before = Q.squad;
                    if (o.kind === 'mul') Q.squad = Math.min(MAX_SQUAD, Math.round(Q.squad * o.val));
                    else Q.squad = Math.max(0, Math.min(MAX_SQUAD, Q.squad + Math.round(o.val)));
                    Q.maxSquad = Math.max(Q.maxSquad, Q.squad); Q.stats.maxSquad = Q.maxSquad;
                    if (Q.squad > before) Q.stats.gatesGood++;
                    cb.onGate && cb.onGate(Q.squad - before);
                    W.burst(o.x, 1.5, -0.5, Q.squad >= before ? ['#5ef2ff', '#ffffff', '#3b82f6'] : ['#ef4444', '#ffffff'], 24, 5);
                    if (Q.squad <= 0) { die(); free(o.g); gates.splice(g, 1); return; }
                }
                free(o.g); gates.splice(g, 1);
            }
        }
        // Kisten
        for (var c = crates.length - 1; c >= 0; c--) {
            var cr = crates[c]; cr.z += spd * dt; cr.g.position.z = cr.z; cr.g.rotation.y = Math.sin(now * 2) * 0.15;
            if (cr.z > 2) { free(cr.g); crates.splice(c, 1); }
        }
    }
    function hits() {
        var dragonLane = -1;
        if (Q.boss && Q.boss.dragon) { var mo = W.dragonMouth(); dragonLane = mo.x < -1.3 ? 0 : mo.x > 1.3 ? 2 : 1; }
        for (var i = 0; i < bullets.length; i++) {
            var b = bullets[i]; if (!b.alive) continue;
            var dmg = b.w.dmg * (b.mul || 1);
            // Monster
            for (var k = 0; k < monsters.length; k++) {
                var m = monsters[k], r = m.d.size * 0.55 + 0.25;
                if (m.d.hazard || m.faded) continue;                  // Hindernisse sind unzerstörbar, unsichtbare Geister nicht treffbar
                if (Math.abs(b.x - m.x) < r && b.z < m.z + m.d.size * 0.5 && b.z > m.z - m.d.size * 0.5 - 1.2) {
                    if (Q.boss && Q.boss.shield && Q.boss.m === m) {    // Golem-Schild schluckt Schüsse
                        b.alive = false; if (Math.random() < 0.15) W.burst(b.x, 2.5, m.z + 1.6, ['#5ef2ff', '#ffffff'], 3, 3); break;
                    }
                    if (b.w.splash) {
                        monsters.forEach(function (o) { if (!o.d.hazard && !o.faded && !(Q.boss && Q.boss.shield && Q.boss.m === o) && Math.abs(o.x - b.x) < b.w.splash && Math.abs(o.z - m.z) < b.w.splash) o.hp -= dmg; });
                        W.burst(b.x, 1.2, m.z, ['#ffffff', '#ffb703', '#ff8a3d'], 12, 6);
                    } else m.hp -= dmg;
                    if (b.pierce > 0) b.pierce--; else b.alive = false;
                    if (!b.alive) break;
                }
            }
            if (!b.alive) continue;
            // Tore anschießen: Schüsse fliegen durch, +Tore wachsen dabei, −Tore werden besser
            for (var g = 0; g < gates.length; g++) {
                var o = gates[g];
                if (b.gate !== o && Math.abs(b.x - o.x) < 1.1 && Math.abs(b.z - o.z) < 0.9) {
                    b.gate = o;
                    if (o.kind === 'add' && o.val < o.base + 4) { o.val = Math.min(o.base + 4, o.val + 0.03); updGate(o); }
                }
            }
            // Kisten
            for (var c = 0; c < crates.length; c++) {
                var cr = crates[c];
                if (Math.abs(b.x - cr.x) < 1.2 && b.z < cr.z + 1 && b.z > cr.z - 2.2) {
                    cr.hp -= dmg; b.alive = false; updCrate(cr);
                    if (cr.hp <= 0) {
                        var bonus = 10 * (1 + Q.loop); Q.gold += bonus;
                        W.burst(cr.x, 1.2, cr.z, ['#ffd23f', '#a855f7', '#ffffff'], 30, 7);
                        free(cr.g); crates.splice(c, 1);
                        Q.shopPending = true; cb.onShop && cb.onShop(bonus);
                    }
                    break;
                }
            }
            if (!b.alive) continue;
            // Drache: Schüsse in seiner Spur treffen ihn in der Ferne
            if (dragonLane >= 0 && Q.boss && b.z < -68 && Math.abs(b.x - LANES[dragonLane]) < 1.6) {
                Q.boss.hp -= dmg; b.alive = false; Q.dragonHits++;
                if (Q.dragonHits % 6 === 0) { var mo2 = W.dragonMouth(); W.burst(mo2.x, mo2.y, mo2.z - 3, ['#26c9b7', '#ffcf5a', '#ffffff'], 6, 4); }
                if (Q.boss.hp <= 0) {
                    var mo3 = W.dragonMouth(); W.burst(mo3.x, mo3.y, mo3.z - 4, ['#26c9b7', '#ff8a3d', '#ffcf5a', '#ffffff'], 60, 9);
                    W.dragonOn(false); Q.gold += 150; Q.kills += 20; Q.stats.dragon++; Q.stats.bosses++;
                    Q.boss = null; cb.onBossEnd && cb.onBossEnd(true, 150);
                }
            }
        }
        for (var k2 = monsters.length - 1; k2 >= 0; k2--) {
            var mm = monsters[k2];
            if (Q.boss && Q.boss.m === mm) Q.boss.hp = mm.hp;
            if (mm.hp <= 0) {
                if (mm.d.boom && !mm.boomed) { mm.boomed = true; explode(mm.x, mm.z, true); }
                if (Q.boss && Q.boss.m === mm) { Q.boss = null; Q.stats.bosses++; Q.gold += mm.d.gold; cb.onBossEnd && cb.onBossEnd(true, mm.d.gold); }
                else Q.gold += mm.d.gold * (1 + Q.loop);
                Q.kills++;
                killMonster(k2, true);
            }
        }
    }
    /* Explosion: Partikel und – wenn abgeschossen – Schaden an Monstern ringsum (Kettenreaktion!) */
    function explode(x, z, byShot) {
        W.burst(x, 1.2, z, ['#ff3b1f', '#ffb703', '#ffe14d', '#ffffff', '#1f1f1f'], 40, 9);
        W.shake(byShot ? 0.35 : 1.0); cb.onBoom && cb.onBoom(byShot);
        if (!byShot) return;
        var dmg = 30 + Q.loop * 25;
        monsters.forEach(function (o) { if (!o.d.hazard && !o.faded && Math.abs(o.x - x) < 3.2 && Math.abs(o.z - z) < 3.5) o.hp -= o.d.boss ? dmg * 0.3 : dmg; });
    }
    function killMonster(k, byShot) {
        var m = monsters[k];
        if (byShot) { W.burst(m.x, 1.0, m.z, m.type === 'krabbler' ? ['#b8e85a', '#2f7d32', '#ffd23f'] : m.type === 'feuer' ? ['#ffb703', '#ff6a00'] : m.type === 'frosti' ? ['#ffffff', '#c7d7f0', '#ff8a3d'] : m.type === 'geist' ? ['#f2f4ff', '#8fa0ff', '#ffffff'] : (m.type === 'skelett' || m.type === 'koenig') ? ['#efe6d2', '#ff3b1f', '#ffffff'] : ['#a78bfa', '#ffd23f', '#ffffff'], m.d.boss ? 60 : 10, m.d.boss ? 9 : 4); cb.onKill && cb.onKill(m.type); }
        if (m.ob) W.freeObstacle(m.g); else free(m.g);
        monsters.splice(k, 1);
    }
    function hurt(n, m) {
        var big = m.type === 'koloss' || m.d.boss;
        if (Q.shieldHits > 0 && !(m.d.boss && Q.boss && Q.boss.m === m)) {   // Schutzschild aus dem Shop fängt Treffer ab
            if (Q.inv > 0) return;
            Q.shieldHits--; Q.inv = 0.5; W.player.shield.visible = Q.shieldHits > 0;
            W.burst(Q.x, 1.6, -0.5, ['#a855f7', '#ffffff'], 16, 5); cb.onShieldHit && cb.onShieldHit(Q.shieldHits); return;
        }
        if (m.d.boom) {                                         // Knallkopf explodiert neben dir: großer Verlust (daneben: halb)
            n = Math.max(m.half ? 3 : 6, Math.ceil(Q.squad * (m.half ? 0.15 : 0.3)));
        } else if (m.d.hazard) {                                // Hindernis gerammt: kostet einen Anteil des Trupps
            if (Q.inv > 0) return;
            Q.inv = 0.5; n = Math.max(3, Math.ceil(Q.squad * (m.d.small ? 0.2 : 0.3)));
        } else if (!big && Q.inv > 0) return;                   // kurze Schutzzeit: ein Rudel löscht nicht den ganzen Trupp aus
        else if (!big) { Q.inv = 0.25; n += Math.floor(Q.squad * 0.05); }   // großer Trupp = mehr Verluste
        else n = Math.max(4, Math.min(n + Math.floor(Q.squad * 0.12), Math.ceil(Q.squad * (m.d.boss ? 0.6 : 0.5))));
        Q.squad = Math.max(0, Q.squad - n);
        W.shake(0.7); W.burst(Q.x, 1.3, 0, ['#ef4444', '#ffffff', '#ffb703'], 20, 6);
        cb.onHurt && cb.onHurt(n, m.type);
        if (Q.squad <= 0) die();
    }
    function die() {
        if (Q.dead) return;
        Q.dead = true; Q.deadT = 0; Q.ended = false; Q.squad = 0;
        W.shake(1.2);
        cb.onCrash && cb.onCrash();
    }
    function result() {
        return { score: Q.score, dist: Math.floor(Q.dist), gold: Q.gold, kills: Q.kills, loop: Q.loop, zone: Q.zone, stats: Q.stats, weapon: Q.weapon, maxSquad: Q.maxSquad };
    }
    Q.result = result;
    /* ---------- Shop ---------- */
    Q.shopItems = function () {
        var out = [], PM = 1 + Q.loop * 0.6;          // Preise steigen mit jeder Runde
        for (var i = 1; i < Q.WEAPONS.length; i++) {
            var w = Q.WEAPONS[i], own = !!Q.owned[i];
            var wp = Math.round(w.price * PM / 5) * 5;
            out.push({ id: 'w' + i, icon: w.icon, name: w.name, desc: own ? (Q.weapon === i ? 'ausgerüstet' : 'ausrüsten') : WDESC[w.id], price: own ? 0 : wp, own: own, on: Q.weapon === i, can: own || Q.gold >= wp });
        }
        var sq = Math.round((30 + Q.bought.squad * 25) * PM), st = Math.round((180 + Q.stars * 150) * PM), sh = Math.round((80 + Q.bought.shield * 30) * PM);
        out.push({ id: 'squad', icon: '👥', name: '+6 Wächter', desc: 'sofort dazu', price: sq, can: Q.gold >= sq && Q.squad < MAX_SQUAD });
        out.push({ id: 'shield', icon: '🛡️', name: 'Schutzschild', desc: Q.shieldHits ? 'aktiv: ' + Q.shieldHits + ' Treffer' : 'blockt 2 Treffer', price: sh, can: Q.gold >= sh && Q.shieldHits === 0 });
        out.push({ id: 'star', icon: '⭐', name: 'Kraftstern', desc: Q.stars >= MAX_STARS ? 'voll (' + Q.stars + '/' + MAX_STARS + ')' : '+20 % Schaden (' + Q.stars + '/' + MAX_STARS + ')', price: Q.stars >= MAX_STARS ? 0 : st, max: Q.stars >= MAX_STARS, can: Q.stars < MAX_STARS && Q.gold >= st });
        return out;
    };
    var WDESC = { double: '2 Schüsse', laser: 'durchschlägt 3', spread: 'Fächer über alle Spuren', rocket: 'Explosion', thunder: 'Blitz mit Explosion' };
    Q.buy = function (id) {
        var it = Q.shopItems().filter(function (x) { return x.id === id; })[0];
        if (!it) return { ok: false, msg: '?' };
        if (it.max) return { ok: false, msg: 'Schon voll!' };
        if (!it.can) return { ok: false, msg: it.own ? '' : 'Noch ' + (it.price - Q.gold) + ' Gold fehlen' };
        Q.gold -= it.price;
        if (id.charAt(0) === 'w') {
            var wi = +id.slice(1); Q.owned[wi] = true; Q.weapon = wi; Q.stats.weapons = Math.max(Q.stats.weapons, wi);
            return { ok: true, msg: it.icon + ' ' + it.name + (it.price ? ' gekauft!' : ' ausgerüstet!') };
        }
        if (id === 'squad') { Q.bought.squad++; Q.squad = Math.min(MAX_SQUAD, Q.squad + 6); Q.maxSquad = Math.max(Q.maxSquad, Q.squad); Q.stats.maxSquad = Q.maxSquad; return { ok: true, msg: '👥 +6 Wächter!' }; }
        if (id === 'shield') { Q.bought.shield++; Q.shieldHits = 2; W.player.shield.visible = true; return { ok: true, msg: '🛡️ Schutzschild aktiv!' }; }
        if (id === 'star') { Q.stars++; return { ok: true, msg: '⭐ Kraftstern ' + Q.stars + '!' }; }
        return { ok: false, msg: '?' };
    };
    Q.closeShop = function () { Q.shopPending = false; };
    /* Bot-Einkauf für Balance-Tests: beste Waffe, dann Schild, Wächter, Sterne */
    Q.autoShop = function () {
        for (var i = Q.WEAPONS.length - 1; i > Q.weapon; i--) if (!Q.owned[i] && Q.gold >= Q.WEAPONS[i].price) { Q.buy('w' + i); break; }
        ['shield', 'squad', 'star'].forEach(function (k) { var it = Q.shopItems().filter(function (x) { return x.id === k; })[0]; if (it && it.can && Q.gold - it.price >= 20) Q.buy(k); });
        Q.closeShop();
    };
    Q._view = function () { return { monsters: monsters, gates: gates, crates: crates }; };
    Q.simulate = function (seconds, bot, dt) {
        dt = dt || 1 / 20; var steps = Math.round(seconds / dt);
        for (var i = 0; i < steps && Q.on && !Q.dead; i++) { if (Q.shopPending) Q.autoShop(); if (bot) bot(Q); var p = Q.paused; Q.paused = false; W.camMode('run'); W._animDragon(dt); Q.step(dt); Q.paused = p; }
        return result();
    };
})(window);
