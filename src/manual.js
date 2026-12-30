// In-app help text. Gesture names are filled in from the current settings.

export function quickGuide(g, lite) {
  return `
  <ol class="guide">
    <li><b>Enter chords</b> in <b>Songs</b>: tap a step to edit it, or type a progression. Save it to your Songs.</li>
    <li><b>Pick a sound</b> with the <b>Sound</b> tile at the bottom of this screen (on a computer the sounds are listed on the right).</li>
    <li><b>Start the drone</b> with the <b>Play</b> pad, then tap the camera button (top right) so the app can watch your head.
      Hold still for a moment while it learns your level position.</li>
    <li><b>Play with your head:</b>
      <ul>
        <li>${g.next} — next chord</li>
        <li>${g.prev} — previous chord</li>
        <li>${g.pause} — fade out and pause; again to proceed to the next chord</li>
        <li>${g.fadeout} — slow fade-out to end; do it again (or tilt right) to start again from chord 1</li>
        <li>Turn your head right to raise the volume, left to lower it. Facing the front again keeps the new level.</li>
      </ul></li>
    <li>The labels around the level dial do what each head movement does — tap them any time. The round × next to nod back and each tilt switches that head movement off (it then shows + — tap it to turn it back on; the label still works by touch). Nod forward is always on; nod back starts switched off.</li>
  </ol>
  <p class="hint">Everything can be changed in <b>Settings</b>, which also has the full manual.</p>`;
}

export const MANUAL = `
<h4>Overview</h4>
<p>Drone Tilt plays sustained, voice-led chords so you can practise or perform over them, and lets you move through the progression with your head while your hands stay on your instrument.</p>

<h4>Play screen</h4>
<ul>
  <li><b>Camera button</b> (top right): tap to turn head tracking on or off. The little picture shows what the camera sees, with a green triangle joining your eyes and nose — that’s what the app follows. <b>?</b> opens the quick guide; the two corner-arrow buttons open full-screen visuals and the full-screen chord view.</li>
  <li><b>The display</b> (the black panel): the chord now sounding, large; the <b>next chord</b> in orange above it (turn it off in Settings → <b>Show the next chord</b>); the song’s name and where you are (3 / 12); a bar for each chord — the orange one is playing, tap any to jump there; and the sound and volume along the bottom. Tap the display to move on. In random chords the bar is replaced by the last chords played.</li>
  <li><b>Song › / Random ›</b> (top left of the display) opens <b>Chords</b>: switch between your song and random chords; for random chords, the last chords, <b>Harmonic relationship</b> (close ⟷ far), the chord colours and <b>Keep as song</b>; for songs, the <b>Key</b> −1 / +1; and <b>Save PDF</b>.</li>
  <li><b>The level dial</b> shows your head: the line tilts as you tilt, the ball moves as you nod and turn (the short dashed lines are the nod needed), and the orange ring is the volume. Around it are the head moves, labelled with what each one does — tap a label to do that move by hand. A label lights green when your head makes that move; a green bar fills while a long tilt is held.</li>
  <li><b>× / +</b> next to nod back and each tilt switches that head movement off (×), so it can’t be triggered by accident — the label still works by touch — and back on (+).</li>
  <li><b>Volume</b>: drag up or down on the dial, like a knob (or use the arrow keys on a computer). <b>Turn vol ×</b> switches head-turn volume off (+ turns it back on). With it on: turn right to raise the volume, left to lower it; facing the front holds it. A small turn does nothing. While you clearly turn to change the volume, chord changes wait until you face the front again; a slight turn while tilting or nodding never blocks the tilt or nod.</li>
  <li><b>Pads</b>: <b>Prev</b>, <b>Play / Stop</b> (lit orange while the drone plays), <b>Next</b> and <b>Level</b>.</li>
  <li><b>Level</b>: press it, and you have <b>4 seconds</b> to get your head into your playing position — you don’t need to be looking at the phone (the countdown shows on the pad). Press again to cancel. Head moves don’t count during the countdown.</li>
  <li><b>Level lock</b> (the small padlock on the Level pad): the same 4-second countdown, then that level is <b>locked</b> — it no longer follows slow changes of posture, and it’s kept even when you close the app. The padlock turns green while locked; tap it again to unlock.</li>
  <li><b>Sound</b>: opens the list of sounds — tap one to hear it; the one playing is marked ▶ NOW. On a computer the list is always showing on the right.</li>
  <li><b>Tone</b>: slide left for warmer, fuller lows; right for brighter highs; the middle is the sound as designed.</li>
  <li><b>Ambience</b>: always starts off when you open the app — tap it to open the list and choose one. Tap any ambience to hear it (even with the drone stopped) and ☆ to make it a favourite. Campfire, stream, rain, storm, ocean, wind, crickets, vinyl, a numbers station, French poetry, Russian poetry (Pushkin, read slowly), noise — or <b>Rotating fade</b> through your favourites, or a <b>Drifting Journey</b> through all of them. The slider under it is the ambience volume (it starts at a quarter, under the drone) — all the way down turns it off.</li>
  <li><b>Moving the phone</b> — turning it between upright and sideways, picking it up or bumping it: the phone’s motion sensor notices straight away, the sound holds exactly as it is (same chord, same volume), and head moves are ignored. Once the phone is still, the app finds your level again and head moves come back (“Level found”). Switch this off in Settings if you play holding the phone.</li>
</ul>

<h4>Head gestures</h4>
<p>Each action can be set to any gesture in <b>Settings → Head gestures</b>:</p>
<ul>
  <li><b>Nod forward / Nod back</b> — dip your chin, or lift it, then come back part of the way. When the ball reaches the dashed line, the nod counts and its label lights green — every time, even several quick nods in a row. A nod needs about 18° by default (Settings → Nod needed), so small movements do nothing. The one thing ignored is the bounce: swinging back up just after a nod forward doesn’t count as nod back. Nod back (previous chord) starts switched off; tap the + next to it to turn it on.</li>
  <li><b>Tilt</b> — tilt your head toward a shoulder; it counts as soon as you pass the line.</li>
  <li><b>Quick tilt</b> — tilt toward a shoulder and straight back.</li>
  <li><b>Long tilt</b> — tilt and hold (set how long under <b>Long tilt takes</b>).</li>
  <li><b>Triple blink</b> — three deliberate blinks.</li>
  <li><b>Open mouth</b> — open your mouth wide for a moment.</li>
</ul>
<p>After every change there is a short pause so one movement can’t change two chords. Set it under <b>Pause after each change</b>.</p>
<p><b>Playing with the phone off to the side:</b> you don’t have to face the phone. Tracking measures your head in 3D from your level position, so nods, tilts and turns work the same whether the camera sees you from the front or from the side (up to about 70°). Press the level button (or the padlock), turn to your playing position within 4 seconds, and play. If you move to the side without pressing it, hold still for 3 seconds and the app takes that as your new position (unless the level is locked).</p>
<p><b>Level position:</b> the app learns your level when the camera starts (hold still for a second), then keeps adjusting as you play: small changes of posture are followed gradually, and if you settle into a new position for a few seconds it becomes the new level. You can still set it yourself with the <b>level button</b>. Holding a tilt (for example the long tilt that ends a piece) is never mistaken for a new posture.</p>
<p><b>If the face is out of view</b>, everything holds as it is — chord, volume and sound — until you’re back. If tracking can’t start, the app says why and keeps trying.</p>
<p><b>Random chords on the Play screen:</b> tap <b>Song ›</b> on the display and choose <b>Random</b>; the same sheet has the last chords, the close ⟷ far slider, the chord colours and <b>Keep as song</b>.</p>
<p><b>Save PDF</b> (in the Chords sheet): makes a black-and-white PDF of up to the last 20 chords you played — songs, random chords, anything — written out as voicings on grand staves (bass and treble), spelled the way they read in each chord (the 7th of C7 is B♭). On the phone it’s saved in Downloads › Drone Tilt and opens in your PDF viewer. In the web version, <b>Show chords on a staff</b> also shows the latest chords on a staff as you play.</p>
<p><b>Chord colours</b> for random chords: <b>Triads</b> — three-note chords only, major, minor, sus2, sus4, diminished and augmented, sometimes inverted; <b>Triads over bass notes</b> — a triad over a bass note outside it, the classic slash-chord sounds (D/C, B♭/C, Em/C, Bm/C, D♭/C…); <b>Simple</b> and <b>Jazz</b> — sometimes inverted too, with the 3rd, 5th or 7th in the bass where that makes sense; <b>Everything</b> — all chord types. Slash chords are spelled the way a musician writes them (G♯m/B, not A♭m/C♭). The row of last chords ends with the one playing now. Going back (nod back, ←) and then forward again replays the same chords until you reach the newest one; only then are new ones picked.</p>
<p><b>Web version:</b> type chords straight into the box under the pads and press <b>Play these</b> (or Enter). If the window is too small for everything, the page scrolls.</p>
<p><b>On a computer:</b> Space or → goes to the next chord, ← to the previous one. The visualizer opens full screen; Esc goes back to the main page.</p>
<p><b>Full-screen visuals</b> (the corner-arrows button, top right): no text, just the level in the middle over streams of light drifting on slowly changing currents — different every time — coloured by the sound. The orange arc around the level ring shows the volume. <b>Full-screen chord view</b> (corner arrows with an <i>i</i>): the chord now and the next chord, with the notes of the chord glowing on a circle of the twelve notes (arranged in fifths) and the next chord’s notes as faint rings; the level sits small at the bottom. Tap anywhere to leave either. The <b>?</b> button opens the quick guide.</p>

<h4>Songs</h4>
<ul>
  <li>A progression has 2 or more steps. Each step can be a <b>Chord</b>, <b>My notes</b> (any notes you choose) or a <b>Scale</b>.</li>
  <li><b>Chord:</b> pick a root and a type. Turn on <b>Advanced chords</b> for every extension and alteration (all iReal Pro chord types), grouped by family. Choose a bass note for slash chords.</li>
  <li><b>My notes:</b> tap notes on the keyboard to build any chord. More than four notes and the voices drift between them.</li>
  <li><b>Scale:</b> pick a root and a scale (modes of major, melodic minor, harmonic minor and harmonic major; symmetric scales; many pentatonics; blues and bebop; world scales), or <b>Make a scale</b> from any notes. The upper voices slowly wander through the scale.</li>
  <li><b>Voice leading:</b> the app works out smooth voicings for the whole progression, including the loop back to the start.</li>
  <li><b>Type chords</b> to enter a progression quickly. Standard and iReal Pro symbols both work.</li>
  <li><b>Songs</b>: save progressions, search them, and open them later. Tap a song’s title to play it straight away; tap the pencil ✎ to change its chords — <b>Save</b> then takes you to Play with it ready. <b>My songs</b> shows your own; <b>iReal Pro</b> shows imported ones.</li>
</ul>

<h4>Songs that come with the app</h4>
<p>Seven songs are in your library to start: <b>Still Water</b>, <b>Lantern</b>, <b>Low Cloud</b>, <b>Night Ferry</b> and <b>Ash and Ember</b> (meditative, from gentle to dissonant), <b>Mystic Chord</b> (Scriabin’s “mystic chord” — C F♯ B♭ E A D — moving by minor thirds and tritones), and <b>Tone Row</b> (Alban Berg’s twelve-tone row from his Violin Concerto, as ten overlapping four-note chords that use all twelve notes).</p>

<h4>Random chords</h4>
<p>In <b>Songs</b> choose <b>Random chords</b> (or tap <b>Song ›</b> on the Play screen and choose <b>Random</b>). Each “next” picks a new chord and voice-leads into it. The <b>near ⟷ far</b> slider (also on the Play screen) sets how related each new chord is: near stays close to the last chord, far jumps to distant keys. The next chord shows in orange above the chord, and the last chords show in the display. “Previous” steps back through them. <b>Turn the last chords into a song</b> saves a progression you liked.</p>

<h4>Importing from iReal Pro</h4>
<p>The easiest way: in iReal Pro, share a song, a playlist or your <b>Backup</b> file and choose <b>Drone Tilt</b> in the share menu — it imports straight away. Or tap the <b>iReal Pro</b> button in Songs to see your iReal songs and import by pasting a link or choosing a file. Each song is imported once, with its playlists; importing the same backup again won’t make copies. The chords are read in order (repeats aren’t expanded). Your library is organised like iReal Pro: <b>All songs</b> or one of your playlists, sorted by <b>Title</b>, <b>Composer</b>, <b>Style</b> or <b>Key</b> with headings, and a playlist opens in its own running order (numbered). A backup’s big “BACKUP” list is simply all songs. Search finds titles, composers, styles and keys.</p>
<p><b>Favourites and playlists:</b> tap ☆ next to any song to add it to <b>★ Favourites</b>, and ＋ to put it in one of your own playlists (or make a new one). The list menu also has <b>Recently viewed</b> — the songs you opened last, newest first. In one of your playlists, − takes a song out of it (the song stays in your library); <b>Delete this playlist</b> removes the playlist only. Swipe down from the top of the Songs list or the Songs screen to go back to Play.</p>
<p><b>Muting chords:</b> when you open an iReal Pro chart, tapping a chord mutes it — it stays in the chart, crossed out, but is skipped when playing and isn’t shown as Next. Tap it again to bring it back. Switch <b>Tap a chord to</b> between <b>Mute it</b> and <b>Edit it</b> for any song. Save to keep your mutes.</p>

<h4>Sounds</h4>
<p>Choose <b>Rotating fade</b> to move through the ambiences you’ve starred (★) in <b>Settings → Ambience</b>, each melting slowly into the next; the menu shows which one is playing.</p>
<p>Sounds are grouped into Synths, Keys &amp; organs, Strings &amp; winds, Voices, Organic, Bass and Crazy. The <b>Bass</b> sounds (bowed upright, didgeridoo, analog, acid and sub-octave) play only the bass note of each chord, so you can play the harmony yourself over them. Sub Octave Bass is made for a PA or a good speaker — a phone speaker can’t play that low. Switching sounds blends smoothly (set the time in <b>Blend between sounds</b>). </p>

<h4>Ambiences</h4>
<p>Choose one ambience, or <b>Drifting Journey</b>: it starts with wind and slowly moves between the others — sea, numbers station, stream, crickets, rain and more — each one melting into the next. All ambiences swell gently in and out. The numbers station reads the opening of Moby-Dick as number code in five voices made from one recording, with the call sign “Mike Delta 1851”. <b>Poésie</b> is a synthesized French woman’s voice reading Verlaine (<i>Chanson d’automne</i> and <i>Il pleure dans mon cœur</i>, public domain), dreamy with chorus and a long reverb while they play. Add your own recordings under <b>Settings → Ambience → Your own sounds</b>; they also join the journey.</p>

<h4>miditilt (MIDI)</h4>
<p>The <b>miditilt</b> tab turns your head and hands into a MIDI controller. Choose an <b>Output</b>, switch on <b>Send MIDI</b>, and pick <b>Head</b>, <b>Hands</b> or <b>Both</b>. The preview shows what the camera sees: your hands (right in green, left in orange) and your head.</p>
<p><b>Chord notes:</b> while the drone plays, its chords go out as notes on the channel you choose — only the notes that change move, so a synth glides along with the voice leading. Turn off <b>Hear the Drone Tilt sound too</b> to hear only your synth.</p>
<p><b>Mappings:</b> a <i>movement</i> (head tilt, nod or turn; each hand’s height, side to side, pinch, fist-to-open, twist or distance) sends a CC, pitch bend or pressure that follows it. A <i>gesture</i> (any head gesture, or a pinch, fist or open palm held by either hand) sends a switch: a CC or note while held, a toggle, a program change, transport start/stop — or moves Drone Tilt to the next chord. Presets get you started: Synth chords, Looper, Effects pedals, Music software, and Hands as a controller.</p>
<p><b>Linking:</b> put the control in your software or pedal into MIDI learn and tap <b>Send</b> on the row — everything else stays quiet for a moment. <b>All notes off</b> stops anything left sounding. How to connect USB, a computer or Bluetooth is under <b>Connecting</b> on that screen.</p>

<h4>If the sound crackles</h4>
<p>Turn on <b>Light sound engine</b>, close other apps, turn off Battery Saver and keep the phone cool and out of the sun.</p>
`;
