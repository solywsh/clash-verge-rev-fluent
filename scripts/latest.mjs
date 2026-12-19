import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'

import { resolveUpdateLog, resolveUpdateLogDefault } from './updatelog.mjs'

// Keep the legacy Tauri keys as well as the installer-specific ones.
function packages(version) {
  return [
    [
      `Clash.Verge_${version}_x64-setup.exe`,
      'windows-x86_64',
      'windows-x86_64-nsis',
    ],
    [
      `Clash.Verge_${version}_arm64-setup.exe`,
      'windows-aarch64',
      'windows-aarch64-nsis',
    ],
    ['Clash.Verge_x64.app.tar.gz', 'darwin-x86_64', 'darwin-x86_64-app'],
    ['Clash.Verge_aarch64.app.tar.gz', 'darwin-aarch64', 'darwin-aarch64-app'],
    [`Clash.Verge_${version}_amd64.deb`, 'linux-x86_64', 'linux-x86_64-deb'],
    [`Clash.Verge_${version}_arm64.deb`, 'linux-aarch64-deb'],
    [`Clash.Verge_${version}_armhf.deb`, 'linux-armv7-deb'],
    [`Clash.Verge-${version}-1.x86_64.rpm`, 'linux-x86_64-rpm'],
    [`Clash.Verge-${version}-1.aarch64.rpm`, 'linux-aarch64-rpm'],
    [`Clash.Verge-${version}-1.armhfp.rpm`, 'linux-armv7-rpm'],
  ]
}

function requireAsset(assets, name) {
  const matches = assets.filter((asset) => asset.name === name)
  if (
    matches.length !== 1 ||
    matches[0].state !== 'uploaded' ||
    !matches[0].size
  ) {
    throw new Error(`Expected one complete release asset: ${name}`)
  }
  return matches[0]
}

export function buildLatest({
  version,
  notes,
  assets,
  download,
  repo = process.env.GITHUB_REPOSITORY,
  tag = `v${version}`,
}) {
  if (!notes.trim() || /Draft release, will be updated later/i.test(notes)) {
    throw new Error('Missing release notes or draft placeholder')
  }

  // Draft browser_download_url values contain a temporary untagged-* path.
  const base = `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}`
  const platforms = {}
  for (const [name, ...keys] of packages(version)) {
    const asset = requireAsset(assets, name)
    const sig = requireAsset(assets, name + '.sig')
    const bytes = download(sig)
    const signature = bytes.toString('utf8').trim()
    if (
      !signature ||
      bytes.length !== sig.size ||
      (sig.digest &&
        sig.digest !==
          'sha256:' + createHash('sha256').update(bytes).digest('hex'))
    ) {
      throw new Error(`Invalid signature file: ${sig.name}`)
    }
    for (const key of keys) {
      platforms[key] = {
        signature,
        url: `${base}/${encodeURIComponent(asset.name)}`,
      }
    }
  }
  return {
    version,
    notes: notes.trim().replaceAll('\r\n', '\n'),
    pub_date: new Date().toISOString(),
    platforms,
  }
}

// Draft signatures are not publicly accessible. Read them through the authenticated asset API.
function api(path, ...args) {
  const endpoint = `repos/${process.env.GITHUB_REPOSITORY}/releases/${path}`
  for (let attempt = 1; ; attempt++) {
    try {
      return execFileSync('gh', ['api', endpoint, ...args])
    } catch (error) {
      if (attempt >= 3) throw error
      console.warn(`Retrying read of ${endpoint}`)
    }
  }
}

export function downloadAsset(asset) {
  return api(`assets/${asset.id}`, '-H', 'Accept: application/octet-stream')
}

async function publishLatest() {
  const {
    TAG_NAME: tag,
    VERSION: version,
    GITHUB_REPOSITORY: repo,
  } = process.env
  const rolling = tag === 'autobuild'
  const id = process.argv[2]
  if (
    !repo ||
    !version ||
    (!rolling && (tag !== `v${version}` || !/^\d+$/.test(id)))
  ) {
    throw new Error(
      'Expected repository, version, matching tag and draft release ID',
    )
  }
  const release = JSON.parse(api(rolling ? 'tags/autobuild' : id))
  if (
    release.tag_name !== tag ||
    (rolling ? !release.prerelease : !release.draft)
  ) {
    throw new Error(
      `Refusing to overwrite latest.json on release ${release.id}`,
    )
  }

  const notes = rolling
    ? await resolveUpdateLogDefault()
    : await resolveUpdateLog(tag)
  const latest = buildLatest({
    repo,
    tag,
    version,
    notes,
    assets: release.assets,
    download: downloadAsset,
  })
  const data = Buffer.from(JSON.stringify(latest, null, 2))
  writeFileSync('latest.json', data)
  execFileSync(
    'gh',
    ['release', 'upload', tag, 'latest.json', '--repo', repo, '--clobber'],
    { stdio: 'inherit' },
  )

  const updated = JSON.parse(api(release.id))
  const uploaded = requireAsset(updated.assets, 'latest.json')
  if (!downloadAsset(uploaded).equals(data)) {
    throw new Error('Uploaded latest.json differs from the generated manifest')
  }
  console.log(
    `Verified latest.json for ${tag} (${Object.keys(latest.platforms).length} platform keys)`,
  )
}

if (import.meta.main) await publishLatest()
