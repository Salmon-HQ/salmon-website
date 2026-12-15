// The wallet reads public/app/mobile-release.json at launch and shows a blocking "update" screen to every install
// older than `minimumVersion`. A wrong value locks every user out of the wallet, so the file is checked here:
// its shape, and a ceiling. Raising a minimum past the ceiling takes a second edit, in this file, in the same
// review. Set a ceiling only to a version that is already live in that platform's store: the App Store answers
// https://itunes.apple.com/lookup?bundleId=io.salmonwallet.app, and Google Play shows it on the app's page.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const CEILING = { ios: '1.4.0', android: '1.4.0' };

const release = JSON.parse(readFileSync(new URL('../public/app/mobile-release.json', import.meta.url), 'utf8'));
const parts = (version) => version.split('.').map(Number);
const isAbove = (a, b) => {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};

test('the mobile update file names exactly the two platforms', () => {
  assert.deepEqual(Object.keys(release).sort(), ['android', 'ios']);
});

for (const platform of Object.keys(CEILING)) {
  test(`the ${platform} minimum version is well formed and not above its ceiling`, () => {
    const { minimumVersion } = release[platform];
    assert.match(minimumVersion, /^\d+\.\d+\.\d+$/);
    assert.equal(
      isAbove(minimumVersion, CEILING[platform]),
      false,
      `${platform} minimum ${minimumVersion} is above ${CEILING[platform]}: every older install would be locked out`
    );
  });
}
