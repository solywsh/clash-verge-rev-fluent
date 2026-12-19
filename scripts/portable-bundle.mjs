import fs from 'node:fs'
import path from 'node:path'

import AdmZip from 'adm-zip'

const targets = {
  'x86_64-pc-windows-msvc': 'x64',
  'i686-pc-windows-msvc': 'x86',
  'aarch64-pc-windows-msvc': 'arm64',
}
const machine = { x64: 0x8664, x86: 0x14c, arm64: 0xaa64 }

function checkExecutable(zip, name, arch) {
  const data = zip.getEntry(name)?.getData()
  if (!data || data.length < 64 || data.readUInt16LE(0) !== 0x5a4d) {
    throw new Error(`Missing or invalid executable: ${name}`)
  }
  const offset = data.readUInt32LE(0x3c)
  if (
    offset + 6 > data.length ||
    data.readUInt32LE(offset) !== 0x4550 ||
    data.readUInt16LE(offset + 4) !== machine[arch]
  ) {
    throw new Error(`Expected a ${arch} executable: ${name}`)
  }
}

export function bundlePortable(target, fixedWebView2 = false) {
  const arch = target
    ? targets[target]
    : process.arch === 'ia32'
      ? 'x86'
      : process.arch
  if (!Object.hasOwn(machine, arch)) {
    throw new Error(`Unsupported Windows target: ${target || process.arch}`)
  }
  const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  const release = path.join(
    process.env.CARGO_TARGET_DIR || 'target',
    target || '',
    'release',
  )
  const zip = new AdmZip()
  const binaries = [
    'clash-verge.exe',
    'verge-mihomo.exe',
    'verge-mihomo-alpha.exe',
  ]
  for (const file of binaries) zip.addLocalFile(path.join(release, file))
  zip.addLocalFolder(path.join(release, 'resources'), 'resources')
  // Never copy an existing profile or change the build directory's portable mode.
  zip.addFile('.config/PORTABLE', Buffer.alloc(0))

  const required = [...binaries, 'resources/clash-verge-service.exe']
  if (fixedWebView2) {
    // CI installs the architecture-specific config before running the Tauri build.
    const config = JSON.parse(
      fs.readFileSync('src-tauri/tauri.windows.conf.json', 'utf8'),
    )
    const mode = config.bundle.windows.webviewInstallMode
    if (mode.type !== 'fixedRuntime' || !mode.path) {
      throw new Error(
        'Expected a fixed WebView2 runtime in tauri.windows.conf.json',
      )
    }
    const runtime = path.resolve('src-tauri', mode.path)
    const folder = path.basename(runtime)
    zip.addLocalFolder(runtime, folder)
    required.push(`${folder}/msedgewebview2.exe`)
  }

  for (const name of required) checkExecutable(zip, name, arch)

  const suffix = fixedWebView2 ? '_fixed_webview2' : ''
  const file = `Clash.Verge_${version}_${arch}${suffix}_portable.zip`
  fs.writeFileSync(file, zip.toBuffer())
  const archive = new AdmZip(file)
  if (!archive.getEntry('.config/PORTABLE') || !archive.test()) {
    throw new Error(`Invalid portable archive: ${file}`)
  }
  console.log(`Verified portable archive: ${file}`)
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `file=${file}\n`)
  }
}
