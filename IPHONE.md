# Making the iPhone version without a Mac

Apple only builds iPhone apps on a Mac, but you can rent one in the cloud for each build.
This project is set up for **Codemagic** (free tier: 500 build minutes a month; one build takes ~10–15 minutes).

## What you need
- **Apple Developer Program** membership — US$99/year: https://developer.apple.com/programs/ (required for any App Store app).
- A free **Codemagic** account: https://codemagic.io (sign in with GitHub).
- The project in a **GitHub** repository (upload this folder, *including* `codemagic.yaml`).

## One-time setup
1. **App Store Connect → Apps → +** → create two apps: “Drone Tilt” (bundle ID `com.paulmcevoyguitars.dronetilt`) and “Drone Tilt Lite” (`com.paulmcevoyguitars.dronetilt.lite`). Register both bundle IDs first under *Certificates, IDs & Profiles → Identifiers* if asked.
2. **App Store Connect → Users and Access → Integrations → App Store Connect API → +** — create a key with *App Manager* access. Download the `.p8` file; note the Issuer ID and Key ID.
3. **Codemagic → Team settings → Integrations → Developer Portal** → add the key. Name it exactly `DroneTilt ASC key`.
4. **Codemagic → Add application** → pick your GitHub repo → choose “codemagic.yaml”.
5. Codemagic → **Code signing identities → iOS certificates → Generate certificate** (Codemagic can create and store it for you), then **iOS provisioning profiles → Fetch profiles** for both bundle IDs.

## Each release
- In Codemagic, start the **ios-full** (or **ios-lite**) workflow.
- When it finishes, the build appears in **TestFlight** in App Store Connect. Install the TestFlight app on any iPhone to try it.
- When happy, submit it for review from App Store Connect (screenshots, description and privacy answers as in STORE.md).

## Notes
- Releasing on both stores the same day: submit both on the same day; Apple review usually takes 1–3 days, Google 1–7 days for new apps. Use “manual release” on both stores, then press release on both together.
- iPhone sound plays even with the silent switch on (iOS 17+).
- Alternatives to Codemagic: renting a cloud Mac by the hour (e.g. MacinCloud) and using Xcode directly, or Ionic Appflow (paid).
