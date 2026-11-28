// Pixel-Art für Icon und Banner (eigene Gestaltung): Wächter-Trupp schießt Sterne auf einen Krabbler
function drawScene(c, W, H, cx, by, s) {
  var g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  function r(x, y, w, h, col) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  var hz = Math.round(H * 0.42);
  r(0, 0, W, hz, '#7cc8ff'); r(0, hz, W, H - hz, '#4fd9a0');
  for (var i = 0; i < W * H / 70; i++) r((i * 37) % W, hz + 2 + (i * 53) % (H - hz - 2), 1, 1, ['#ff7ab8', '#ffe14d', '#ffffff'][i % 3]);
  var lanes = ['#e6c98a', '#8d97a8', '#d08a45'];
  for (var y = hz; y < H; y++) { var f = (y - hz) / (H - hz), w = 6 + f * W * 0.8; for (var l = 0; l < 3; l++) r(cx - w / 2 + l * w / 3, y, w / 3, 1, lanes[l]); }
  // Krabbler (grüner Pixel-Käfer) oben
  var kx = cx, ky = hz + 3 * s;
  r(kx - 6 * s, ky, 12 * s, 6 * s, '#a6d94a'); r(kx - 5 * s, ky - 2 * s, 10 * s, 2 * s, '#2f7d32');
  r(kx - 4 * s, ky + 2 * s, 2 * s, 2 * s, '#ffffff'); r(kx + 2 * s, ky + 2 * s, 2 * s, 2 * s, '#ffffff'); r(kx - 3 * s, ky + 3 * s, 1 * s, 1 * s, '#111'); r(kx + 3 * s, ky + 3 * s, 1 * s, 1 * s, '#111');
  for (var k = -1; k <= 1; k++) { r(kx - 9 * s, ky + (2 + k * 2) * s, 3 * s, 1 * s, '#1f3d1f'); r(kx + 6 * s, ky + (2 + k * 2) * s, 3 * s, 1 * s, '#1f3d1f'); }
  // Sterne-Schüsse
  for (var b = 0; b < 4; b++) { var yy = by - (14 + b * 7) * s; r(cx - 4 * s + (b % 2) * 6 * s, yy, 2 * s, 3 * s, '#ffe14d'); r(cx - 4.5 * s + (b % 2) * 6 * s, yy + 1 * s, 3 * s, 1 * s, '#fff3b0'); }
  // Wächter-Trupp (blau, oranger Helm)
  function guard(x, y, k) {
    r(x - 3 * k, y - 4 * k, 6 * k, 4 * k, '#2b3a67');
    r(x - 4 * k, y - 10 * k, 8 * k, 6 * k, '#3b82f6');
    r(x - 3 * k, y - 15 * k, 6 * k, 5 * k, '#f1c27d');
    r(x - 3.5 * k, y - 17 * k, 7 * k, 2 * k, '#ffa62b');
    r(x + 2 * k, y - 12 * k, 2 * k, 5 * k, '#e9e3ff');
  }
  var gs = s * 0.62; guard(cx - 9 * gs, by - 4 * gs, gs * 0.85); guard(cx + 9 * gs, by - 4 * gs, gs * 0.85); guard(cx, by, gs);
}
