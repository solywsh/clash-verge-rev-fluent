import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'

import { buildLatest } from './latest.mjs'

function fixture(version = '2.5.9') {
  const files = [
    `Clash.Verge_${version}_x64-setup.exe`,
    `Clash.Verge_${version}_arm64-setup.exe`,
    'Clash.Verge_x64.app.tar.gz',
    'Clash.Verge_aarch64.app.tar.gz',
    `Clash.Verge_${version}_amd64.deb`,
    `Clash.Verge_${version}_arm64.deb`,
    `Clash.Verge_${version}_armhf.deb`,
    `Clash.Verge-${version}-1.x86_64.rpm`,
    `Clash.Verge-${version}-1.aarch64.rpm`,
    `Clash.Verge-${version}-1.armhfp.rpm`,
    `Clash.Verge_${version}_x64_fixed_webview2-setup.exe`,
  ]
  const download = ({ name }) => Buffer.from(name + '\n')
  const assets = files
    .flatMap((file) => [file, file + '.sig'])
    .map((name) => ({
      name,
      state: 'uploaded',
      size: download({ name }).length,
      browser_download_url:
        'https://github.com/test/repo/releases/download/untagged-123/' + name,
      digest:
        'sha256:' +
        createHash('sha256').update(download({ name })).digest('hex'),
    }))
  return {
    repo: 'test/repo',
    version,
    notes: '### 更新\r\n\r\n本次更新',
    assets,
    download,
  }
}

test('replaces temporary draft links with the final release tag for every platform', () => {
  const { platforms } = buildLatest(fixture())
  for (const { url } of Object.values(platforms)) {
    assert.ok(
      url.startsWith('https://github.com/test/repo/releases/download/v2.5.9/'),
    )
  }
})

test('keeps Tauri aliases and matches both ARM installers to their own signatures', () => {
  const result = buildLatest(fixture())
  assert.equal(result.version, '2.5.9')
  assert.equal(result.notes, '### 更新\n\n本次更新')
  const p = result.platforms
  assert.equal(Object.keys(p).length, 15)
  for (const [key, suffix] of [
    ['linux-aarch64-deb', '_arm64.deb'],
    ['linux-aarch64-rpm', '.aarch64.rpm'],
    ['linux-armv7-deb', '_armhf.deb'],
    ['linux-armv7-rpm', '.armhfp.rpm'],
    ['linux-x86_64-rpm', '.x86_64.rpm'],
    ['windows-x86_64', '_x64-setup.exe'],
    ['windows-aarch64', '_arm64-setup.exe'],
    ['darwin-x86_64', '_x64.app.tar.gz'],
    ['darwin-aarch64', '_aarch64.app.tar.gz'],
  ]) {
    assert.ok(p[key].url.endsWith(suffix), key)
    assert.equal(p[key].signature, p[key].url.split('/').pop() + '.sig')
  }
  for (const arch of ['x86_64', 'aarch64']) {
    assert.deepEqual(p['windows-' + arch], p['windows-' + arch + '-nsis'])
    assert.deepEqual(p['darwin-' + arch], p['darwin-' + arch + '-app'])
  }
  assert.deepEqual(p['linux-x86_64'], p['linux-x86_64-deb'])
})

test('uses only the selected AutoBuild version even with old assets', () => {
  const data = fixture('2.5.9+autobuild.1219.abc123')
  data.assets.unshift(
    ...fixture('2.5.8').assets.filter((a) => a.name.includes('2.5.8')),
  )
  const result = buildLatest({ ...data, tag: 'autobuild' })
  assert.equal(
    decodeURIComponent(result.platforms['linux-armv7-rpm'].url),
    `https://github.com/test/repo/releases/download/autobuild/Clash.Verge-${data.version}-1.armhfp.rpm`,
  )
  assert.equal(result.version, data.version)
})

test('refuses incomplete or ambiguous uploads', () => {
  for (const suffix of [
    '_armhf.deb',
    '.aarch64.rpm.sig',
    '_x64.app.tar.gz.sig',
  ]) {
    const data = fixture()
    const asset = data.assets.find((a) => a.name.endsWith(suffix))
    asset.state = 'starter'
    assert.throws(() => buildLatest(data), /complete release asset/)
    asset.state = 'uploaded'
    data.assets.push(asset)
    assert.throws(() => buildLatest(data), /complete release asset/)
    data.assets = data.assets.filter((a) => a !== asset)
    assert.throws(() => buildLatest(data), /complete release asset/)
  }
})

test('rejects draft text and invalid signature downloads', () => {
  for (const notes of ['  ', 'Draft release, will be updated later.']) {
    assert.throws(() => buildLatest({ ...fixture(), notes }), /release notes/)
  }
  for (const fill of [0x20, 0x41]) {
    assert.throws(
      () =>
        buildLatest({
          ...fixture(),
          download: (a) => Buffer.alloc(a.size, fill),
        }),
      /Invalid signature/,
    )
  }
})
