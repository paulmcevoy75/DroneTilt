# Publishing on Google Play

## App IDs (permanent once uploaded)
- Full: `com.paulmcevoyguitars.dronetilt` — open `DroneTilt/android` in Android Studio
- Lite (free): `com.paulmcevoyguitars.dronetilt.lite` — open `DroneTiltLite/android`

## 1. Build a signed release bundle (do this for each edition)
Android Studio → ☰ → **Build → Generate Signed App Bundle or APK → Android App Bundle**
→ **Create new…** key store (first time only). Use the **same key store for every update** of that app.
**Back up the .jks file and passwords in two safe places.** Losing them means you can’t update the app.
Choose **release**, then Create. The .aab file is what you upload.
Each new upload needs a higher `versionCode` in `android/app/build.gradle`.

## 2. Play Console
- One-time US$25 developer account: https://play.google.com/console
- Personal accounts made after Nov 2023 must run a **closed test with at least 12 testers for 14 days** before going to production. Start this early (invite testers by email; the Lite edition can be tested the same way).
- Create each app → fill in the listing → upload the .aab to **Testing → Closed testing** first.

## 3. Store listing text

**Drone Tilt** — short description (80 chars):
Voice-led drone chords you change with your head while you play.

Full description:
Drone Tilt plays rich, sustained chords and lets you move through a progression with your head — nod to change chords, turn your head to swell the volume, tilt to pause or fade out — so your hands never leave your instrument.
• Chords, your own note sets, or scales that slowly drift through their notes
• Every jazz chord type, plus smooth automatic voice leading
• 25 sounds: pads, felt and natural piano, Hammond organ, flamenco tremolo guitar, bowed saw, choirs, Balkan voices, singing earth with crickets, sea storm and more
• Octave bass, tone control and ambiences: campfire, rain, storm, stream, ocean, a numbers station and more
• Save songs; import progressions from iReal Pro
• Face tracking happens entirely on your phone — no video is recorded or sent anywhere.
Made by guitarist and luthier Paul McEvoy.

**Drone Tilt Lite** — short description:
Free taste of Drone Tilt: head-controlled drone chords with one sound.

## 4. App content answers
- **Privacy policy URL**: host the text below on your site, e.g. `paulmcevoyguitars.com/drone-tilt-privacy`.
- **Data safety**: no data collected, no data shared. (Camera frames are processed on the device only and never stored or transmitted.)
- **Ads**: no. **Target audience**: 13+ (or all ages). **Content rating**: complete the questionnaire — no violence, etc.
- **Permissions**: Camera — used only to detect head movement for hands-free control.

## Privacy policy (paste onto your website)
Drone Tilt / Drone Tilt Lite — Privacy Policy
The app uses your device’s front camera only to detect head and face movements so you can control the music hands-free. Camera images are processed on your device in real time and are never recorded, stored, or sent anywhere. The app does not collect, store, or share any personal information. Songs and settings you create are saved only on your device. Contact: (your email) — paulmcevoyguitars.com
