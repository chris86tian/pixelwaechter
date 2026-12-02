/* Pixel-Wächter – 3D-Welt (Basis: PixelRunner-Engine, three.js r149)
   Alle Texturen werden hier im Code als 16×16-Pixelbilder erzeugt (eigene Gestaltung).
   Zonen: Wiese ↔ Mine. Hindernisse und Gegner: Mauer, Balken, Turm, Lore, Lava, Rollstein, Brummklotz, Fledermaus. */
(function (G) {
    'use strict';
    var T = G.THREE;
    var W = { ok: false, speed: 0, coins: [], LANES: [-2.6, 0, 2.6] };
    G.NSW = W;
    if (!T) return;

    var TV = /AFT|Android/i.test(navigator.userAgent);
    W.TV = TV;
    var SW = 1280, SH = 720;
    var renderer, scene, camera, canvas, hemi, sun;
    var geo = {}, texCache = {}, matCache = {};
    var trackTex = null, ground = null, slots = [], clouds = null, coinMesh = null, burst = null;
    var hooks = [], last = 0, time = 0;
    var camMode = 'title', shake = 0, snap = true;
    var cam = { x: 3, y: 3, z: -7, lx: 0, ly: 1.5, lz: 0, off: 0 };
    var pools = {};
    var zoneAhead = 0, skyFrom = 0, skyTo = 0, skyMix = 1;      // Reise-Zonen: 0 Wiese, 1 Mine, 2 Nebelwald, 3 Drachenschlucht
    var ZONES = [{ th: 'bonbon', sub: 0 }, { th: 'bonbon', sub: 1 }, { th: 'never', sub: 0 }, { th: 'never', sub: 1 }, { th: 'hell', sub: 0 }];   // 4 = Totenkopf-Hölle
    W.ZONES = ZONES;

    function col(h) { return new T.Color(h); }
    function lerp(a, b, k) { return a + (b - a) * k; }
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    W.hook = function (fn) { hooks.push(fn); };

    /* ================= Pixel-Texturen ================= */
    function rng(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
    function canvasOf(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function px(g, x, y, c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
    function noise(g, w, h, pal, r, x0, y0) { for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) px(g, (x0 || 0) + x, (y0 || 0) + y, pal[Math.floor(r() * pal.length)]); }
    var PAL = {
        grass: ['#4fd9a0', '#45cc94', '#5ce3ab', '#3fbf88', '#55dca5'],
        soil: ['#d07a55', '#c26c48', '#db8a63', '#b8643f'],
        stone: ['#8d97a8', '#7f899a', '#9aa4b4', '#737d8e', '#878fa0'],
        leaves: ['#ff8fc7', '#ff7ab8', '#ffa3d2', '#f06aa8'],
        leavesMint: ['#5ee6e0', '#47d6d0', '#79efe9', '#38c2bc'],
        leavesLime: ['#b8e85a', '#a6d94a', '#c8f070', '#94c93c'],
        log: ['#7a4a2a', '#6a3f23', '#86552f', '#5c361d'],
        plank: ['#d08a45', '#c47f3c', '#d99554', '#bb7636'],
        gold: ['#ffd23f', '#ffc61a', '#ffe066', '#f0b400'],
        lava: ['#ff5a1f', '#ff7b1a', '#ffb31a', '#e8400f', '#ffd166'],
        iron: ['#5b6170', '#4f5562', '#676d7c', '#454a56'],
        sand: ['#e6c98a', '#dcbc78', '#efd59c', '#d4b06a'],
        nightgrass: ['#3b1f6b', '#43237a', '#331a5e', '#4a2a85'],
        nightsoil: ['#2a1640', '#321a4c', '#231236', '#3a2056'],
        nightwood: ['#4b2e6e', '#40265f', '#563580', '#36204f'],
        nightleaves: ['#a64dff', '#9136f0', '#b866ff', '#7f2bd6'],
        crystal: ['#7c3aed', '#8b5cf6', '#a78bfa', '#6d28d9', '#c4b5fd'],
        basalt: ['#2b2540', '#332c4b', '#241f36', '#3a3254'],
        magma2: ['#ff2fa0', '#ff4fb8', '#ff7ad0', '#d81b84', '#ffb3e6'],
        nightsand: ['#6b4f9e', '#5f4590', '#7a5cae', '#54398a'],
        mushcap: ['#ff3fa4', '#f0308f', '#ff5cb5', '#d9267f'],
        scale: ['#1fb5a5', '#18a094', '#26c9b7', '#138b80'],
        belly: ['#ffcf5a', '#f5bd3a', '#ffdc7a'],
        wing: ['#ff8a3d', '#f97316', '#ffa25c', '#e8650f']
    };
    var GEN = {
        grass: function (g, r) { noise(g, 16, 16, PAL.grass, r); var fl = ['#ff7ab8', '#ffe14d', '#ffffff', '#b794ff']; for (var i = 0; i < 4; i++) { var x = Math.floor(r() * 15), y = Math.floor(r() * 15); px(g, x, y, fl[i]); } },
        soil: function (g, r) { noise(g, 16, 16, PAL.soil, r); },
        grassSide: function (g, r) { noise(g, 16, 16, PAL.soil, r); noise(g, 16, 4, PAL.grass, r); g.fillStyle = '#2fa87a'; g.fillRect(0, 4, 16, 1); for (var y = 7; y < 16; y += 4) for (var x = (y % 8 ? 2 : 6); x < 16; x += 8) px(g, x, y, '#a85434'); },
        stone: function (g, r) { noise(g, 16, 16, PAL.stone, r); for (var i = 0; i < 6; i++) { var x = Math.floor(r() * 15), y = Math.floor(r() * 15); px(g, x, y, '#646d7d'); px(g, x + 1, y, '#646d7d'); } },
        brick: function (g, r) {
            noise(g, 16, 16, PAL.stone, r);
            g.fillStyle = '#5a6273';
            for (var y = 0; y < 16; y += 4) { g.fillRect(0, y + 3, 16, 1); var off = (y / 4) % 2 ? 4 : 0; for (var x = off; x < 16; x += 8) g.fillRect(x, y, 1, 3); }
        },
        cobble: function (g, r) {
            g.fillStyle = '#5f6878'; g.fillRect(0, 0, 16, 16);
            for (var i = 0; i < 9; i++) {
                var x = (i % 3) * 5 + Math.floor(r() * 2), y = Math.floor(i / 3) * 5 + Math.floor(r() * 2), w = 4, h = 4;
                for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) px(g, (x + xx) % 16, (y + yy) % 16, pick(PAL.stone));
                px(g, x, y, '#b0b8c6');
            }
        },
        plank: function (g, r) {
            noise(g, 16, 16, PAL.plank, r);
            g.fillStyle = '#8a5326'; for (var y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1);
            for (var k = 0; k < 4; k++) { var x = (k * 7 + (k % 2) * 3) % 16; g.fillRect(x, k * 4, 1, 3); }
        },
        log: function (g, r) { for (var x = 0; x < 16; x++) { var c = PAL.log[(x * 3 + Math.floor(r() * 2)) % 4]; for (var y = 0; y < 16; y++) px(g, x, y, r() < 0.15 ? pick(PAL.log) : c); } },
        leaves: function (g, r) { noise(g, 16, 16, PAL.leaves, r); for (var i = 0; i < 8; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#ffffff'); },
        leavesMint: function (g, r) { noise(g, 16, 16, PAL.leavesMint, r); for (var i = 0; i < 8; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#ffffff'); },
        leavesLime: function (g, r) { noise(g, 16, 16, PAL.leavesLime, r); for (var i = 0; i < 8; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#ffffff'); },
        gold: function (g, r) { noise(g, 16, 16, PAL.gold, r); g.fillStyle = '#fff3b0'; g.fillRect(2, 2, 4, 2); g.fillRect(2, 4, 2, 2); g.fillStyle = '#c98f00'; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16); },
        ore: function (g, r) { GEN.stone(g, r); var cs = ['#2de0c8', '#ff6fd8']; for (var i = 0; i < 4; i++) { var x = 2 + Math.floor(r() * 11), y = 2 + Math.floor(r() * 11), c = cs[i % 2]; px(g, x, y, c); px(g, x + 1, y, c); px(g, x, y + 1, c); px(g, x + 1, y + 1, '#ffffff'); } },
        lava: function (g, r) { noise(g, 16, 16, PAL.lava, r); for (var i = 0; i < 10; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#fff1a8'); },
        iron: function (g, r) { noise(g, 16, 16, PAL.iron, r); g.fillStyle = '#2f333c'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillStyle = '#9aa1b0'; [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(function (p) { g.fillRect(p[0], p[1], 1, 1); }); },
        sand: function (g, r) { noise(g, 16, 16, PAL.sand, r); },
        cloth: function (g, r) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { var v = Math.floor(225 + r() * 30); px(g, x, y, 'rgb(' + v + ',' + v + ',' + v + ')'); } },
        brumm: function (g, r) {   // Brummklotz-Gesicht: Stein mit glühenden Augen und Brummel-Mund
            noise(g, 16, 16, ['#7c5cc4', '#6d4fb3', '#8a6ad1', '#5f43a0'], r);
            g.fillStyle = '#2a1a4a'; g.fillRect(2, 4, 5, 1); g.fillRect(9, 4, 5, 1);
            g.fillStyle = '#ffb703'; g.fillRect(3, 6, 3, 2); g.fillRect(10, 6, 3, 2); g.fillStyle = '#fff3b0'; g.fillRect(4, 6, 1, 1); g.fillRect(11, 6, 1, 1);
            g.fillStyle = '#2a1a4a'; g.fillRect(4, 11, 8, 2); g.fillStyle = '#ffffff'; g.fillRect(5, 11, 1, 1); g.fillRect(8, 11, 1, 1); g.fillRect(10, 11, 1, 1);
        },
        nightgrass: function (g, r) { noise(g, 16, 16, PAL.nightgrass, r); var gl = ['#5ef2ff', '#ff6bd6', '#c4b5fd']; for (var i = 0; i < 5; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), gl[i % 3]); },
        nightsoil: function (g, r) { noise(g, 16, 16, PAL.nightsoil, r); },
        nightSide: function (g, r) { noise(g, 16, 16, PAL.nightsoil, r); noise(g, 16, 4, PAL.nightgrass, r); g.fillStyle = '#5ef2ff'; for (var x = 1; x < 16; x += 5) g.fillRect(x, 4, 1, 1); },
        nightwood: function (g, r) { for (var x = 0; x < 16; x++) { var c = PAL.nightwood[(x * 3 + Math.floor(r() * 2)) % 4]; for (var y = 0; y < 16; y++) px(g, x, y, r() < 0.15 ? pick(PAL.nightwood) : c); } },
        nightleaves: function (g, r) { noise(g, 16, 16, PAL.nightleaves, r); for (var i = 0; i < 10; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#f5d0ff'); },
        nightplank: function (g, r) { noise(g, 16, 16, ['#5b3a8c', '#52337f', '#664299', '#48296f'], r); g.fillStyle = '#2a1640'; for (var y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1); g.fillStyle = '#5ef2ff'; g.fillRect(2, 1, 1, 1); g.fillRect(12, 9, 1, 1); },
        crystal: function (g, r) { noise(g, 16, 16, PAL.crystal, r); g.fillStyle = '#ede9fe'; for (var i = 0; i < 16; i += 5) { g.fillRect(i, 15 - i, 2, 1); } g.fillStyle = '#4c1d95'; g.fillRect(0, 15, 16, 1); g.fillRect(15, 0, 1, 16); },
        crystalBrick: function (g, r) { noise(g, 16, 16, PAL.crystal, r); g.fillStyle = '#3b1478'; for (var y = 0; y < 16; y += 4) { g.fillRect(0, y + 3, 16, 1); var off = (y / 4) % 2 ? 4 : 0; for (var x = off; x < 16; x += 8) g.fillRect(x, y, 1, 3); } },
        basalt: function (g, r) { noise(g, 16, 16, PAL.basalt, r); for (var i = 0; i < 3; i++) { var x = Math.floor(r() * 14), y = Math.floor(r() * 14); px(g, x, y, '#ff4fb8'); px(g, x + 1, y + 1, '#ff4fb8'); } },
        basaltCobble: function (g, r) {
            g.fillStyle = '#1b1729'; g.fillRect(0, 0, 16, 16);
            for (var i = 0; i < 9; i++) { var x = (i % 3) * 5 + Math.floor(r() * 2), y = Math.floor(i / 3) * 5 + Math.floor(r() * 2); for (var yy = 0; yy < 4; yy++) for (var xx = 0; xx < 4; xx++) px(g, (x + xx) % 16, (y + yy) % 16, pick(PAL.basalt)); px(g, x, y, '#6d5fa0'); }
        },
        magma2: function (g, r) { noise(g, 16, 16, PAL.magma2, r); for (var i = 0; i < 10; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#fff0fb'); },
        nightsand: function (g, r) { noise(g, 16, 16, PAL.nightsand, r); for (var i = 0; i < 4; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#c4b5fd'); },
        mushcap: function (g, r) { noise(g, 16, 16, PAL.mushcap, r); g.fillStyle = '#ffe4f3'; [[3, 3], [10, 5], [6, 10], [13, 12]].forEach(function (p) { g.fillRect(p[0], p[1], 2, 2); }); },
        mushstem: function (g, r) { noise(g, 16, 16, ['#e9dcff', '#dccbff', '#f3ebff'], r); },
        scale: function (g, r) { noise(g, 16, 16, PAL.scale, r); g.fillStyle = '#0d6e66'; for (var y = 0; y < 16; y += 4) for (var x = (y % 8 ? 2 : 0); x < 16; x += 4) g.fillRect(x, y + 3, 3, 1); },
        belly: function (g, r) { noise(g, 16, 16, PAL.belly, r); g.fillStyle = '#d99a1e'; for (var y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1); },
        wing: function (g, r) { noise(g, 16, 16, PAL.wing, r); g.fillStyle = '#9a3a0b'; g.fillRect(0, 0, 1, 16); g.fillRect(5, 0, 1, 16); g.fillRect(10, 0, 1, 16); },
        brummSide: function (g, r) { noise(g, 16, 16, ['#7c5cc4', '#6d4fb3', '#8a6ad1', '#5f43a0'], r); },
        /* --- Advent --- */
        snow: function (g, r) { noise(g, 16, 16, ['#f4f8ff', '#e9f1ff', '#ffffff', '#dfe9fa'], r); for (var i = 0; i < 5; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#c7d7f0'); },
        snowgrass: function (g, r) { noise(g, 16, 16, PAL.grass, r); for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) if (r() < 0.62) px(g, x, y, pick(['#f4f8ff', '#ffffff', '#e4edfb'])); },
        snowSide: function (g, r) { noise(g, 16, 16, PAL.soil, r); noise(g, 16, 4, ['#f4f8ff', '#ffffff', '#e4edfb'], r); g.fillStyle = '#c7d7f0'; g.fillRect(0, 4, 16, 1); px(g, 3, 5, '#ffffff'); px(g, 11, 5, '#ffffff'); },
        xmasleaves: function (g, r) { noise(g, 16, 16, ['#1f7a4a', '#22874f', '#1a6b40', '#2a9458'], r); BULBS.forEach(function (b) { px(g, b[0], b[1], b[2]); }); },
        xmasleavesE: function (g) { g.fillStyle = '#000000'; g.fillRect(0, 0, 16, 16); BULBS.forEach(function (b) { px(g, b[0], b[1], b[2]); }); },
        nightxmas: function (g, r) { noise(g, 16, 16, PAL.nightleaves, r); BULBS.forEach(function (b) { px(g, b[0], b[1], b[3]); }); },
        nightxmasE: function (g) { g.fillStyle = '#000000'; g.fillRect(0, 0, 16, 16); BULBS.forEach(function (b) { px(g, b[0], b[1], b[3]); }); },
        lightlog: function (g, r) { GEN.log(g, r); BULBS.forEach(function (b) { px(g, b[0], b[1], b[2]); }); },
        lightlogE: function (g) { g.fillStyle = '#000000'; g.fillRect(0, 0, 16, 16); BULBS.forEach(function (b) { px(g, b[0], b[1], b[2]); }); },
        candy: function (g) { for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) px(g, x, y, ((x + y) % 8) < 4 ? '#e8343b' : '#fff7f7'); },
        giftRed: function (g, r) { giftTex(g, r, ['#e8343b', '#d62a31', '#f0474e']); },
        giftBlue: function (g, r) { giftTex(g, r, ['#3b82f6', '#2f72e0', '#5394ff']); },
        giftGreen: function (g, r) { giftTex(g, r, ['#22c55e', '#1fae53', '#3fd677']); },
        ginger: function (g, r) { noise(g, 16, 16, ['#a0612b', '#8f5524', '#b06d33', '#9a5c28'], r); g.fillStyle = '#fff7f7'; for (var x = 0; x < 16; x += 2) g.fillRect(x, 0, 1, 1 + (x % 4 ? 1 : 2)); px(g, 4, 8, '#ef4444'); px(g, 11, 10, '#22c55e'); px(g, 7, 13, '#ffd23f'); },
        /* --- Grusel --- */
        hellrock: function (g, r) { noise(g, 16, 16, ['#3a0d0d', '#2a0808', '#4a1212', '#220606'], r); for (var i = 0; i < 4; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#ff5a1f'); },
        ash: function (g, r) { noise(g, 16, 16, ['#2b2424', '#352c2c', '#241e1e', '#3d3232'], r); var e = ['#ff7a3d', '#ffb703', '#ff3b1f']; for (var i = 0; i < 6; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), e[i % 3]); },
        hellbrick: function (g, r) { noise(g, 16, 16, ['#4a1212', '#3a0d0d', '#561616', '#2e0909'], r); g.fillStyle = '#120303'; for (var y = 0; y < 16; y += 4) { g.fillRect(0, y + 3, 16, 1); var off = (y / 4) % 2 ? 4 : 0; for (var x = off; x < 16; x += 8) g.fillRect(x, y, 1, 3); } },
        hellcobble: function (g, r) {
            g.fillStyle = '#140404'; g.fillRect(0, 0, 16, 16);
            for (var i = 0; i < 9; i++) { var x = (i % 3) * 5 + Math.floor(r() * 2), y = Math.floor(i / 3) * 5 + Math.floor(r() * 2); for (var yy = 0; yy < 4; yy++) for (var xx = 0; xx < 4; xx++) px(g, (x + xx) % 16, (y + yy) % 16, pick(['#3a1010', '#4a1414', '#301010'])); px(g, x, y, '#ff5a1f'); }
        },
        hellplank: function (g, r) { noise(g, 16, 16, ['#3b1d12', '#331810', '#45231a', '#2b140c'], r); g.fillStyle = '#160804'; for (var y = 3; y < 16; y += 4) g.fillRect(0, y, 16, 1); g.fillStyle = '#ff3b1f'; g.fillRect(3, 1, 1, 1); g.fillRect(11, 9, 1, 1); },
        bone: function (g, r) { noise(g, 16, 16, ['#efe6d2', '#e3d8c0', '#f6eedd', '#d8ccb2'], r); for (var i = 0; i < 4; i++) px(g, Math.floor(r() * 16), Math.floor(r() * 16), '#b9ab8e'); },
        ribs: function (g, r) { noise(g, 16, 16, ['#efe6d2', '#e3d8c0', '#f6eedd'], r); g.fillStyle = '#2a1a1a'; for (var y = 2; y < 15; y += 3) { g.fillRect(1, y, 6, 1); g.fillRect(9, y, 6, 1); } g.fillRect(7, 0, 2, 16); },
        skull: function (g, r) {
            noise(g, 16, 16, ['#efe6d2', '#e3d8c0', '#f6eedd', '#d8ccb2'], r);
            g.fillStyle = '#1a0f0f'; g.fillRect(2, 4, 5, 4); g.fillRect(9, 4, 5, 4); g.fillRect(7, 9, 2, 2);
            g.fillRect(3, 12, 10, 1); for (var x = 3; x < 13; x += 2) g.fillRect(x, 13, 1, 2);
            g.fillStyle = '#ff2a00'; g.fillRect(4, 5, 2, 2); g.fillRect(10, 5, 2, 2);
        },
        skullE: function (g) { g.fillStyle = '#000000'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#ff3a00'; g.fillRect(4, 5, 2, 2); g.fillRect(10, 5, 2, 2); },
        batBody: function (g, r) { noise(g, 16, 16, ['#5b3f8c', '#4c3478', '#6a4aa0'], r); g.fillStyle = '#ffe14d'; g.fillRect(4, 5, 2, 2); g.fillRect(10, 5, 2, 2); g.fillStyle = '#ffffff'; g.fillRect(6, 10, 1, 2); g.fillRect(9, 10, 1, 2); }
    };
    /* Lichterketten: feste Birnchen-Positionen (Farbe am Tag, Farbe in Neverland) */
    var BULBS = [[2, 2, '#ff3b3b', '#5ef2ff'], [7, 4, '#ffd23f', '#ffd23f'], [12, 2, '#5ab8ff', '#ff6bd6'], [4, 8, '#ff6bd6', '#ffd23f'], [10, 9, '#ffd23f', '#5ef2ff'],
        [14, 7, '#ff3b3b', '#ff6bd6'], [1, 12, '#5ab8ff', '#ff6bd6'], [6, 13, '#ff3b3b', '#5ef2ff'], [12, 14, '#ffd23f', '#ffd23f']];
    function giftTex(g, r, pal) { noise(g, 16, 16, pal, r); g.fillStyle = '#ffd23f'; g.fillRect(7, 0, 2, 16); g.fillRect(0, 7, 16, 2); g.fillStyle = '#fff3b0'; g.fillRect(7, 7, 2, 2); }
    function tex(name, rx, ry) {
        var key = name + ':' + (rx || 1) + 'x' + (ry || 1);
        if (texCache[key]) return texCache[key];
        var base = texCache[name + ':base'];
        if (!base) {
            var c = canvasOf(16, 16); GEN[name](c.getContext('2d'), rng(name.length * 7919 + 13));
            base = texCache[name + ':base'] = c;
        }
        var t = new T.CanvasTexture(base);
        t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter;
        t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1);
        texCache[key] = t;
        return t;
    }
    var theme = 'bonbon';
    var NAMEMAP = { never: { brick: 'crystalBrick', log: 'nightwood', plank: 'nightplank', soil: 'nightsoil', grass: 'nightgrass', grassSide: 'nightSide',
        ore: 'crystal', iron: 'basalt', lava: 'magma2', stone: 'basalt', cobble: 'basaltCobble', leaves: 'nightleaves', xmasleaves: 'nightxmas', xmasleavesE: 'nightxmasE' },
        hell: { brick: 'hellbrick', stone: 'hellrock', soil: 'hellrock', grass: 'ash', grassSide: 'hellrock', cobble: 'hellcobble', plank: 'hellplank', log: 'bone',
            magma2: 'lava', iron: 'hellrock', ore: 'skull', leaves: 'hellrock', basalt: 'hellrock', crystal: 'hellrock' } };
    function N(name) { var m = NAMEMAP[theme]; return (m && m[name]) || name; }
    function mat(name, rx, ry, color, emissive, glow) {
        name = N(name); if (glow) glow = N(glow);
        var key = name + ':' + (rx || 1) + 'x' + (ry || 1) + ':' + (color || '') + ':' + (emissive || '') + ':' + (glow || '');
        if (matCache[key]) return matCache[key];
        var m = new T.MeshLambertMaterial({ map: tex(name, rx, ry), color: color || 0xffffff });
        if (glow) { m.emissive = col(0xffffff); m.emissiveIntensity = 1.0; m.emissiveMap = tex(glow, rx, ry); }      // nur die Birnchen leuchten
        else if (emissive) { m.emissive = col(emissive); m.emissiveIntensity = 0.85; m.emissiveMap = m.map; }
        return (matCache[key] = m);
    }
    function lam(c, e) { var m = new T.MeshLambertMaterial({ color: c }); if (e) { m.emissive = col(e); m.emissiveIntensity = 0.6; } return m; }
    /* Würfel mit Pixeltextur; r = Pixel-Wiederholung passend zur Größe (1 Block = 1,3 Einheiten) */
    var B = 1.3;
    function cube(g, w, h, d, x, y, z, name, opts) {
        opts = opts || {};
        var m;
        if (opts.top) {      // andere Textur oben (z. B. Gras auf Erde)
            var side = mat(opts.side || name, Math.max(1, Math.round(w / B)), Math.max(1, Math.round(h / B)));
            var top = mat(opts.top, Math.max(1, Math.round(w / B)), Math.max(1, Math.round(d / B)));
            var bot = mat(opts.side || name, Math.max(1, Math.round(w / B)), Math.max(1, Math.round(d / B)));
            m = [side, side, top, bot, side, side];
        } else m = mat(name, Math.max(1, Math.round(Math.max(w, d) / B)), Math.max(1, Math.round(h / B)), opts.color, opts.emissive, opts.glow);
        var b = new T.Mesh(geo.box, m); b.scale.set(w, h, d); b.position.set(x, y, z); g.add(b); return b;
    }
    function box(g, w, h, d, x, y, z, m) { var b = new T.Mesh(geo.box, m); b.scale.set(w, h, d); b.position.set(x, y, z); g.add(b); return b; }

    /* Gesichter als 8×8-Pixelbild */
    var FACES = {
        smile: ['........', '........', '.kk..kk.', '.kk..kk.', '........', '.k....k.', '..kkkk..', '........'],
        grin: ['........', '........', '.kk..kk.', '.kk..kk.', '........', '.kkkkkk.', '.kwwwwk.', '..kkkk..'],
        cool: ['........', 'kkkkkkkk', '.kkkkkk.', '.kk..kk.', '........', '........', '..kkkk..', '........'],
        wink: ['........', '........', '.kk.....', '.kk.kkk.', '........', '.k....k.', '..kkkk..', '........'],
        wow: ['........', '........', '.kk..kk.', '.kk..kk.', '........', '...kk...', '...kk...', '........'],
        star: ['........', '.y....y.', 'yyy..yyy', '.y....y.', '........', '.k....k.', '..kkkk..', '........']
    };
    function faceCanvas(kind, skin) {
        var c = canvasOf(8, 8), g = c.getContext('2d'), rows = FACES[kind] || FACES.smile;
        g.fillStyle = skin; g.fillRect(0, 0, 8, 8);
        var C = { k: '#1f1f1f', w: '#ffffff', y: '#ffb703' };
        rows.forEach(function (row, y) { for (var x = 0; x < 8; x++) if (C[row[x]]) px(g, x, y, C[row[x]]); });
        return c;
    }
    function emojiTex(e, bg) {
        var c = canvasOf(128, 128), g = c.getContext('2d');
        if (bg) { g.fillStyle = bg; g.fillRect(8, 8, 112, 112); g.lineWidth = 10; g.strokeStyle = '#15151f'; g.strokeRect(8, 8, 112, 112); }
        g.font = '72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#15151f'; g.fillText(e, 64, 70);
        return new T.CanvasTexture(c);
    }

    /* ================= Aufbau ================= */
    W.init = function (el) {
        try { canvas = el; renderer = new T.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return false; }
        if (!renderer.getContext()) return false;
        renderer.setPixelRatio(TV ? 0.75 : Math.min(window.devicePixelRatio || 1, 1.5));   // Pixel-Look verträgt etwas weniger Auflösung
        renderer.setSize(SW, SH, false);
        scene = new T.Scene();
        scene.background = col('#7cc8ff');
        scene.fog = new T.Fog(0x7cc8ff, 70, 190);
        camera = new T.PerspectiveCamera(55, SW / SH, 0.3, 260);
        hemi = new T.HemisphereLight(0xffffff, 0x6b7a5a, 1.0); scene.add(hemi);
        sun = new T.DirectionalLight(0xfff6e5, 0.7); sun.position.set(20, 40, 15); scene.add(sun);
        geo.box = new T.BoxGeometry(1, 1, 1);
        W._h = { cube: cube, box: box, mat: mat, lam: lam, tex: tex, geo: geo, scene: scene, col: col, faceCanvas: faceCanvas, emojiTex: emojiTex };
        buildTrack();
        buildSlots();
        buildDragon();
        buildGates();
        buildClouds();
        buildCoins();
        buildBurst();
        W.player = W.makeAvatar();
        W.player.root.rotation.y = Math.PI;      // läuft in Richtung −z
        scene.add(W.player.root);
        prewarm();
        W.ok = true;
        requestAnimationFrame(loop);
        return true;
    };
    /* Alles einmal erzeugen und auf die Grafikkarte laden, damit es beim ersten Auftauchen nicht hakt */
    function prewarm() {
        var pw = ['magnet', 'x2', 'balloon', 'shield', 'heart'].map(function (k) { var g = W.getPower(k); g.position.set(0, -50, 0); return g; });
        W.player.shield.visible = true; W.player.balloon.visible = true;
        var made = [], list = [['wall'], ['bar'], ['lava'], ['boulder'], ['snowball'], ['brumm'], ['bat'], ['tower', 2.6], ['tower', 5.2], ['tower', 7.8], ['cart', 2.6], ['cart', 5.2]];
        ['bonbon', 'never', 'hell'].forEach(function (th) {
            (th === 'hell' ? [['brumm'], ['bat'], ['fire']] : list.concat(th === 'never' ? [['fire']] : [])).forEach(function (d) { for (var i = 0; i < 2; i++) { var g = W.getObstacle(d[0], d[1] || 0, th); g.position.set(0, -50, 0); made.push(g); } });
        });
        var shown = [];
        slots.forEach(function (s) { ZONES.forEach(function (z) { var g = slotItem(s, z.th, z.sub); if (!g.visible) { g.visible = true; shown.push(g); } }); });
        gates.forEach(function (g) { g.g.visible = true; });
        if (dragon) dragon.g.visible = true;
        try {
            ZONES.forEach(function (z) { renderer.initTexture(tex(THEMES[z.th].zones[z.sub].ground, 154, 154)); });
            ['snow', 'snowgrass'].forEach(function (n) { renderer.initTexture(tex(n, 154, 154)); });
            ['bonbon', 'never', 'hell'].forEach(function (th) { renderer.initTexture(trackTexFor(th)); });
            renderer.compile(scene, camera);
            renderer.render(scene, camera);
        } catch (e) { }
        if (dragon) dragon.g.visible = false;
        gates.forEach(function (g) { g.g.visible = false; });
        shown.forEach(function (g) { g.visible = false; });
        made.forEach(function (g) { W.freeObstacle(g); });
        pw.forEach(function (g) { W.freePower(g); });
        W.player.shield.visible = false; W.player.balloon.visible = false;
        W.resetZone();
    }

    /* ================= Welten (Themes) ================= */
    var THEMES = {
        bonbon: {
            lanes: ['sand', 'cobble', 'plank'], hemi: [0xffffff, 0x6b7a5a],
            zones: [{ sky: '#7cc8ff', fogN: 70, fogF: 190, hemi: 1.0, sun: 0.7, ground: 'grass', clouds: true },
                    { sky: '#100a1a', fogN: 18, fogF: 105, hemi: 0.52, sun: 0.2, ground: 'stone', clouds: false }]      // Mine: dunkler, gruseliger
        },
        never: {
            lanes: ['nightsand', 'basaltCobble', 'nightplank'], hemi: [0xd8c2ff, 0x3a1f5c], stars: true,
            zones: [{ sky: '#2a1450', fogN: 50, fogF: 175, hemi: 0.95, sun: 0.35, ground: 'nightgrass', clouds: false },
                    { sky: '#12071f', fogN: 40, fogF: 150, hemi: 0.8, sun: 0.2, ground: 'basalt', clouds: false }]
        },
        hell: {
            lanes: ['ash', 'hellcobble', 'hellplank'], hemi: [0xffb08a, 0x3a0000],
            zones: [{ sky: '#2a0505', fogN: 26, fogF: 130, hemi: 0.85, sun: 0.35, ground: 'ash', clouds: false }]
        }
    };
    /* Jede Runde sieht anders aus: Wintertag → Abendrot → Polarnacht (dann wieder von vorn) */
    var LOOKS = [
        { name: '❄️ Wintertag', snow: 0.45, z: [{ sky: '#a7d8ff', ground: 'snowgrass' }, {}, { snow: 0.3 }, {}, {}] },
        { name: '🌅 Abendrot', snow: 0.75, z: [{ sky: '#ffb08a', hemi: 0.85, sun: 0.5, ground: 'snow', fogF: 170 }, { sky: '#1c0a16' }, { sky: '#3d1250' }, { sky: '#2a0812' }, { sky: '#3a0a00' }] },
        { name: '🌌 Polarnacht', snow: 1.0, z: [{ sky: '#0e1f45', hemi: 0.62, sun: 0.22, ground: 'snow', fogF: 160, clouds: false, stars: true }, { sky: '#05060f' }, { sky: '#0a2238', hemi: 0.85 }, { sky: '#14031f' }, { sky: '#14000a', hemi: 0.7 }] }
    ];
    var look = 0;
    W.LOOKS = LOOKS;
    var trackTexs = {}, trackMesh = null, curbs = [], stars = null, moon = null, snowPts = null, SNOWN = TV ? 220 : 320, snowDensity = 0;
    function trackCanvas(th) {
        var c = canvasOf(48, 16), g = c.getContext('2d'), L = THEMES[th].lanes;
        L.forEach(function (n, i) { var c2 = canvasOf(16, 16); GEN[n](c2.getContext('2d'), rng(3 + i * 4)); g.drawImage(c2, i * 16, 0); });
        g.fillStyle = th === 'never' ? '#5ef2ff' : th === 'hell' ? '#ff3b1f' : '#3b3346'; g.fillRect(15, 0, 1, 16); g.fillRect(31, 0, 1, 16);
        return c;
    }
    function trackTexFor(th) {
        if (trackTexs[th]) return trackTexs[th];
        var t = new T.CanvasTexture(trackCanvas(th));
        t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter;
        t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 100);
        return (trackTexs[th] = t);
    }
    function buildTrack() {
        var g = new T.Group();
        trackTex = trackTexFor('bonbon');
        trackMesh = new T.Mesh(new T.PlaneGeometry(7.8, 260), new T.MeshLambertMaterial({ map: trackTex }));
        trackMesh.rotation.x = -Math.PI / 2; trackMesh.position.set(0, 0.01, -110); g.add(trackMesh);
        box(g, 8.8, 0.4, 260, 0, -0.21, -110, lam(0x3b3346));
        var curb = mat('candy', 1, 200);
        curbs.push(box(g, 0.6, 0.6, 260, -4.2, 0.28, -110, curb)); curbs.push(box(g, 0.6, 0.6, 260, 4.2, 0.28, -110, curb));
        ground = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({ map: tex('grass', 154, 154) }));
        ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.3, -120); g.add(ground);
        scene.add(g);
        // Sterne und Mond (nur Neverland)
        var n = 260, sg = new T.BufferGeometry(), sp = new Float32Array(n * 3);
        for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, e = rnd(0.12, 1.2), r = 200; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r * 0.6 + 10; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
        sg.setAttribute('position', new T.BufferAttribute(sp, 3));
        stars = new T.Points(sg, new T.PointsMaterial({ color: 0xf5e9ff, size: 1.6, sizeAttenuation: false, fog: false }));
        stars.visible = false; stars.frustumCulled = false; scene.add(stars);
        var mc = canvasOf(16, 16), mg = mc.getContext('2d');
        for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { var dx = x - 7.5, dy = y - 7.5; if (dx * dx + dy * dy < 56) px(mg, x, y, (dx * dx + dy * dy < 30) ? '#f3e8ff' : '#dcc7ff'); }
        [[5, 5], [9, 9], [10, 4]].forEach(function (p) { px(mg, p[0], p[1], '#b9a2e8'); px(mg, p[0] + 1, p[1], '#b9a2e8'); });
        var mt = new T.CanvasTexture(mc); mt.magFilter = T.NearestFilter; mt.minFilter = T.NearestFilter;
        moon = new T.Sprite(new T.SpriteMaterial({ map: mt, fog: false, transparent: true }));
        moon.scale.set(34, 34, 1); moon.visible = false; scene.add(moon);
        // Schneefall: ein einziges Punkte-Objekt (ein Draw-Call)
        var fg = new T.BufferGeometry(), fp = new Float32Array(SNOWN * 3);
        for (var j = 0; j < SNOWN; j++) { fp[j * 3] = rnd(-34, 34); fp[j * 3 + 1] = rnd(0, 26); fp[j * 3 + 2] = rnd(-90, 14); }
        fg.setAttribute('position', new T.BufferAttribute(fp, 3));
        snowPts = new T.Points(fg, new T.PointsMaterial({ color: 0xffffff, size: 0.34, transparent: true, opacity: 0.9, depthWrite: false }));
        snowPts.frustumCulled = false; snowPts.visible = false; scene.add(snowPts);
    }
    function updateSnow(dt, v) {
        if (!snowPts.visible) return;
        var a = snowPts.geometry.attributes.position.array, n = Math.round(SNOWN * snowDensity);
        for (var i = 0; i < n; i++) {
            var k = i * 3;
            a[k + 1] -= (2.0 + (i % 5) * 0.35) * dt; a[k] += Math.sin(time * 0.9 + i) * 0.5 * dt; a[k + 2] += v * dt;
            if (a[k + 1] < 0) a[k + 1] += 26;
            if (a[k + 2] > 14) a[k + 2] -= 104;
        }
        snowPts.geometry.setDrawRange(0, n);
        snowPts.geometry.attributes.position.needsUpdate = true;
    }

    /* ---------- Kulissen je Welt und Zone ---------- */
    function meadowItem(side) {            // Advent auf der Bonbon-Wiese
        var g = new T.Group(), r = Math.random();
        if (r < 0.34) {                     // Tannenbaum mit Lichterkette und Stern
            var h = Math.floor(rnd(1, 3)) * B * 0.6 + B * 0.6, L = { glow: 'xmasleavesE' };
            cube(g, 0.6 * B, h, 0.6 * B, 0, h / 2, 0, 'log');
            cube(g, 3.4 * B, B, 3.4 * B, 0, h + 0.5 * B, 0, 'xmasleaves', L);
            cube(g, 2.4 * B, B, 2.4 * B, 0, h + 1.5 * B, 0, 'xmasleaves', L);
            cube(g, 1.4 * B, B, 1.4 * B, 0, h + 2.5 * B, 0, 'xmasleaves', L);
            box(g, 0.6, 0.6, 0.6, 0, h + 3.3 * B, 0, lam(0xffe14d, 0xffc61a));
        } else if (r < 0.5) {               // Geschenke-Stapel
            cube(g, 1.7, 1.4, 1.7, 0, 0.7, 0, 'giftRed');
            cube(g, 1.2, 1.0, 1.2, 1.6, 0.5, 0.7, 'giftBlue');
            cube(g, 1.0, 0.9, 1.0, 0.2, 1.85, 0.1, 'giftGreen');
        } else if (r < 0.64) {              // verschneiter Hügel
            var w = Math.floor(rnd(3, 6)) * B, hh = Math.floor(rnd(1, 3)) * B;
            cube(g, w, hh, w, 0, hh / 2, 0, 'soil', { top: 'snow', side: 'snowSide' });
            cube(g, w * 0.5, B, w * 0.5, 0, hh + B / 2, 0, 'soil', { top: 'snow', side: 'snowSide' });
        } else if (r < 0.8) {               // Lebkuchenhaus mit Schneedach
            var hw = Math.floor(rnd(3, 5)) * B, ht = Math.floor(rnd(2, 3)) * B;
            cube(g, hw, ht, hw, 0, ht / 2, 0, 'ginger');
            cube(g, hw + 0.5, B * 0.7, hw + 0.5, 0, ht + B * 0.35, 0, 'snow');
            cube(g, B * 0.8, B * 1.4, 0.1, 0, B * 0.7, hw / 2 + 0.02, 'candy');
            box(g, B * 0.7, B * 0.6, 0.1, hw * 0.28, ht * 0.6, hw / 2 + 0.03, lam(0xffd166, 0xffb703));
        } else if (r < 0.92) {              // Schneemann
            cube(g, 1.8, 1.6, 1.8, 0, 0.8, 0, 'snow'); cube(g, 1.3, 1.2, 1.3, 0, 2.2, 0, 'snow'); cube(g, 0.95, 0.9, 0.95, 0, 3.25, 0, 'snow');
            box(g, 0.2, 0.2, 0.7, 0, 3.2, 0.7, lam(0xff8a3d)); box(g, 1.45, 0.25, 1.45, 0, 2.75, 0, lam(0xe8343b));
            box(g, 1.1, 0.12, 1.1, 0, 3.75, 0, lam(0x1f1f1f)); box(g, 0.7, 0.6, 0.7, 0, 4.1, 0, lam(0x1f1f1f));
        } else {                            // Zuckerstange
            cube(g, 0.6, 4.2, 0.6, 0, 2.1, 0, 'candy'); cube(g, 1.6, 0.6, 0.6, 0.5, 4.5, 0, 'candy'); cube(g, 0.6, 1.1, 0.6, 1.3, 3.95, 0, 'candy');
        }
        return g;
    }
    function mineItem(len) {
        var g = new T.Group(), d = len;
        cube(g, 3 * B, 10 * B, d, -4.6 - 1.5 * B, 5 * B, 0, 'stone');      // hohe Stollenwände
        cube(g, 3 * B, 10 * B, d, 4.6 + 1.5 * B, 5 * B, 0, 'stone');
        if (Math.random() < 0.35) cube(g, B, B, B, -4.9, rnd(1, 5), rnd(-d / 3, d / 3), 'ore');
        if (Math.random() < 0.35) cube(g, B, B, B, 4.9, rnd(1, 5), rnd(-d / 3, d / 3), 'ore');
        // Stützbalken hoch über der Kamera (y 8.4), damit der Querbalken nicht durchs Bild zieht
        cube(g, 0.7, 13.0, 0.7, -4.3, 6.5, 0, 'lightlog', { glow: 'lightlogE' }); cube(g, 0.7, 13.0, 0.7, 4.3, 6.5, 0, 'lightlog', { glow: 'lightlogE' });
        cube(g, 9.4, 0.7, 0.7, 0, 13.2, 0, 'lightlog', { glow: 'lightlogE' });
        box(g, 0.4, 0.4, 0.4, -3.75, 6.5, 0, lam(0xffd166, 0xffb703)); box(g, 0.4, 0.4, 0.4, 3.75, 6.5, 0, lam(0xffd166, 0xffb703));
        if (Math.random() < 0.3) cube(g, 2.6, 0.12, d * 0.6, (Math.random() < 0.5 ? -1 : 1) * 6.0, 0.06, 0, 'lava', { emissive: 0xff6a00 });
        // Grusel: Spinnennetze und Totenköpfe in der Wand
        if (Math.random() < 0.45) { var sd = Math.random() < 0.5 ? -1 : 1; cobweb(g, sd * 2.7, 11.6, -sd); }
        if (Math.random() < 0.35) cube(g, 1.3, 1.3, 1.3, (Math.random() < 0.5 ? -1 : 1) * 5.15, rnd(2, 6), rnd(-d / 3, d / 3), 'skull', { glow: 'skullE' });
        return g;
    }
    function nebelItem(side) {              // Neverland: Nebelwald
        var g = new T.Group(), r = Math.random();
        if (r < 0.32) {                    // Leuchtpilz
            var h = rnd(2, 4.5);
            cube(g, 0.8, h, 0.8, 0, h / 2, 0, 'mushstem');
            cube(g, 3.4, 1.0, 3.4, 0, h + 0.4, 0, 'mushcap', { emissive: 0x9d1a63 });
            cube(g, 2.2, 0.6, 2.2, 0, h + 1.1, 0, 'mushcap', { emissive: 0x9d1a63 });
        } else if (r < 0.55) {             // Kristallgruppe
            cube(g, 1.2, 3.2, 1.2, 0, 1.6, 0, 'crystal', { emissive: 0x5b21b6 });
            cube(g, 0.9, 2.0, 0.9, 1.0, 1.0, 0.4, 'crystal', { emissive: 0x5b21b6 });
            cube(g, 0.7, 1.4, 0.7, -0.9, 0.7, -0.3, 'crystal', { emissive: 0x5b21b6 });
        } else if (r < 0.8) {              // lila Stufenbaum
            var th = rnd(2, 3.5);
            cube(g, 0.7, th, 0.7, 0, th / 2, 0, 'log');
            cube(g, 3.6, 1.0, 3.6, 0, th + 0.5, 0, 'xmasleaves', { glow: 'xmasleavesE' });
            cube(g, 2.4, 1.0, 2.4, 0, th + 1.5, 0, 'xmasleaves', { glow: 'xmasleavesE' });
            cube(g, 1.2, 1.0, 1.2, 0, th + 2.5, 0, 'xmasleaves', { glow: 'xmasleavesE' });
            box(g, 0.5, 0.5, 0.5, 0, th + 3.3, 0, lam(0xffe14d, 0xffc61a));
        } else {                           // schwebende Insel
            var y0 = rnd(6, 10);
            cube(g, 4 * B, B, 4 * B, 0, y0, 0, 'soil', { top: 'grass', side: 'grassSide' });
            cube(g, 2 * B, B, 2 * B, 0, y0 - B, 0, 'soil');
            cube(g, 0.8, 1.6, 0.8, 0.6, y0 + 1.3, 0.3, 'crystal', { emissive: 0x5b21b6 });
        }
        return g;
    }
    function schluchtItem(len) {            // Neverland: Drachenschlucht (offen nach oben – der Drache fliegt darüber)
        var g = new T.Group(), d = len, hL = rnd(6, 11) * B, hR = rnd(6, 11) * B;
        cube(g, 4 * B, hL, d, -4.8 - 2 * B, hL / 2, 0, 'stone');
        cube(g, 4 * B, hR, d, 4.8 + 2 * B, hR / 2, 0, 'stone');
        if (Math.random() < 0.5) cube(g, 0.9, rnd(2, 4), 0.9, (Math.random() < 0.5 ? -1 : 1) * 5.2, 1.5, rnd(-d / 3, d / 3), 'crystal', { emissive: 0x5b21b6 });
        if (Math.random() < 0.35) cube(g, 2.4, 0.12, d * 0.6, (Math.random() < 0.5 ? -1 : 1) * 6.0, 0.06, 0, 'lava', { emissive: 0xd81b84 });
        return g;
    }
    function hellItem(side) {              // Totenkopf-Hölle
        var g = new T.Group(), r = Math.random();
        if (r < 0.3) {                      // Totenkopf-Säule mit glühenden Augen
            var h = rnd(2.5, 4.5);
            cube(g, 1.2, h, 1.2, 0, h / 2, 0, 'bone');
            cube(g, 1.8, 1.8, 1.8, 0, h + 0.9, 0, 'skull', { glow: 'skullE' });
        } else if (r < 0.5) {               // Feuerschale
            cube(g, 1.0, 1.6, 1.0, 0, 0.8, 0, 'hellbrick'); cube(g, 2.2, 0.5, 2.2, 0, 1.85, 0, 'hellrock');
            cube(g, 1.8, 0.2, 1.8, 0, 2.15, 0, 'lava', { emissive: 0xff6a00 });
            box(g, 0.6, 1.2, 0.6, -0.4, 2.7, 0.2, lam(0xff8a3d, 0xff6a00)); box(g, 0.5, 0.8, 0.5, 0.45, 2.5, -0.3, lam(0xffd166, 0xffb703));
        } else if (r < 0.68) {              // Grabstein mit Schädel
            cube(g, 1.8, 2.4, 0.6, 0, 1.2, 0, 'hellrock');
            cube(g, 0.9, 0.9, 0.9, 0.3, 0.45, 1.0, 'skull', { glow: 'skullE' });
            cube(g, 2.6, 0.4, 2.0, 0, 0.2, 0.6, 'ash');
        } else if (r < 0.84) {              // Knochenbaum
            cube(g, 0.6, 4.2, 0.6, 0, 2.1, 0, 'bone');
            cube(g, 2.4, 0.4, 0.4, 0.9, 3.2, 0, 'bone'); cube(g, 0.4, 1.2, 0.4, 2.0, 3.8, 0, 'bone');
            cube(g, 1.8, 0.4, 0.4, -0.8, 2.4, 0, 'bone'); cube(g, 0.4, 1.0, 0.4, -1.6, 2.9, 0, 'bone');
        } else {                            // Lavasee
            cube(g, 4.4, 0.4, 3.4, 0, 0.2, 0, 'hellrock'); cube(g, 3.6, 0.12, 2.6, 0, 0.42, 0, 'lava', { emissive: 0xff5a00 });
        }
        return g;
    }
    var webMat = null;
    function cobweb(g, x, y, sx) {          // Spinnennetz in der Ecke zwischen Stütze und Wand
        if (!webMat) {
            var c = canvasOf(32, 32), w = c.getContext('2d');
            w.strokeStyle = 'rgba(235,235,255,0.85)'; w.lineWidth = 1;
            for (var a = 0; a < 6; a++) { w.beginPath(); w.moveTo(0, 0); w.lineTo(Math.cos(a * 0.3) * 32, Math.sin(a * 0.3) * 32); w.stroke(); }
            for (var k = 6; k < 32; k += 6) { w.beginPath(); w.arc(0, 0, k, 0, Math.PI / 2); w.stroke(); }
            var t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter;
            webMat = new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false });
        }
        var m = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), webMat);
        m.position.set(x, y, 0); m.scale.x = sx; g.add(m);
    }
    var ITEMS = { bonbon: [meadowItem, mineItem], never: [nebelItem, schluchtItem], hell: [hellItem] };
    function slotItem(s, th, zone) {
        var key = th + zone;
        if (!s.items[key]) {
            var keep = theme; theme = th;                      // Materialnamen passend zur Welt
            var g = zone ? ITEMS[th][1](W._step) : ITEMS[th][0](s.side);
            theme = keep;
            g.userData.side = s.side; g.visible = false; scene.add(g);
            s.items[key] = g;
        }
        return s.items[key];
    }
    function buildSlots() {
        var n = TV ? 20 : 26, step = 264 / n;
        W._step = step;
        for (var i = 0; i < n; i++) {
            var s = { items: {}, side: i % 2 ? 1 : -1, z: 20 - i * step, zone: 0, cur: null };
            place(s, s.z, 0);
            slots.push(s);
        }
    }
    function place(s, z, zi) {
        var Z = ZONES[zi];
        s.z = z; s.zone = zi;
        if (s.cur) s.cur.visible = false;
        var g = s.cur = slotItem(s, Z.th, Z.sub);
        g.visible = true;
        if (Z.sub === 0) { g.position.set(s.side * rnd(7.5, 16), 0, z); g.rotation.y = Math.floor(Math.random() * 4) * Math.PI / 2; }
        else g.position.set(0, 0, z);
    }
    /* Zone, die gerade am fernen Ende entsteht; dist = Abstand bis zum Tor (Zonengrenze) */
    W.setZoneAhead = function (zi, dist) {
        if (zi !== zoneAhead) { zoneAhead = zi; if (dist !== undefined) spawnGate(zi, -dist); }
    };
    /* Zone, in der man gerade läuft (Himmel, Licht, Boden, Bahn) */
    W.setZone = function (zi) { if (zi !== skyTo) { snapSky(); skyFrom = skyTo; skyTo = zi; skyMix = 0; } };
    W.setRoundLook = function (i) { var nl = i % LOOKS.length; if (nl === look) return; snapSky(); look = nl; skyFrom = skyTo; skyMix = 0; };
    W.showZone = function (zi, lk) {
        if (lk !== undefined) look = lk % LOOKS.length;
        zoneAhead = skyFrom = skyTo = zi; skyMix = 1; SNAP = null;
        slots.forEach(function (s) { place(s, s.z, zi); });
        gates.forEach(function (g) { g.g.visible = false; g.on = false; });
        applySky();
    };
    W.resetZone = function () { W.showZone(0, 0); };
    W.setTheme = function () { };      // (früher: manuelle Weltwahl – jetzt läuft die Reise automatisch)

    /* ---------- Portal-Tore an den Zonengrenzen ---------- */
    var gates = [];
    function makeGate(zi) {
        var Z = ZONES[zi], keep = theme; theme = Z.th;
        var g = new T.Group(), H = 8.4;
        var stone = zi === 1 ? 'stone' : zi === 3 ? 'stone' : zi === 2 ? 'crystal' : zi === 4 ? 'skull' : 'brick';
        cube(g, 1.6, H, 1.6, -5.0, H / 2, 0, stone); cube(g, 1.6, H, 1.6, 5.0, H / 2, 0, stone);
        cube(g, 11.6, 1.4, 1.6, 0, H + 0.7, 0, zi === 1 ? 'log' : stone);
        var glowCol = [0x7cf0a0, 0xffb703, 0xb76bff, 0xff4fb8, 0xff3b1f][zi];
        var veil = new T.Mesh(new T.PlaneGeometry(8.4, H), new T.MeshBasicMaterial({ color: glowCol, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false }));
        veil.position.set(0, H / 2, 0); g.add(veil);
        [-5, 5].forEach(function (x) { box(g, 0.7, 0.7, 0.7, x, H + 1.8, 0, lam(glowCol, glowCol)); });
        var sign = textSpriteGate(['🎄 Bonbon-Wiese', '⛏️ Die Mine', '🌙 Neverland', '🐉 Drachenschlucht', '💀 Totenkopf-Hölle'][zi], glowCol);
        sign.position.set(0, H + 2.6, 0.9); g.add(sign);
        g.visible = false; scene.add(g);
        theme = keep;
        return { g: g, veil: veil, zi: zi, z: 0, on: false };
    }
    function textSpriteGate(text, colr) {
        var c = canvasOf(512, 96), x = c.getContext('2d');
        x.fillStyle = 'rgba(15,15,25,0.85)'; x.fillRect(16, 8, 480, 80);
        x.strokeStyle = '#' + col(colr).getHexString(); x.lineWidth = 6; x.strokeRect(16, 8, 480, 80);
        x.font = '700 44px PWNum, Pixelify, Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.fillText(text, 256, 50);
        var t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter;
        var sp = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, fog: false })); sp.scale.set(9, 1.7, 1);
        return sp;
    }
    function spawnGate(zi, z) {
        var G0 = gates[zi]; if (!G0) return;
        G0.z = z; G0.on = true; G0.g.visible = true; G0.g.position.set(0, 0, z);
    }
    function updateGates(dt, v) {
        for (var i = 0; i < gates.length; i++) {
            var G0 = gates[i]; if (!G0.on) continue;
            G0.z += v * dt; G0.g.position.z = G0.z;
            G0.veil.material.opacity = 0.18 + Math.sin(time * 4) * 0.08;
            if (G0.z > 24) { G0.on = false; G0.g.visible = false; }
        }
    }
    function buildGates() { for (var i = 0; i < ZONES.length; i++) gates.push(makeGate(i)); }
    function buildClouds() {
        var cn = 12;
        clouds = new T.InstancedMesh(geo.box, new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.4 }), cn * 3);
        clouds.userData.list = [];
        for (var i = 0; i < cn; i++) clouds.userData.list.push({ x: rnd(-110, 110), y: rnd(26, 46), z: rnd(-230, -120), s: rnd(1.6, 2.6) });
        clouds.frustumCulled = false;
        scene.add(clouds);
    }
    var cm4 = null, cq = null, cs = null, cp = null;
    function updateClouds(dt) {
        if (!cm4) { cm4 = new T.Matrix4(); cq = new T.Quaternion(); cs = new T.Vector3(); cp = new T.Vector3(); }
        var shapes = [[0, 0, 0, 8, 1.6, 4], [2, 1.2, 0, 4, 1.4, 3], [-3, 0.4, 1, 4, 1.2, 3]];
        clouds.userData.list.forEach(function (c, i) {
            c.x += dt * 1.5; if (c.x > 130) c.x = -130;
            shapes.forEach(function (sh, k) {
                cp.set(c.x + sh[0] * c.s, c.y + sh[1] * c.s, c.z + sh[2] * c.s); cs.set(sh[3] * c.s, sh[4] * c.s, sh[5] * c.s);
                cm4.compose(cp, cq, cs); clouds.setMatrixAt(i * 3 + k, cm4);
            });
        });
        clouds.instanceMatrix.needsUpdate = true;
    }

    /* ---------- Himmel/Licht je Welt und Zone ---------- */
    var tmpC = null;
    var trackTheme = null, tmpH = null;
    function zoneSet(zi) {
        var Z = ZONES[zi], base = THEMES[Z.th].zones[Z.sub], L = LOOKS[look], o = L.z[zi] || {}, r = {};
        for (var k in base) r[k] = base[k];
        for (var k2 in o) r[k2] = o[k2];
        r.snow = Z.sub === 1 && Z.th === 'bonbon' ? 0 : Z.th === 'hell' ? 0.8 : (o.snow !== undefined ? o.snow : L.snow);      // Mine: kein Schnee, Hölle: Glutregen
        r.stars = !!(THEMES[Z.th].stars || o.stars);
        return r;
    }
    var SNAP = null;
    function snapSky() {
        if (!tmpC) return;
        SNAP = { sky: scene.background.clone(), fogN: scene.fog.near, fogF: scene.fog.far, hemi: hemi.intensity, sun: sun.intensity, hc: hemi.color.clone(), gc: hemi.groundColor.clone() };
    }
    function applySky() {
        if (!tmpC) { tmpC = new T.Color(); tmpH = new T.Color(); }
        var b = zoneSet(skyTo), k = skyMix, Bt = THEMES[ZONES[skyTo].th], A = SNAP;
        if (!A || k >= 1) {
            scene.background.set(b.sky); scene.fog.color.set(b.sky);
            scene.fog.near = b.fogN; scene.fog.far = b.fogF; hemi.intensity = b.hemi; sun.intensity = b.sun;
            hemi.color.set(Bt.hemi[0]); hemi.groundColor.set(Bt.hemi[1]);
        } else {
            tmpC.copy(A.sky).lerp(tmpH.set(b.sky), k);
            scene.background.copy(tmpC); scene.fog.color.copy(tmpC);
            scene.fog.near = lerp(A.fogN, b.fogN, k); scene.fog.far = lerp(A.fogF, b.fogF, k);
            hemi.intensity = lerp(A.hemi, b.hemi, k); sun.intensity = lerp(A.sun, b.sun, k);
            hemi.color.copy(A.hc).lerp(tmpH.set(Bt.hemi[0]), k); hemi.groundColor.copy(A.gc).lerp(tmpH.set(Bt.hemi[1]), k);
        }
        var cur = k < 0.5 ? zoneSet(skyFrom) : b, curTh = ZONES[k < 0.5 ? skyFrom : skyTo].th;
        clouds.visible = cur.clouds;
        stars.visible = moon.visible = cur.stars;
        snowDensity = cur.snow; snowPts.visible = cur.snow > 0;
        snowPts.material.color.set(curTh === 'never' ? 0xe9d5ff : curTh === 'hell' ? 0xff6a2a : 0xffffff);
        var gm = ground.material, want = cur.ground;
        if (gm.userData.t !== want) { gm.map = tex(want, 154, 154); gm.userData.t = want; gm.needsUpdate = true; }
        if (trackTheme !== curTh) {
            trackTheme = curTh; theme = curTh; W.theme = curTh;
            trackTex = trackTexFor(curTh); trackMesh.material.map = trackTex; trackMesh.material.needsUpdate = true;
            var cm = mat(curTh === 'bonbon' ? 'candy' : 'brick', 1, 200); curbs.forEach(function (c) { c.material = cm; });
        }
    }

    /* ================= Der Drache (eigene Figur: türkis, goldener Bauch, orange Flügel) ================= */
    var dragon = null, DS = 1.8;      // Größe des Drachen
    function buildDragon() {
        var keep = theme; theme = 'bonbon';
        var d = new T.Group(), body = new T.Group(); d.add(body);
        // eigene, leicht leuchtende Materialien: Farben bleiben auch in der dunklen Schlucht klar erkennbar
        function glowMat(name, e, k) { var t = tex(name, 1, 1); return new T.MeshLambertMaterial({ map: t, emissive: col(e), emissiveMap: t, emissiveIntensity: k, fog: false }); }
        var S = glowMat('scale', 0x26c9b7, 0.55), Bm = glowMat('belly', 0xffcf5a, 0.6), Wm = glowMat('wing', 0xff8a3d, 0.7);
        box(body, 2.4, 1.8, 4.6, 0, 0, 0, S); box(body, 2.0, 0.3, 3.8, 0, -0.95, 0.1, Bm);
        [-1, 0, 1].forEach(function (i) { box(body, 0.3, 0.5, 0.5, 0, 1.1, i * 1.2, lam(0xffcf5a)); });          // Rückenzacken
        var neck = new T.Group(); neck.position.set(0, 0.5, 2.2); body.add(neck);
        box(neck, 1.2, 1.2, 1.8, 0, 0.5, 0.8, S);
        var head = new T.Group(); head.position.set(0, 0.9, 1.9); neck.add(head);
        box(head, 1.7, 1.3, 1.6, 0, 0, 0, S);
        box(head, 1.2, 0.6, 1.2, 0, -0.15, 1.2, S);                                                      // Schnauze oben
        var jaw = new T.Group(); jaw.position.set(0, -0.5, 0.6); head.add(jaw);
        box(jaw, 1.1, 0.3, 1.3, 0, 0, 0.55, Bm);
        box(head, 0.38, 0.38, 0.1, -0.45, 0.22, 0.81, lam(0xffffff, 0xffffff)); box(head, 0.38, 0.38, 0.1, 0.45, 0.22, 0.81, lam(0xffffff, 0xffffff));   // große freundliche Augen
        box(head, 0.18, 0.2, 0.12, -0.42, 0.2, 0.84, lam(0x1f1f1f)); box(head, 0.18, 0.2, 0.12, 0.48, 0.2, 0.84, lam(0x1f1f1f));
        box(head, 0.25, 0.7, 0.25, -0.55, 0.9, -0.4, lam(0xfff1c9, 0x9c8a6a)); box(head, 0.25, 0.7, 0.25, 0.55, 0.9, -0.4, lam(0xfff1c9, 0x9c8a6a));     // Hörner
        box(head, 0.32, 0.32, 0.12, 0, 0.55, 0.78, lam(0xff3fa4, 0xff3fa4));                                                                      // Markenzeichen: rosa Stirn-Edelstein
        box(head, 0.12, 0.12, 0.05, -0.3, 0.05, 1.81, lam(0x0d6e66)); box(head, 0.12, 0.12, 0.05, 0.3, 0.05, 1.81, lam(0x0d6e66));                   // Nüstern
        var glow = box(head, 0.7, 0.4, 0.2, 0, -0.35, 1.85, lam(0xff8a3d, 0xff6a00)); glow.visible = false;
        function wing(sx) {
            var w = new T.Group(); w.position.set(sx * 1.2, 0.6, 0.4); body.add(w);
            box(w, 3.2, 0.3, 0.4, sx * 1.6, 0, 0.9, S);
            box(w, 3.2, 0.12, 2.6, sx * 1.6, 0, -0.5, Wm);
            var tip = new T.Group(); tip.position.set(sx * 3.2, 0, 0); w.add(tip);
            box(tip, 2.6, 0.25, 0.35, sx * 1.3, 0, 0.6, S); box(tip, 2.6, 0.1, 2.0, sx * 1.3, 0, -0.5, Wm);
            return { w: w, tip: tip };
        }
        var wl = wing(-1), wr = wing(1);
        var tail = [], parent = body, z0 = -2.3;
        for (var i = 0; i < 5; i++) {
            var seg = new T.Group(); seg.position.set(0, 0, i ? -1.1 : z0); parent.add(seg);
            var sz = 1.2 - i * 0.18; box(seg, sz, sz * 0.8, 1.2, 0, 0, -0.6, S);
            if (i === 4) box(seg, 0.9, 0.15, 0.7, 0, 0, -1.3, lam(0xff8a3d));
            tail.push(seg); parent = seg;
        }
        [-0.8, 0.8].forEach(function (x) { box(body, 0.5, 0.7, 0.6, x, -1.1, 1.3, S); box(body, 0.5, 0.7, 0.6, x, -1.1, -1.4, S); });
        d.scale.setScalar(DS); d.visible = false;
        scene.add(d);
        theme = keep;
        dragon = { g: d, body: body, neck: neck, head: head, jaw: jaw, glow: glow, wl: wl, wr: wr, tail: tail, on: false, a: 0, spit: 0, x: 0, y: 30, z: -60 };
    }
    W.dragonOn = function (on) { if (dragon) dragon.on = on; };
    W._animDragon = function (dt) { animateDragon(dt); };   // für Balance-Simulationen
    W.dragonSpit = function (lane) { if (dragon) { dragon.spit = 0.7; dragon.spitX = W.LANES[lane]; } };
    W.dragonMouth = function () { return dragon ? { x: dragon.x, y: dragon.y - 0.5 * DS, z: dragon.z + 4.5 * DS } : { x: 0, y: 12, z: -74 }; };
    function animateDragon(dt) {
        if (!dragon) return;
        var D = dragon, run = camMode === 'run';
        var show = D.on;
        if (!show && !D.g.visible) return;
        D.a += dt;
        var tx = run ? Math.sin(D.a * 0.45) * 6 : -13, ty = run ? 13 + Math.sin(D.a * 0.9) * 0.8 : 9 + Math.sin(D.a * 1.2) * 0.4, tz = run ? -84 : 30;
        if (!show) ty = 40;
        if (D.spit > 0) { tx = lerp(tx, D.spitX || 0, 0.6); ty -= 1.2; }
        var k = 1 - Math.exp(-dt * 1.6);
        D.x = lerp(D.x, tx, k); D.y = lerp(D.y, ty, k); D.z = lerp(D.z, tz, run ? k : 1);
        D.g.visible = show || D.y < 35;
        D.g.position.set(D.x, D.y, D.z);
        D.g.rotation.y = run ? 0 : Math.PI;           // schaut immer zur Kamera
        var flap = Math.sin(D.a * 4.2);
        D.wl.w.rotation.z = flap * 0.55; D.wr.w.rotation.z = -flap * 0.55;
        D.wl.tip.rotation.z = flap * 0.35; D.wr.tip.rotation.z = -flap * 0.35;
        D.body.position.y = -flap * 0.25;
        D.tail.forEach(function (s, i) { s.rotation.y = Math.sin(D.a * 2 - i * 0.6) * 0.18; s.rotation.x = Math.sin(D.a * 1.4 - i * 0.5) * 0.08; });
        if (D.spit > 0) {
            D.spit -= dt;
            D.neck.rotation.x = lerp(D.neck.rotation.x, 0.5, 0.2); D.jaw.rotation.x = lerp(D.jaw.rotation.x, 0.7, 0.3); D.glow.visible = true;
        } else {
            D.neck.rotation.x = lerp(D.neck.rotation.x, Math.sin(D.a * 0.8) * 0.1, 0.1); D.jaw.rotation.x = lerp(D.jaw.rotation.x, 0, 0.2); D.glow.visible = false;
        }
    }

    /* ---------- Gold (instanziert) ---------- */
    function buildCoins() {
        var n = 160;
        coinMesh = new T.InstancedMesh(geo.box, mat('gold', 1, 1, null, 0x8a5a00), n);
        coinMesh.frustumCulled = false; coinMesh.count = 0;
        scene.add(coinMesh);
    }
    var km = null, kq = null, ke = null, ks = null, kp = null;
    function drawCoins() {
        if (!km) { km = new T.Matrix4(); kq = new T.Quaternion(); ke = new T.Euler(); ks = new T.Vector3(0.62, 0.62, 0.62); kp = new T.Vector3(); }
        var n = 0, list = W.coins;
        ke.set(0.5, time * 3, 0.5); kq.setFromEuler(ke);
        for (var i = 0; i < list.length && n < 160; i++) {
            var c = list[i]; if (!c.on || c.z < -170 || c.z > 10) continue;
            kp.set(c.x, c.y + Math.sin(time * 5 + i) * 0.08, c.z); km.compose(kp, kq, ks); coinMesh.setMatrixAt(n++, km);
        }
        coinMesh.count = n; coinMesh.instanceMatrix.needsUpdate = true;
    }

    /* ---------- Partikel (eckige Pixel) ---------- */
    function buildBurst() {
        var n = 240, g = new T.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
        for (var i = 0; i < n; i++) p[i * 3 + 1] = -100;
        g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
        burst = new T.Points(g, new T.PointsMaterial({ size: 0.4, vertexColors: true }));
        burst.frustumCulled = false; burst.userData = { vel: new Float32Array(n * 3), life: new Float32Array(n), next: 0, n: n };
        scene.add(burst);
    }
    W.burst = function (x, y, z, colors, count, power) {
        var u = burst.userData, pos = burst.geometry.attributes.position.array, cl = burst.geometry.attributes.color.array;
        var pal = (colors || ['#ffd23f']).map(col);
        for (var k = 0; k < (count || 10); k++) {
            var i = u.next; u.next = (u.next + 1) % u.n;
            pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
            var p = power || 5;
            u.vel[i * 3] = rnd(-1, 1) * p; u.vel[i * 3 + 1] = rnd(0.3, 1.3) * p; u.vel[i * 3 + 2] = rnd(-1, 1) * p;
            u.life[i] = rnd(0.5, 1.0);
            var cc = pal[k % pal.length]; cl[i * 3] = cc.r; cl[i * 3 + 1] = cc.g; cl[i * 3 + 2] = cc.b;
        }
        burst.geometry.attributes.color.needsUpdate = true;
    };
    function updateBurst(dt) {
        var u = burst.userData, pos = burst.geometry.attributes.position.array, any = false;
        for (var i = 0; i < u.n; i++) {
            if (u.life[i] <= 0) continue;
            any = true; u.life[i] -= dt;
            u.vel[i * 3 + 1] -= 18 * dt;
            pos[i * 3] += u.vel[i * 3] * dt; pos[i * 3 + 1] += u.vel[i * 3 + 1] * dt; pos[i * 3 + 2] += (u.vel[i * 3 + 2] + W.speed) * dt;
            if (u.life[i] <= 0) pos[i * 3 + 1] = -100;
        }
        if (any) burst.geometry.attributes.position.needsUpdate = true;
    }

    /* ================= Hindernisse & Gegner ================= */
    function makeObstacle(type, len) {
        var g = new T.Group();
        g.userData.anim = null;
        if (type === 'wall') {                         // Steinmauer: drüberspringen
            cube(g, 2.4, 1.15, 0.9, 0, 0.575, 0, 'brick');
        } else if (type === 'bar') {                   // Holzbalken: drunter rutschen
            cube(g, 0.45, 2.4, 0.45, -1.15, 1.2, 0, 'log'); cube(g, 0.45, 2.4, 0.45, 1.15, 1.2, 0, 'log');
            cube(g, 2.75, 0.55, 0.45, 0, 1.75, 0, 'plank');
            box(g, 0.5, 0.3, 0.47, 0, 1.75, 0.01, lam(0xffd23f));
        } else if (type === 'tower') {                 // Steinturm: ausweichen
            var h = 3.6;
            cube(g, 2.4, h, len, 0, h / 2, 0, 'brick');
            cube(g, 2.5, 0.5, len + 0.1, 0, h + 0.25, 0, 'soil', { top: 'grass', side: 'grassSide' });
            cube(g, 0.7, 0.7, 0.1, -0.5, 2.4, len / 2 + 0.02, 'ore'); cube(g, 0.7, 0.7, 0.1, 0.5, 1.4, len / 2 + 0.02, 'ore');
        } else if (type === 'cart') {                  // Lore mit Erz: ausweichen
            cube(g, 2.3, 1.5, len, 0, 1.05, 0, 'iron');
            cube(g, 1.9, 0.5, len - 0.4, 0, 1.85, 0, 'ore');
            cube(g, 0.5, 0.5, 0.5, -0.8, 0.3, len / 2 - 0.5, 'iron'); cube(g, 0.5, 0.5, 0.5, 0.8, 0.3, len / 2 - 0.5, 'iron');
            cube(g, 0.5, 0.5, 0.5, -0.8, 0.3, -len / 2 + 0.5, 'iron'); cube(g, 0.5, 0.5, 0.5, 0.8, 0.3, -len / 2 + 0.5, 'iron');
        } else if (type === 'lava') {                  // Lavaloch: drüberspringen
            cube(g, 2.5, 0.08, 2.4, 0, 0.05, 0, 'lava', { emissive: 0xff6a00 });
            cube(g, 2.6, 0.12, 0.25, 0, 0.06, 1.3, 'stone'); cube(g, 2.6, 0.12, 0.25, 0, 0.06, -1.3, 'stone');
            var lt = g.children[0];
            g.userData.anim = function (dt, t) { lt.material.emissiveIntensity = 0.7 + Math.sin(t * 6) * 0.25; };
        } else if (type === 'fire') {                  // Drachenfeuer: Fleck am Boden (drüberspringen) + fallende Feuerkugel
            var patch = cube(g, 2.4, 0.1, 2.2, 0, 0.06, 0, 'magma2', { emissive: 0xff2fa0 });
            var fl = [];
            [[-0.7, 0.2], [0.1, -0.5], [0.7, 0.4]].forEach(function (p) { fl.push(box(g, 0.45, 0.7, 0.45, p[0], 0.4, p[1], lam(0xff8a3d, 0xff6a00))); });
            var ball = new T.Group(); g.add(ball);
            box(ball, 1.0, 1.0, 1.0, 0, 0, 0, lam(0xffb703, 0xff8a00)); box(ball, 0.7, 0.7, 1.3, 0, 0, 0, lam(0xff6a00, 0xff3d00)); box(ball, 1.3, 0.6, 0.6, 0, 0, 0, lam(0xffe14d, 0xffb703));
            g.userData.ball = ball; g.userData.patch = patch; g.userData.flames = fl;
            g.userData.anim = function (dt, t) { ball.rotation.x += dt * 8; ball.rotation.z += dt * 5; fl.forEach(function (f, i) { f.scale.y = 0.7 + Math.abs(Math.sin(t * 9 + i * 2)) * 0.8; f.position.y = f.scale.y * 0.4; }); };
        } else if (type === 'snowball') {             // Riesen-Schneeball: rollt heran – nicht zerstörbar, ausweichen!
            var sb = new T.Group(); g.add(sb); sb.position.y = 1.2;
            cube(sb, 2.3, 2.3, 2.3, 0, 0, 0, 'snow'); cube(sb, 2.6, 1.4, 1.4, 0, 0, 0, 'snow'); cube(sb, 1.4, 2.6, 1.4, 0, 0, 0, 'snow');
            g.userData.anim = function (dt) { sb.rotation.x += dt * 5; };
        } else if (type === 'boulder') {               // Rollstein: rollt dir entgegen, drüberspringen
            var rock = new T.Group(); g.add(rock); rock.position.y = 0.65;
            cube(rock, 1.3, 1.3, 1.3, 0, 0, 0, 'cobble');
            cube(rock, 0.7, 0.7, 1.4, 0, 0, 0, 'stone');
            g.userData.anim = function (dt) { rock.rotation.x += dt * 9; };
        } else if (type === 'brumm') {                 // Brummklotz: hüpft zwischen den Spuren
            var body = new T.Group(); g.add(body);
            var bs = mat('brummSide', 1, 1);
            var face = new T.Mesh(geo.box, [bs, bs, bs, bs, mat('brumm', 1, 1), bs]);
            face.scale.set(1.6, 1.6, 1.6); face.position.y = 1.15; body.add(face);
            cube(body, 0.5, 0.35, 0.6, -0.45, 0.18, 0.1, 'iron'); cube(body, 0.5, 0.35, 0.6, 0.45, 0.18, 0.1, 'iron');
            g.userData.body = body;
        } else if (type === 'bat') {                   // Fledermaus: tief fliegend, drunter rutschen
            var bat = new T.Group(); g.add(bat); bat.position.y = 1.85;
            cube(bat, 0.7, 0.6, 0.6, 0, 0, 0, 'batBody');
            var wl = new T.Group(), wr = new T.Group(); wl.position.x = -0.35; wr.position.x = 0.35; bat.add(wl); bat.add(wr);
            box(wl, 0.9, 0.08, 0.5, -0.45, 0, 0, lam(0x4c3478)); box(wr, 0.9, 0.08, 0.5, 0.45, 0, 0, lam(0x4c3478));
            cube(bat, 0.2, 0.25, 0.1, -0.2, 0.4, 0, 'batBody'); cube(bat, 0.2, 0.25, 0.1, 0.2, 0.4, 0, 'batBody');
            g.userData.anim = function (dt, t) { var a = Math.sin(t * 18) * 0.7; wl.rotation.z = a; wr.rotation.z = -a; bat.position.y = 1.85 + Math.sin(t * 4) * 0.08; };
        }
        scene.add(g);
        return g;
    }
    W.getObstacle = function (type, len, th) {
        th = th || theme;
        var key = th + ':' + type + (len ? ':' + len : ''), p = pools[key] = pools[key] || [];
        var g = p.pop();
        if (!g) { var keep = theme; theme = th; g = makeObstacle(type, len); theme = keep; }
        g.visible = true; g.userData.key = key; g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1);
        if (g.userData.body) g.userData.body.position.y = 0;
        return g;
    };
    W.freeObstacle = function (g) { g.visible = false; (pools[g.userData.key] = pools[g.userData.key] || []).push(g); };

    var POWER = { magnet: ['🧲', '#ff8a8a'], x2: ['×2', '#8ef0a8'], balloon: ['🎈', '#9ccfff'], shield: ['🛡️', '#d0a8ff'], heart: ['❤️', '#ffb3c6'] };
    W.getPower = function (kind) {
        var key = 'p_' + kind, p = pools[key] = pools[key] || [];
        var g = p.pop();
        if (!g) {
            g = new T.Group();
            var c = new T.Mesh(geo.box, new T.MeshLambertMaterial({ map: tex('gold'), color: col(POWER[kind][1]), emissive: col(POWER[kind][1]), emissiveIntensity: 0.35 }));
            c.scale.set(0.9, 0.9, 0.9); g.add(c);
            var s = new T.Sprite(new T.SpriteMaterial({ map: emojiTex(POWER[kind][0], POWER[kind][1]), depthTest: true }));
            s.scale.set(1.4, 1.4, 1); s.position.y = 1.2; g.add(s);
            g.userData.cube = c;
            scene.add(g);
        }
        g.visible = true; g.userData.key = key;
        return g;
    };
    W.freePower = function (g) { g.visible = false; (pools[g.userData.key] = pools[g.userData.key] || []).push(g); };

    /* ================= Pixel-Avatar ================= */
    var FIG = { legH: 1.0, legW: 0.48, torsoW: 1.0, torsoH: 1.0, torsoD: 0.5, armW: 0.45, headW: 0.72, headH: 0.62 };
    W.SKINS = ['#f1c27d', '#ffdbac', '#c68642', '#8d5524'];
    function clothMat(c) { return new T.MeshLambertMaterial({ color: c, map: tex('cloth', 2, 2) }); }
    W.makeAvatar = function () {
        var root = new T.Group(), body = new T.Group(); root.add(body);
        var f = FIG;
        var shirt = clothMat(0xfb923c), pants = clothMat(0x4a3f5c), skin = clothMat(col(W.SKINS[0]).getHex());
        function limb(x, y, w, h, d, m) { var piv = new T.Group(); piv.position.set(x, y, 0); var mesh = new T.Mesh(geo.box, m); mesh.scale.set(w, h, d); mesh.position.y = -h / 2; piv.add(mesh); body.add(piv); return piv; }
        var legL = limb(-0.25, f.legH, f.legW, f.legH, f.legW, pants), legR = limb(0.25, f.legH, f.legW, f.legH, f.legW, pants);
        var torso = new T.Mesh(geo.box, shirt); torso.scale.set(f.torsoW, f.torsoH, f.torsoD); torso.position.y = f.legH + f.torsoH / 2; body.add(torso);
        var belt = new T.Mesh(geo.box, lam(0x3b2a1a)); belt.scale.set(1.02, 0.14, 0.52); belt.position.y = f.legH + 0.08; body.add(belt);
        // Markenzeichen: Rucksack mit Riemen und Abzeichen
        var bag = mat('plank', 1, 1, 0xb06a2c);
        box(body, 0.78, 0.82, 0.34, 0, f.legH + 0.52, -0.42, bag); box(body, 0.6, 0.22, 0.1, 0, f.legH + 0.78, -0.6, lam(0x6b3d17));
        box(body, 0.16, 0.16, 0.06, 0, f.legH + 0.45, -0.62, lam(0xffd23f, 0x8a5a00));
        box(body, 0.12, 0.9, 0.54, -0.3, f.legH + 0.55, 0.0, lam(0x6b3d17)); box(body, 0.12, 0.9, 0.54, 0.3, f.legH + 0.55, 0.0, lam(0x6b3d17));
        var armL = limb(-(f.torsoW / 2 + f.armW / 2), f.legH + f.torsoH - 0.05, f.armW, f.torsoH, f.armW, skin);
        var armR = limb(f.torsoW / 2 + f.armW / 2, f.legH + f.torsoH - 0.05, f.armW, f.torsoH, f.armW, skin);
        var faceTex = new T.CanvasTexture(faceCanvas('smile', W.SKINS[0])); faceTex.magFilter = T.NearestFilter; faceTex.minFilter = T.NearestFilter;
        var faceM = new T.MeshLambertMaterial({ map: faceTex });
        var head = new T.Mesh(geo.box, [skin, skin, skin, skin, faceM, skin]); head.scale.set(f.headW, f.headH, f.headH); head.position.y = f.legH + f.torsoH + f.headH / 2; body.add(head);
        var hat = new T.Group(); hat.position.y = f.legH + f.torsoH + f.headH; body.add(hat);
        var shieldM = new T.Mesh(new T.BoxGeometry(2.6, 3.2, 2.6), new T.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.22, depthWrite: false }));
        shieldM.position.y = 1.4; shieldM.visible = false; root.add(shieldM);
        var balloon = new T.Group();
        box(balloon, 1.1, 1.3, 1.1, -0.2, 4.5, 0, lam(0xef4444)); box(balloon, 0.85, 1.0, 0.85, 0.6, 4.1, 0.2, lam(0x60a5fa));
        box(balloon, 0.06, 1.6, 0.06, 0.4, 3.2, 0, lam(0xffffff)); balloon.visible = false; body.add(balloon);
        return { root: root, body: body, legL: legL, legR: legR, armL: armL, armR: armR, head: head, hat: hat, skinM: skin, faceM: faceM, shirtM: shirt, shield: shieldM, balloon: balloon, phase: 0, look: {} };
    };
    function hatModel(g, kind, pc) {
        while (g.children.length) g.remove(g.children[0]);
        var c = col(pc).getHex(), dark = col(pc).multiplyScalar(0.55).getHex();
        if (kind === 'cap') { box(g, 0.78, 0.24, 0.7, 0, 0.12, -0.02, clothMat(c)); box(g, 0.74, 0.07, 0.45, 0, 0.03, 0.5, lam(dark)); }
        else if (kind === 'hair') { var hm = clothMat(0x5b3416); box(g, 0.8, 0.2, 0.7, 0, 0.08, 0, hm); box(g, 0.8, 0.5, 0.16, 0, -0.18, -0.3, hm); box(g, 0.12, 0.35, 0.6, -0.38, -0.1, 0, hm); box(g, 0.12, 0.35, 0.6, 0.38, -0.1, 0, hm); }
        else if (kind === 'top') { box(g, 1.0, 0.07, 0.9, 0, 0.04, 0, lam(0x111827)); box(g, 0.62, 0.66, 0.56, 0, 0.4, 0, lam(0x111827)); box(g, 0.64, 0.14, 0.58, 0, 0.16, 0, lam(c)); }
        else if (kind === 'party') { box(g, 0.5, 0.25, 0.5, 0, 0.12, 0, lam(0xffd23f)); box(g, 0.34, 0.25, 0.34, 0, 0.37, 0, lam(0xffd23f)); box(g, 0.2, 0.25, 0.2, 0, 0.62, 0, lam(0xffd23f)); box(g, 0.18, 0.18, 0.18, 0, 0.82, 0, lam(c)); }
        else if (kind === 'ears') { var em = clothMat(c); box(g, 0.24, 0.32, 0.12, -0.24, 0.16, 0, em); box(g, 0.24, 0.32, 0.12, 0.24, 0.16, 0, em); box(g, 0.12, 0.16, 0.13, -0.24, 0.12, 0.01, lam(0xfbcfe8)); box(g, 0.12, 0.16, 0.13, 0.24, 0.12, 0.01, lam(0xfbcfe8)); }
        else if (kind === 'phones') { var pm = lam(0x15151f); box(g, 0.9, 0.12, 0.16, 0, 0.1, 0, pm); box(g, 0.14, 0.4, 0.34, -0.46, -0.3, 0, lam(c)); box(g, 0.14, 0.4, 0.34, 0.46, -0.3, 0, lam(c)); }
        else if (kind === 'helm') { var hw = lam(0xf8fafc); box(g, 0.98, 0.9, 0.9, 0, -0.32, 0, new T.MeshLambertMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.35, depthWrite: false })); box(g, 1.02, 0.14, 0.94, 0, 0.16, 0, hw); box(g, 1.02, 0.16, 0.94, 0, -0.78, 0, hw); box(g, 0.08, 0.3, 0.08, 0.3, 0.38, 0, lam(0xef4444)); }
        else if (kind === 'miner') { box(g, 0.84, 0.3, 0.76, 0, 0.14, 0, lam(0xffc61a)); box(g, 0.9, 0.06, 0.82, 0, 0.02, 0, lam(0xe0a800)); box(g, 0.22, 0.2, 0.12, 0, 0.16, 0.42, lam(0xfff3b0, 0xfff3b0)); }
        else if (kind === 'crown') { var gold = mat('gold', 1, 1, null, 0x8a5a00); box(g, 0.86, 0.3, 0.76, 0, 0.15, 0, gold); [[-0.33, -0.28], [0.33, -0.28], [-0.33, 0.28], [0.33, 0.28]].forEach(function (p) { box(g, 0.2, 0.3, 0.2, p[0], 0.45, p[1], gold); }); box(g, 0.16, 0.16, 0.05, 0, 0.17, 0.4, lam(0xef4444)); }
    }
    /* look = { hat, face, skin(Index), shirt('#hex') } */
    W.setLook = function (a, look) {
        var o = a.look;
        if (look.hat !== o.hat || look.shirt !== o.shirt) hatModel(a.hat, look.hat, look.shirt || '#fb923c');
        if (look.shirt !== o.shirt) a.shirtM.color.set(look.shirt || '#fb923c');
        if (look.skin !== o.skin || look.face !== o.face) {
            var sk = W.SKINS[(look.skin | 0) % W.SKINS.length];
            a.skinM.color.set(sk); a.faceM.map.image = faceCanvas(look.face || 'smile', sk); a.faceM.map.needsUpdate = true;
        }
        a.look = { hat: look.hat, face: look.face, skin: look.skin, shirt: look.shirt };
    };
    /* Pose: run | jump | slide | idle | wave | cheer | fall */
    W.pose = function (a, dt, mode, spd) {
        var b = a.body, k = 1 - Math.exp(-dt * 14);
        var tl = { legL: 0, legR: 0, armL: 0, armR: 0, bx: 0, by: 0, armRz: 0 };
        if (mode === 'run') {
            a.phase += dt * (6 + (spd || 10) * 0.45);
            var s = Math.sin(a.phase) * 0.95;
            tl.legL = s; tl.legR = -s; tl.armL = -s * 0.9; tl.armR = s * 0.9; tl.by = Math.abs(Math.cos(a.phase)) * 0.12;
        } else if (mode === 'jump') { tl.legL = -0.9; tl.legR = 0.5; tl.armL = 2.6; tl.armR = 2.4; }
        else if (mode === 'slide') { tl.bx = -1.25; tl.legL = 1.25; tl.legR = 1.1; tl.armL = 1.4; tl.armR = 1.6; }
        else if (mode === 'fall') { tl.bx = -1.5; tl.armL = 2.8; tl.armR = 2.6; tl.legL = 0.4; tl.legR = -0.3; }
        else if (mode === 'cheer') { a.phase += dt * 8; tl.armL = 2.9; tl.armR = 2.9; tl.by = Math.abs(Math.sin(a.phase)) * 0.8; }
        else if (mode === 'wave') { a.phase += dt * 8; tl.armR = 2.7 + Math.sin(a.phase) * 0.3; tl.armRz = 0.3; tl.armL = Math.sin(a.phase * 0.25) * 0.08; }
        else { a.phase += dt * 2; tl.armL = Math.sin(a.phase) * 0.06; tl.armR = -Math.sin(a.phase) * 0.06; }
        a.legL.rotation.x = lerp(a.legL.rotation.x, tl.legL, k); a.legR.rotation.x = lerp(a.legR.rotation.x, tl.legR, k);
        a.armL.rotation.x = lerp(a.armL.rotation.x, tl.armL, k); a.armR.rotation.x = lerp(a.armR.rotation.x, tl.armR, k);
        a.armR.rotation.z = lerp(a.armR.rotation.z, tl.armRz, k);
        b.rotation.x = lerp(b.rotation.x, tl.bx, mode === 'fall' ? 1 - Math.exp(-dt * 6) : k);
        b.position.y = lerp(b.position.y, tl.by + (mode === 'slide' ? 0.25 : 0), k);
    };

    /* ================= Kamera ================= */
    W.camMode = function (m) { if ((m === 'run') !== (camMode === 'run')) snap = true; camMode = m; };
    W.shake = function (s) { shake = Math.max(shake, s); };
    var CT = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, off: 0 };
    function setCT(x, y, z, lx, ly, lz, off) { CT.x = x; CT.y = y; CT.z = z; CT.lx = lx; CT.ly = ly; CT.lz = lz; CT.off = off; return CT; }
    function updateCamera(dt) {
        var p = W.player.root.position, t;
        if (camMode === 'run') t = setCT(p.x * 0.45, 8.4, 11.5, p.x * 0.55, 0.6, -22, 0);   // höher: Trupp und Monster im Blick
        else if (camMode === 'shop') t = setCT(1.2, 2.3, -4.6, 0.2, 1.6, 0, -330);
        else if (camMode === 'over') t = setCT(2.2, 3.2, -6.0, 0.2, 0.8, 0.5, -280);
        else t = setCT(2.6, 2.7, -7.2, 0.4, 1.7, 0, -280);
        var k = snap ? 1 : 1 - Math.exp(-dt * (camMode === 'run' ? 8 : 3)); snap = false;
        cam.x = lerp(cam.x, t.x, k); cam.y = lerp(cam.y, t.y, k); cam.z = lerp(cam.z, t.z, k);
        cam.lx = lerp(cam.lx, t.lx, k); cam.ly = lerp(cam.ly, t.ly, k); cam.lz = lerp(cam.lz, t.lz, k);
        var offOld = cam.off; cam.off = lerp(cam.off, t.off, k);
        var sx = 0, sy = 0;
        if (shake > 0) { shake = Math.max(0, shake - dt * 2.5); sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; }
        camera.position.set(cam.x + sx, cam.y + sy, cam.z);
        camera.lookAt(cam.lx, cam.ly, cam.lz);
        if (Math.abs(cam.off - offOld) > 0.01 || !camera.view) camera.setViewOffset(SW, SH, cam.off, 0, SW, SH);
    }

    /* ================= Hauptschleife ================= */
    /* Messmodus (?bench=1): Bildraten-Statistik alle 5 s in die Konsole */
    W.bench = /bench=1/.test(location.search);
    var perf = { iv: [], cpu: [], t0: 0, raf: 0 };
    function perfLog(now) {
        if (!W.bench) return;
        if (!perf.t0) perf.t0 = now;
        if (now - perf.t0 < 5000) return;
        var iv = perf.iv.slice().sort(function (a, b) { return a - b; }), cpu = perf.cpu.slice().sort(function (a, b) { return a - b; });
        function q(a, p) { return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) : '-'; }
        console.log('PERF fps=' + (perf.iv.length / ((now - perf.t0) / 1000)).toFixed(1) + ' raf=' + (perf.raf / ((now - perf.t0) / 1000)).toFixed(0) +
            ' iv50=' + q(iv, 0.5) + ' iv95=' + q(iv, 0.95) + ' ivmax=' + q(iv, 0.999) + ' cpu50=' + q(cpu, 0.5) + ' cpu95=' + q(cpu, 0.95) +
            ' calls=' + renderer.info.render.calls + ' tris=' + renderer.info.render.triangles + ' zone=' + skyMix.toFixed(1) + ' speed=' + W.speed.toFixed(0));
        perf.iv = []; perf.cpu = []; perf.t0 = now; perf.raf = 0;
    }
    function loop(t) {
        requestAnimationFrame(loop);
        perf.raf++;
        if (document.hidden) { last = t; return; }
        var minDt = W.fpsCap ? 1000 / W.fpsCap : 0;
        if (t - last < minDt - 1) return;
        perf.iv.push(t - last);
        var c0 = performance.now();
        var dt = Math.min(0.1, (t - last) / 1000); last = t; time += dt;
        for (var i = 0; i < hooks.length; i++) hooks[i](dt);
        var v = W.speed;
        trackTex.offset.y = (trackTex.offset.y + v * dt / 2.6) % 1;
        ground.material.map.offset.y = (ground.material.map.offset.y + v * dt / 2.6) % 1;
        var span = W._step * slots.length;
        for (var si = 0; si < slots.length; si++) {
            var s = slots[si];
            s.z += v * dt;
            if (s.z > 26) place(s, s.z - span, zoneAhead);
            else s.cur.position.z = s.z;
        }
        if (skyMix < 1 || !tmpC) { skyMix = Math.min(1, skyMix + dt * 0.55); applySky(); }
        updateGates(dt, v);
        if (clouds.visible) updateClouds(dt);
        updateSnow(dt, v);
        animateDragon(dt);
        if (moon.visible) { if (camMode === 'run') moon.position.set(-55, 62, -190); else moon.position.set(-60, 48, 185); }
        drawCoins();
        updateBurst(dt);
        updateCamera(dt);
        renderer.render(scene, camera);
        perf.cpu.push(performance.now() - c0);
        perfLog(t);
    }
    W.time = function () { return time; };
})(window);
