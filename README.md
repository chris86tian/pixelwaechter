# Pixel-Wächter 🛡️

![Pixel-Wächter](docs/banner.png)

Eigenes Lane-Shooter-Spiel im Pixel-Block-Look für den Fire TV (three.js, Basis: PixelRunner-Engine) – **ohne Werbung, ohne Abo, ohne Käufe**. Alle Figuren, Monster, Texturen und Songs sind eigene Entwürfe.

## Installieren

APK herunterladen: **[PixelWaechter-FireTV.apk](https://github.com/chris86tian/pixelwaechter/releases/latest/download/PixelWaechter-FireTV.apk)** und per *Downloader*-App oder `adb install` auf den Fire TV / Android TV spielen.

## Screenshots

| Titel | Boss am Zonenende | Neverland | Portal |
|---|---|---|---|
| ![Titel](docs/title.jpg) | ![Boss](docs/boss.jpg) | ![Neverland](docs/neverland.jpg) | ![Portal](docs/portal.jpg) |

## Spiel

- **3 Positionen:** ◀ ▶ wechselt zwischen links, Mitte, rechts – der Trupp schießt von allein
- **Tore:** 🔵 +N und 🟢 ×2 bringen Wächter, 🔴 −N kostet welche. Anschießen macht +Tore stärker
- **Waffenkisten aufschießen:** ✨ Sternblaster → 💫 Doppelblaster → 🔆 Laser → 🎇 Funkenwerfer → 🚀 Raketen
- **Monster:** Krabbler, Brummklotz, Fledermaus, Steinkoloss; am Ende jeder Zone ein Boss (Riesen-Brummi), in der Drachenschlucht der Drache
- **Die große Reise:** Bonbon-Wiese → Mine → Neverland → Drachenschlucht, Musik je Zone (Phonk oder Chiptune), Bossmusik
- **Verbessern:** mit Gold Start-Trupp, Startwaffe und Feuertempo ausbauen · 2 Profile · 8 Abzeichen

APK bauen: `./build_apk.sh` (JDK 17 + Android SDK build-tools 34) · Messmodus: `adb shell am start -n de.pixelwaechter.tv/.MainActivity --ez bench true` → `adb logcat -s PixelWaechter`
Schriften: Pixelify Sans und Fredoka (SIL Open Font License 1.1).
