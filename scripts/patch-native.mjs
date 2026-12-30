// Adds camera permissions to the generated native projects.
// Run automatically by `npm run setup:android` / `npm run setup:ios`.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const platform = process.argv[2];

async function patchAndroid() {
  const file = 'android/app/src/main/AndroidManifest.xml';
  if (!existsSync(file)) return console.warn('! ' + file + ' not found');
  let xml = await readFile(file, 'utf8');
  const additions = [
    '<uses-permission android:name="android.permission.CAMERA" />',
    '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
    '<uses-permission android:name="android.permission.WAKE_LOCK" />',
    '<uses-feature android:name="android.hardware.camera.front" android:required="false" />',
    '<uses-feature android:name="android.software.midi" android:required="false" />'
  ].filter((line) => !xml.includes(line.split('"')[1]));
  if (additions.length) {
    xml = xml.replace('</manifest>', '    ' + additions.join('\n    ') + '\n</manifest>');
    await writeFile(file, xml);
  }
  // Rotate with the phone (even if auto-rotate is off), so it works upright or sideways on a stand.
  if (!xml.includes('android:screenOrientation')) {
    xml = xml.replace(/<activity\b/, '<activity android:screenOrientation="fullSensor"');
    await writeFile(file, xml);
  }
  // Share iReal Pro songs, playlists or backups straight into Drone Tilt, and open irealb:// links.
  if (!xml.includes('android:scheme="irealb"')) {
    const filters = `
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="text/plain" />
                <data android:mimeType="text/html" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="irealb" />
                <data android:scheme="irealbook" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:scheme="content" android:mimeType="text/html" />
            </intent-filter>
`;
    xml = xml.replace(/(<activity[\s\S]*?)(\n\s*<\/activity>)/, `$1${filters}$2`);
    await writeFile(file, xml);
  }
  console.log('✓ Android manifest patched (camera, audio, rotation, iReal Pro sharing)');

  // Performance tweaks in the main activity (screen on, steady CPU, high-priority web engine).
  const { readdir } = await import('node:fs/promises');
  const { join } = await import('node:path');
  async function findMain(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { const r = await findMain(p); if (r) return r; }
      else if (e.name === 'MainActivity.java') return p;
    }
  }
  const main = await findMain('android/app/src/main/java');
  if (main) {
    const src = await readFile(main, 'utf8');
    if (!src.includes('ImportBridge')) {
      const pkg = /package\s+([\w.]+);/.exec(src)[1];
      const tpl = await readFile('scripts/MainActivity.java.txt', 'utf8');
      await writeFile(main, tpl.replace('__PACKAGE__', pkg));
      console.log('✓ MainActivity performance settings added');
    }
  }
}

async function patchIOS() {
  const file = 'ios/App/App/Info.plist';
  if (!existsSync(file)) return console.warn('! ' + file + ' not found');
  let plist = await readFile(file, 'utf8');
  if (!plist.includes('NSCameraUsageDescription')) {
    const entry =
      '\t<key>NSCameraUsageDescription</key>\n' +
      '\t<string>The camera watches your head tilt so you can change chords hands-free. Video never leaves your phone.</string>\n';
    plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, entry + '</dict>\n</plist>\n');
    await writeFile(file, plist);
  }
  console.log('✓ iOS Info.plist patched (camera usage description)');
}

if (platform === 'android') await patchAndroid();
else if (platform === 'ios') await patchIOS();
else console.log('Usage: node scripts/patch-native.mjs android|ios');
