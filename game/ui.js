/* Pixel-Wächter – Menüs, Fernbedienung, Profile, Verbesserungen, Abzeichen, Ton */
(function () {
    'use strict';
    var W = window.NSW, Q = window.PWG, AU = window.NSAUDIO;
    var app = document.getElementById('app');
    var SAVE = 'pw_save_v1';
    var screen = 'title', focused = null, backFn = null, ctx = {}, timers = [], muted = false, unlocked = false;

    /* ================= Daten ================= */
    var UPS = [
        ['squad', '👥', 'Start-Trupp', 'Mehr Wächter beim Start', 5, function (l) { return 80 * (l + 1); }],
        ['weapon', '🎁', 'Startwaffe', 'Mit besserer Waffe starten', 2, function (l) { return 300 * (l + 1); }],
        ['rate', '⚡', 'Feuertempo', '+12 % schneller schießen', 4, function (l) { return 150 * (l + 1); }]
    ];
    var BADGES = [
        ['first', '🛡️', 'Erster Einsatz', function (r) { return true; }],
        ['k100', '👾', '100 Monster in einem Lauf', function (r) { return r.kills >= 100; }],
        ['s30', '👥', '30 Wächter gleichzeitig', function (r) { return r.maxSquad >= 30; }],
        ['boss', '👑', 'Ersten Boss besiegt', function (r) { return r.stats.bosses >= 1; }],
        ['rocket', '🚀', 'Raketen bekommen', function (r) { return r.weapon >= 4; }],
        ['dragon', '🐉', 'Den Drachen besiegt', function (r) { return r.stats.dragon >= 1; }],
        ['m1000', '🗺️', '1.000 Meter verteidigt', function (r) { return r.dist >= 1000; }],
        ['tour', '🏁', 'Die große Runde geschafft', function (r) { return r.loop >= 1; }]
    ];
    function mkProfile(i) { return { name: 'Spieler ' + (i + 1), color: i ? '#f472b6' : '#22d3ee', best: 0, gold: 0, runs: 0, ups: { squad: 0, weapon: 0, rate: 0 }, badges: [], look: { hat: i ? 'hair' : 'cap', face: i ? 'grin' : 'cool', skin: i ? 1 : 0, shirt: i ? '#f472b6' : '#3b82f6' } }; }
    var D = load() || { profiles: [mkProfile(0), mkProfile(1)], cur: 0, musicStyle: 'phonk' };
    function load() { try { var t = localStorage.getItem(SAVE); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
    function save() { try { localStorage.setItem(SAVE, JSON.stringify(D)); } catch (e) { } }
    function P() { return D.profiles[D.cur]; }

    function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
    function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function fit() {
        var st = document.getElementById('stage'), w = window.innerWidth, h = window.innerHeight, s = Math.min(w / 1280, h / 720);
        st.style.transform = 'translate(' + Math.round((w - 1280 * s) / 2) + 'px,' + Math.round((h - 720 * s) / 2) + 'px) scale(' + s + ')';
    }
    window.addEventListener('resize', fit); fit();

    /* ================= Ton ================= */
    function sfx(k) { AU.sfx(k); }
    var ZM = { chip: ['meadow', 'mine', 'nebel', 'dragon', 'grusel'], phonk: ['phonk', 'phonkMine', 'phonkNebel', 'phonk2', 'phonkHell'] };
    function musicOn(mode) {
        var st = D.musicStyle || 'phonk';
        if (st === 'off' || mode === 'off') { AU.music(null); return; }
        if (mode === 'boss') AU.music(st === 'phonk' ? 'phonk2' : 'dragon', 1);
        else if (mode === 'run') AU.music(ZM[st][Q.zone || 0], 1);
        else AU.music(st === 'phonk' ? 'phonkMenu' : 'title', 0.8);
    }
    var STYLES = [['phonk', '🔊 Phonk'], ['chip', '🎵 Chiptune'], ['off', '🔇 Musik aus']];
    function styleOf() { for (var i = 0; i < STYLES.length; i++) if (STYLES[i][0] === D.musicStyle) return STYLES[i]; return STYLES[0]; }
    var toastT = null;
    function toast(m) { var el = document.getElementById('toast'); el.innerHTML = m; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('on'); }, 2000); }
    var badgeQ = [], badgeBusy = false;
    function showBadge() {
        if (badgeBusy || !badgeQ.length) return;
        var b = badgeQ.shift(), el = document.getElementById('badge');
        badgeBusy = true;
        el.innerHTML = '<div class="bi">' + b[1] + '</div><div><div class="bk">🏅 Abzeichen!</div><div class="bn">' + esc(b[2]) + '</div><div class="bp">' + esc(b.who) + '</div></div>';
        el.classList.add('on'); sfx('badge');
        setTimeout(function () { el.classList.remove('on'); setTimeout(function () { badgeBusy = false; showBadge(); }, 400); }, 2600);
    }
    function award(p, b) { if (p.badges.indexOf(b[0]) >= 0) return; p.badges.push(b[0]); var x = b.slice(); x.who = p.name; badgeQ.push(x); showBadge(); }

    /* ================= Navigation ================= */
    function show(html, opts) {
        clearTimers(); opts = opts || {};
        backFn = opts.back || null;
        app.innerHTML = '<div class="screen">' + html + '</div>';
        focused = null;
        var keep = opts.keep && app.querySelector('[data-key="' + opts.keep + '"]');
        setFocus(keep || app.querySelector('[data-auto]') || first());
    }
    function cands() { var m = app.querySelector('.modal'), list = (m || app).querySelectorAll('[data-f]'), out = []; for (var i = 0; i < list.length; i++) if (list[i].getClientRects().length) out.push(list[i]); return out; }
    function first() { return cands()[0] || null; }
    function setFocus(el) { if (focused) focused.classList.remove('f'); focused = el; if (el) el.classList.add('f'); }
    function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    function ov(a1, a2, b1, b2) { return Math.min(a2, b2) - Math.max(a1, b1) > 6; }
    function move(dir) {
        var list = cands(); if (!list.length) return;
        if (!focused || list.indexOf(focused) < 0) { setFocus(list[0]); return; }
        var from = focused.getBoundingClientRect(), fc = center(from), best = null, bs = Infinity;
        list.forEach(function (el) {
            if (el === focused) return;
            var r = el.getBoundingClientRect(), c = center(r), p, o;
            if (dir === 'up') { if (c.y >= fc.y - 6) return; p = fc.y - c.y; o = ov(from.left, from.right, r.left, r.right) ? 0 : Math.abs(c.x - fc.x); }
            if (dir === 'down') { if (c.y <= fc.y + 6) return; p = c.y - fc.y; o = ov(from.left, from.right, r.left, r.right) ? 0 : Math.abs(c.x - fc.x); }
            if (dir === 'left') { if (c.x >= fc.x - 6) return; p = fc.x - c.x; o = ov(from.top, from.bottom, r.top, r.bottom) ? 0 : Math.abs(c.y - fc.y); }
            if (dir === 'right') { if (c.x <= fc.x + 6) return; p = c.x - fc.x; o = ov(from.top, from.bottom, r.top, r.bottom) ? 0 : Math.abs(c.y - fc.y); }
            var sc = p + o * 2.2; if (sc < bs) { bs = sc; best = el; }
        });
        if (best) { setFocus(best); sfx('move'); }
    }
    var H = {};
    function act(el) {
        if (!el || Date.now() < (ctx.lockUntil || 0)) return;
        if (el.classList.contains('dis')) { sfx('no'); toast(el.getAttribute('data-why') || 'Geht gerade nicht.'); return; }
        var h = H[el.getAttribute('data-a')];
        if (h) { sfx('click'); h(el.getAttribute('data-v'), el); }
    }
    function btn(label, a, v, o) {
        o = o || {};
        var key = a + (v !== undefined && v !== null ? ':' + v : '');
        return '<button class="btn ' + (o.cls || '') + (o.dis ? ' dis' : '') + '" data-f data-key="' + esc(key) + '" data-a="' + a + '"' + (v !== undefined && v !== null ? ' data-v="' + esc(v) + '"' : '') +
            (o.auto ? ' data-auto' : '') + (o.why ? ' data-why="' + esc(o.why) + '"' : '') + (o.style ? ' style="' + o.style + '"' : '') + '>' + label + '</button>';
    }
    app.addEventListener('click', function (e) { var el = e.target.closest('[data-f]'); if (el) { setFocus(el); act(el); } });
    document.addEventListener('keydown', function (e) {
        AU.unlock(); if (!unlocked) { unlocked = true; musicOn(screen === 'run' ? 'run' : 'menu'); }
        var k = e.key, c = e.keyCode;
        var dir = (k === 'ArrowUp' || c === 38) ? 'up' : (k === 'ArrowDown' || c === 40) ? 'down' : (k === 'ArrowLeft' || c === 37) ? 'left' : (k === 'ArrowRight' || c === 39) ? 'right' : null;
        var inRun = screen === 'run' && !app.querySelector('.modal');
        if (dir) {
            e.preventDefault();
            if (inRun) { if (e.repeat) return; if (dir === 'left' || dir === 'right') { var b = Q.lane; Q.input(dir); if (Q.lane !== b) sfx('lane'); } return; }
            move(dir); return;
        }
        if (k === 'Enter' || k === ' ' || c === 13 || c === 23) { e.preventDefault(); if (e.repeat) return; if (inRun) { pause(); return; } act(focused); }
        else if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); window.tvBack(); }
        else if (k === 'm') toggleMute();
    }, true);
    window.tvBack = function () {
        var m = app.querySelector('.modal');
        if (m) { closeModal(); if (screen === 'run' && Q.shopPending) Q.closeShop(); if (screen === 'run' && Q.paused) resume(); return true; }
        if (screen === 'run') { pause(); return true; }
        if (backFn) { var r = backFn(); return r !== false; }
        return false;
    };
    window.tvKey = function (n) {
        if (n === 'playpause') { if (screen === 'run' && !app.querySelector('.modal')) pause(); else act(focused); return true; }
        if (n === 'menu') { toggleMute(); return true; }
        return true;
    };
    window.pwPause = function () { if (screen === 'run' && Q.on && !Q.dead && !Q.paused) pause(); };
    function toggleMute() { muted = !muted; AU.setMuted(muted); toast(muted ? '🔇 Ton aus' : '🔊 Ton an'); }
    var modalPrev = null;
    function modal(html, cls) {
        closeModal(); modalPrev = focused;
        var m = document.createElement('div'); m.className = 'modal' + (cls ? ' ' + cls : ''); m.innerHTML = '<div class="card">' + html + '</div>';
        app.querySelector('.screen').appendChild(m);
        setFocus(m.querySelector('[data-auto]') || m.querySelector('[data-f]'));
    }
    function closeModal() { var m = app.querySelector('.modal'); if (m) { if (m.classList.contains('wide')) document.getElementById('stage').classList.remove('shopping'); m.remove(); setFocus(modalPrev && modalPrev.isConnected ? modalPrev : first()); } }
    H.close = function () { closeModal(); };

    /* ================= Hintergrund ================= */
    var idle = 'run';
    function showAvatar(pose, speed) {
        W.setLook(W.player, P().look);
        W.player.root.position.set(0, 0, 0); W.player.root.visible = true;
        W.player.shield.visible = false; W.player.balloon.visible = false;
        idle = pose; W.speed = speed || 0;
    }
    W.hook(function (dt) {
        if (Q.on) { Q.step(dt); updateHud(); return; }
        W.pose(W.player, dt, idle, W.speed || 8);
    });

    /* ================= Titel ================= */
    function logo() {
        function word(w, cls) { return '<span class="' + cls + '">' + w.split('').map(function (c) { return '<span class="lt">' + c + '</span>'; }).join('') + '</span>'; }
        return '<div class="logo">' + word('PIXEL', 'k1') + '<br>' + word('WÄCHTER', 'k2') + '</div>';
    }
    function title() {
        screen = 'title';
        W.showZone(0); musicOn('menu');
        W.camMode('title'); showAvatar('wave', 0);
        function pbtn(i) { var p = D.profiles[i]; return btn('<span style="color:' + p.color + '">' + esc(p.name) + '</span><span class="sub">🏆 ' + fmt(p.best) + ' · <i class="cn"></i> ' + fmt(p.gold) + '</span>', 'prof', i, { cls: D.cur === i ? 'on' : '', style: 'flex:1;flex-direction:column;align-items:flex-start' }); }
        show('<div class="shade"></div><div class="col grow" style="width:610px;justify-content:center;gap:14px;position:relative">' + logo() +
            '<div class="big shadow">Halte die Stellung! Sammle Wächter, hol dir neue Waffen und stopp die Monster.</div>' +
            '<div class="row">' + pbtn(0) + pbtn(1) + '</div>' +
            btn('▶ Los geht\'s!', 'play', null, { cls: 'gold', auto: true, style: 'justify-content:center;font-size:30px' }) +
            '<div class="row">' + btn('⬆️ Verbessern', 'shop', null, { style: 'flex:1;justify-content:center' }) + btn('🏅 Abzeichen', 'badges', null, { style: 'flex:1;justify-content:center' }) + '</div>' +
            '<div class="row">' + btn(styleOf()[1], 'music', null, { style: 'flex:1.6;justify-content:center' }) + btn('❓', 'help', null, { style: 'flex:0.4;justify-content:center' }) + '</div></div>',
            { back: function () { return false; }, keep: ctx.keep });
        ctx.keep = null;
    }
    H.title = function () { title(); };
    H.prof = function (v) { D.cur = +v; save(); ctx.keep = 'prof:' + v; title(); };
    H.music = function () { var i = STYLES.map(function (x) { return x[0]; }).indexOf(D.musicStyle); D.musicStyle = STYLES[(i + 1) % STYLES.length][0]; save(); musicOn('menu'); ctx.keep = 'music'; title(); };
    H.help = function () {
        screen = 'help';
        show('<h2>So geht\'s</h2><div class="row grow" style="gap:18px;margin-top:16px">' +
            '<div class="card col grow"><h3>🎮 Steuerung</h3><div class="big">◀ ▶ Position wechseln<br>(links, Mitte, rechts)<br>Dein Trupp schießt von allein!<br>OK oder Zurück = Pause</div></div>' +
            '<div class="card col grow"><h3>🚪 Tore & Kisten</h3><div>🔵 <b>+3</b> und 🟢 <b>×2</b>: mehr Wächter<br>🔴 <b>−2</b>: Wächter weg – ausweichen!<br>Anschießen macht blaue Tore stärker.<br>🛒 Truhe aufschießen = <b>Shop</b>!<br>Mit dem Gold aus dem Lauf Waffen, Wächter, Schild und Sterne kaufen.</div></div>' +
            '<div class="card col grow"><h3>👾 Monster</h3><div>👻 <b>Geister</b> sind nur sichtbar treffbar. 💣 <b>Knallköpfe</b> abschießen, sonst explodieren sie! Schneebälle, Loren, Kristalltürme und Geysire: ausweichen!<br>Bosse: Frosti XXL, Riesen-Brummi, Kristall-Golem, Drache und der <b>Knochenkönig</b> in der Totenkopf-Hölle.</div></div>' +
            '</div><div class="row" style="justify-content:flex-end;margin-top:16px">' + btn('Verstanden', 'title', null, { cls: 'gold', auto: true }) + '</div>', { back: title });
    };

    /* ================= Einsatz ================= */
    var hud = {};
    H.play = function () { startRun(); };
    function startRun() {
        var p = P();
        screen = 'run';
        W.setLook(W.player, p.look);
        show('<div class="hud row" style="align-items:flex-start">' +
            '<div class="box pl" style="border-left-color:' + p.color + '"><div class="k" style="color:' + p.color + '">' + esc(p.name) + '</div><div class="v" id="hScore">0</div></div>' +
            '<div class="box"><div class="k">Wächter</div><div class="v" id="hSquad">👥 3</div></div>' +
            '<div class="box"><div class="k">Waffe</div><div class="v" id="hWeapon"></div></div>' +
            '<div class="box trip"><div class="k" id="hLoop">Reise · Runde 1</div><div class="tripbar"><span>🎄</span><span>⛏️</span><span>🌙</span><span>🐉</span><span>💀</span><i id="hTrip"></i></div></div>' +
            '<div class="grow"></div><div class="box coinbox"><div class="v"><i class="cn"></i> <span id="hGold">0</span></div></div></div>' +
            '<div class="bossbar" id="hBoss"><div class="bn" id="hBossName"></div><div class="bt"><i id="hBossFill"></i></div></div>' +
            (p.runs < 3 ? '<div class="tut" id="tut">◀ ▶ Position · Tore sammeln · 🛒 Truhen = Shop</div>' : ''), { back: function () { pause(); } });
        hud = { score: document.getElementById('hScore'), squad: document.getElementById('hSquad'), weapon: document.getElementById('hWeapon'), gold: document.getElementById('hGold'),
            trip: document.getElementById('hTrip'), loop: document.getElementById('hLoop'), boss: document.getElementById('hBoss'), bossName: document.getElementById('hBossName'), bossFill: document.getElementById('hBossFill'), last: {} };
        if (p.runs < 3) later(function () { var t = document.getElementById('tut'); if (t) t.classList.add('off'); }, 8000);
        var shotN = 0;
        Q.start({
            onShot: function () { if (++shotN % 2 === 0) sfx('shoot'); },
            onKill: function () { sfx('kill'); },
            onGate: function (d) { if (d > 0) { sfx('gate'); toast('👥 +' + d + ' Wächter!'); } else if (d < 0) { sfx('hurt'); toast('😬 ' + d + ' Wächter'); } },
            onShop: function (bonus) { if (W.bench) { Q.autoShop(); return; } openShop(bonus); },
            onShieldHit: function (left) { sfx('shield'); toast(left ? '🛡️ Schild hält! Noch ' + left : '🛡️ Schild ist weg!'); },
            onCrate: function (tunnel) { toast(tunnel ? '🛒 Vor dem Tunnel: <b>Shop-Truhe</b>! Schieß sie auf!' : '🛒 <b>Shop-Truhe</b>! Schieß sie auf und kauf ein!'); },
            onHazard: function (d) { sfx('no'); toast('⚠️ ' + d.icon + ' <b>' + d.name + '</b> – unzerstörbar, ausweichen!'); },
            onThrow: function () { sfx('lane'); },
            onShield: function (on) { if (on) sfx('shield'); },
            onBossCharge: function (b) { sfx('boss'); toast('⚠️ ' + b.icon + ' ' + b.name + ' stürmt los! Schnell besiegen!'); },
            onHurt: function (n) { sfx('hurt'); toast('💥 −' + n + ' Wächter'); },
            onBoss: function (b) { sfx('boss'); if (b.dragon || b.kind === 'koenig') sfx('roar'); musicOn('boss'); toast(b.icon + ' ' + b.name + ' greift an!' + (b.kind === 'golem' ? ' Schieß, wenn das Schild aus ist!' : b.kind === 'frosti' ? ' Weich den Schneebällen aus!' : b.kind === 'koenig' ? ' Weich den Feuerschädeln aus!' : '')); },
            onRage: function (b) { sfx('roar'); toast('😡 ' + b.name + ' wird wütend!'); },
            onNewMonster: function (d) { sfx(d.boom ? 'fuse' : 'boo'); toast(d.icon + ' <b>' + d.name + '</b> – ' + d.tip); },
            onGhosts: function () { sfx('boo'); },
            onBoom: function (byShot) { sfx('boom'); },
            onBossEnd: function (won, gold) { musicOn('run'); if (won) { sfx('record'); toast('🏆 Boss besiegt! +' + gold + ' Gold'); } else toast('😵 Der Boss ist durchgebrochen!'); },
            onSpit: function () { sfx('fire'); },
            onZone: function (z) { sfx('zone'); if (!Q.boss) musicOn('run'); if (z === 0) return; toast(['🎄 Zurück auf der Bonbon-Wiese!', '🔦 Ab in die Mine!', '🌙 Durchs Portal nach Neverland!', '🐉 Die Drachenschlucht!', '💀 Die Totenkopf-Hölle … pass auf!'][z]); },
            onLoop: function (n, look) { sfx('record'); toast('🏁 Runde ' + (n + 1) + ': ' + look + ' – alles wird stärker!'); },
            onCrash: function () { sfx('crash'); musicOn('off'); },
            onEnd: function (r) { runEnded(r); }
        }, { squad: 5 + p.ups.squad, weapon: p.ups.weapon, rate: p.ups.rate });
        musicOn('run'); sfx('go');
        toast('Halte die Stellung! 🛡️');
    }
    var hudT = 0;
    function updateHud() {
        if (!hud.score) return;
        var now = performance.now(); if (now - hudT < 90) return; hudT = now;
        var l = hud.last;
        if (l.s !== Q.score) { l.s = Q.score; hud.score.textContent = fmt(Q.score); }
        if (l.q !== Q.squad) { l.q = Q.squad; hud.squad.textContent = '👥 ' + Q.squad; }
        if (l.w !== Q.weapon * 100 + Q.stars * 10 + Q.shieldHits) { l.w = Q.weapon * 100 + Q.stars * 10 + Q.shieldHits; var w = Q.WEAPONS[Q.weapon]; hud.weapon.innerHTML = w.icon + ' ' + w.name + (Q.stars ? ' <span style="color:#ffd23f">' + '★'.repeat(Q.stars) + '</span>' : '') + (Q.shieldHits ? ' 🛡️' + Q.shieldHits : ''); }
        if (l.g !== Q.gold) { l.g = Q.gold; hud.gold.textContent = fmt(Q.gold); }
        var tp = Math.round((Q.dist % Q.LOOP_LEN) / Q.LOOP_LEN * 190);
        if (l.tp !== tp) { l.tp = tp; hud.trip.style.transform = 'translateX(' + tp + 'px)'; }
        if (l.lp !== Q.loop) { l.lp = Q.loop; hud.loop.textContent = 'Reise · Runde ' + (Q.loop + 1); }
        var b = Q.boss, bf = b ? Math.max(0, Math.round(b.hp / b.maxhp * 100)) : -1;
        var bk = bf + (b && b.shield ? 's' : '') + (b && b.phase === 'charge' ? 'c' : '');
        if (l.b !== bk) { l.b = bk; hud.boss.classList.toggle('on', !!b); if (b) { hud.bossName.textContent = (b.shield ? '🛡️ ' : b.phase === 'charge' ? '⚠️ ' : '') + b.icon + ' ' + b.name; hud.bossFill.style.transform = 'scaleX(' + (bf / 100) + ')'; } }
    }
    function pause() {
        if (!Q.on || Q.dead) return;
        Q.pause(true); AU.duck(true);
        modal('<h2>⏸️ Pause</h2><div class="big">' + fmt(Q.score) + ' Punkte · 👥 ' + Q.squad + ' Wächter · <i class="cn"></i> ' + Q.gold + '</div><div class="row">' +
            btn('▶ Weiter', 'resume', null, { cls: 'gold', auto: true, style: 'flex:1;justify-content:center' }) + btn('Aufgeben', 'giveup', null, { cls: 'danger', style: 'flex:1;justify-content:center' }) + '</div>');
    }
    function resume() { Q.pause(false); AU.duck(false); }
    /* ---------- Shop im Lauf (öffnet sich bei jeder Truhe) ---------- */
    function openShop(bonus) {
        if (!Q.on || Q.dead) return;
        Q.pause(true); AU.duck(true); sfx('weapon');
        renderShop(null, bonus);
    }
    function renderShop(keep, bonus) {
        var items = Q.shopItems();
        modal('<div class="row" style="align-items:center"><h2 class="grow">🛒 Truhen-Shop' + (bonus ? ' <small style="font-size:22px">(+' + bonus + ' Gold aus der Truhe)</small>' : '') + '</h2>' +
            '<div class="pw gold"><i class="cn"></i> ' + fmt(Q.gold) + '</div></div>' +
            '<div class="shopgrid four">' + items.map(function (it) {
                var price = it.on ? '✓ dabei' : it.own ? 'gratis' : it.max ? '✓ voll' : '<i class="cn"></i> ' + fmt(it.price);
                return btn('<span style="font-size:34px">' + it.icon + '</span><span class="nm">' + esc(it.name) + '</span><span class="sub">' + esc(it.desc) + '</span><span class="price">' + price + '</span>',
                    'buy', it.id, { cls: it.on ? 'on' : (!it.can ? 'locked' : '') });
            }).join('') + '</div>' +
            '<div class="row">' + btn('▶ Weiter kämpfen', 'shopdone', null, { cls: 'gold', auto: !keep, style: 'flex:1;justify-content:center;font-size:26px' }) + '</div>' +
            '<div class="sub" style="text-align:center;opacity:.8">Ungenutztes Gold nimmst du nach dem Lauf mit.</div>', 'wide');
        document.getElementById('stage').classList.add('shopping');
        if (keep) { var cd = app.querySelector('.modal.wide .card'); if (cd) cd.style.animation = 'none'; var el = app.querySelector('[data-key="buy:' + keep + '"]'); if (el) setFocus(el); }
    }
    H.buy = function (id) {
        var r = Q.buy(id);
        if (!r.ok) { sfx('no'); if (r.msg) toast(r.msg); return; }
        sfx(id.charAt(0) === 'w' ? 'weapon' : 'buy'); toast(r.msg);
        renderShop(id);
    };
    H.shopdone = function () { closeModal(); Q.closeShop(); resume(); };
    H.resume = function () { closeModal(); resume(); };
    H.giveup = function () { closeModal(); Q.pause(false); AU.duck(false); var r = Q.result(); Q.stop(); musicOn('off'); runEnded(r); };

    function runEnded(r) {
        var p = P();
        Q.stop();
        p.runs++; p.gold += r.gold;
        var rec = r.score > p.best; if (rec) p.best = r.score;
        BADGES.forEach(function (b) { if (b[3](r)) award(p, b); });
        save();
        screen = 'over'; ctx.lockUntil = Date.now() + 1100;
        W.camMode('over'); showAvatar(rec ? 'cheer' : 'idle', 0);
        if (rec) sfx('record');
        later(function () { musicOn('menu'); }, 1500);
        show('<div class="shade"></div><div class="col grow" style="width:620px;justify-content:center;gap:14px;position:relative">' +
            '<h1>' + (rec ? '🏆 Neuer Rekord!' : 'Stellung gefallen!') + '</h1>' +
            '<div class="card col" style="gap:6px"><div class="stat"><span>Punkte</span><b style="font-size:40px">' + fmt(r.score) + '</b></div>' +
            '<div class="stat"><span>Strecke</span><b>' + fmt(r.dist) + ' m</b></div><div class="stat"><span>Monster gestoppt</span><b>' + fmt(r.kills) + '</b></div>' +
            '<div class="stat"><span>Größter Trupp</span><b>👥 ' + r.maxSquad + '</b></div><div class="stat"><span>Gold</span><b class="gold">+ ' + fmt(r.gold) + ' <i class="cn"></i></b></div>' +
            '<div class="stat"><span>Rekord von ' + esc(p.name) + '</span><b>' + fmt(p.best) + '</b></div></div>' +
            '<div class="row">' + btn('🔁 Nochmal', 'play', null, { cls: 'gold', auto: true, style: 'flex:1.3;justify-content:center;font-size:28px' }) + btn('⬆️ Verbessern', 'shop', null, { style: 'flex:1;justify-content:center' }) + btn('Menü', 'title', null, { style: 'flex:1;justify-content:center' }) + '</div></div>', { back: title });
    }

    /* ================= Verbessern ================= */
    H.shop = function () { shop(); };
    function shop() {
        screen = 'shop';
        var p = P();
        W.camMode('shop'); showAvatar('wave', 0);
        var items = UPS.map(function (u) {
            var lvl = p.ups[u[0]], max = lvl >= u[4], cost = max ? 0 : u[5](lvl);
            var extra = u[0] === 'squad' ? 'Start: ' + (5 + lvl) + ' Wächter' : u[0] === 'weapon' ? 'Start: ' + Q.WEAPONS[lvl].icon + ' ' + Q.WEAPONS[lvl].name : 'Stufe ' + lvl + ' von ' + u[4];
            return btn('<span style="font-size:34px">' + u[1] + '</span><span class="nm">' + u[2] + '</span><span class="sub">' + u[3] + '<br>' + extra + '</span><span class="price">' + (max ? '✓ voll' : '<i class="cn"></i> ' + fmt(cost)) + '</span>', 'up', u[0], { cls: max ? 'on' : (p.gold < cost ? 'locked' : '') });
        }).join('');
        show('<div class="col" style="width:640px;gap:12px;height:100%">' +
            '<div class="row" style="align-items:center"><h2 class="grow">⬆️ Verbessern</h2><div class="card" style="padding:6px 16px 9px"><b style="color:' + p.color + '">' + esc(p.name) + '</b> · <b class="gold"><i class="cn"></i> ' + fmt(p.gold) + '</b></div></div>' +
            '<div class="upgrid">' + items + '</div>' +
            '<div class="row" style="margin-top:auto">' + btn('▶ Los', 'play', null, { cls: 'gold', style: 'flex:1;justify-content:center' }) + btn('Zurück', 'title', null, { style: 'flex:1;justify-content:center' }) + '</div></div>', { back: title, keep: ctx.keep });
        ctx.keep = null;
    }
    H.up = function (k) {
        var p = P(), u = UPS.filter(function (x) { return x[0] === k; })[0], lvl = p.ups[k];
        if (lvl >= u[4]) { toast('Schon voll ausgebaut!'); return; }
        var cost = u[5](lvl);
        if (p.gold < cost) { sfx('no'); toast('Noch ' + fmt(cost - p.gold) + ' Gold sammeln <i class="cn"></i>'); return; }
        p.gold -= cost; p.ups[k] = lvl + 1; save(); sfx('buy'); toast(u[1] + ' ' + u[2] + ' verbessert!');
        ctx.keep = 'up:' + k; shop();
    };
    H.badges = function () {
        screen = 'badges';
        W.camMode('title'); showAvatar('idle', 0);
        function col(i) {
            var p = D.profiles[i];
            return '<div class="card col grow" style="gap:8px;border-color:' + p.color + '"><b style="color:' + p.color + ';font-size:26px">' + esc(p.name) + ' · ' + p.badges.length + '/' + BADGES.length + '</b><div class="bgrid">' +
                BADGES.map(function (b) { var has = p.badges.indexOf(b[0]) >= 0; return '<div class="bdg' + (has ? '' : ' no') + '"><span>' + b[1] + '</span><small>' + esc(b[2]) + '</small></div>'; }).join('') + '</div></div>';
        }
        show('<h2>🏅 Abzeichen</h2><div class="row grow" style="gap:16px;margin-top:12px">' + col(0) + col(1) + '</div><div class="row" style="justify-content:flex-end;margin-top:12px">' + btn('Zurück', 'title', null, { cls: 'gold', auto: true }) + '</div>', { back: title });
    };

    /* ================= Start ================= */
    window.PWDEBUG = { D: D, H: H, Q: Q, W: W };
    W.init(document.getElementById('three'));
    var started = false; function go() {
        if (started) return; started = true; title();
        if (W.bench) {     // Messmodus: läuft unverwundbar von selbst (wird nicht gespeichert)
            AU.setMuted(true); AU.muted = false;
            setTimeout(function () { startRun(); W.hook(function () { if (Q.on && Q.squad < 12) Q.squad = 12; }); }, 4000);
            setTimeout(function () { if (Q.on) { Q.dist = Math.max(Q.dist, 455); Q.bossDone['0:0'] = true; W.showZone(1); } }, 14000);   // Mine
            setTimeout(function () { if (Q.on) { Q.dist = Math.max(Q.dist, 1805); ['0:1', '0:2', '0:3'].forEach(function (k) { Q.bossDone[k] = true; }); W.showZone(4); } }, 34000);   // Hölle
        }
    }
    if (document.fonts && document.fonts.load) { try { document.fonts.load('700 64px PWNum', '0123456789'); document.fonts.load('700 64px Pixelify', 'Ab'); } catch (e) { } }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); setTimeout(go, 1500);
})();
