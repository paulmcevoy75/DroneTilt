# Banked improvements

Nothing banked right now.

## Done in 3.15 (27 Dec 2026) — tip card (web edition only)
- Small tip card in the corner of the free web edition (src/tip.js), never a pop-up. Shows after 5 different
  days of playing, about 1.5 s after a stop / fade-out end / saved PDF, never at startup or while playing.
  Buttons: Leave a tip, $5 / $10 / $20 (paypal.me/paulmcevoyguitars), Maybe later (61 days), Don't ask again.
  A tip or Don't ask again stops it for good. Quiet "Support Drone Tilt Web" line in Settings › About.
- Not in the phone app: Google Play doesn't allow outside payment links, and that app is sold (Paul, 27 Dec).
- Tested with Playwright (24 checks: timing, all three buttons, links, Support line, no page errors).

## Done in 3.14 (24 Nov 2026) — bug-fix pass
Tested: every button at phone / sideways / computer sizes (no errors), thousands of random songs,
chords, scales and random-chord runs through the harmony code (no problems), odd iReal Pro links.
Fixed four timing bugs (each shown failing before the fix and passing after):
- **Camera stayed on** after turning it off, if the camera was being restarted at that moment
  (it restarts itself when the picture freezes).
- **Two cameras at once**: turning the camera off and quickly on again while it was still starting
  opened it twice.
- **Play then stop quickly** (before the sound had started) left it playing, and the next press
  stopped it instead of starting it.
- **Chord jumped back to 1**: after "fade out & end", starting again and stopping within the fade
  time sent the song back to the first chord.
Still to check on a real phone: the 3.13 "no clicks when turning the phone" change.

## Done in 3.13 (3 Nov 2026)
- **New look** ("modern music tech", Akai / iPod feel), built from the approved proposal in
  `docs/design-proposal/`, keeping the + / × on-off buttons for each head move.
- **Clicks when turning the phone**: the sound now dips smoothly for about a second while the
  screen rearranges, head-turn volume and gestures are ignored through the turn, and the level is
  found again afterwards. Needs checking on a real phone.
