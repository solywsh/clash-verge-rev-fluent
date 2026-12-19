import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import AdmZip from 'adm-zip'

function executable(machine) {
  const data = Buffer.alloc(128)
  data.write('MZ')
  data.writeUInt32LE(64, 0x3c)
  data.write('PE', 64)
  data.writeUInt16LE(machine, 68)
  return data
}

function fixture(t, target, machine, version = '2.5.9') {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'verge-portable-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  function write(name, data) {
    const file = path.join(cwd, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, data)
  }
  const root = `target/${target}/release`
  const runtime = 'Microsoft.WebView2.FixedVersionRuntime.test'
  write('package.json', JSON.stringify({ version }))
  write(
    'src-tauri/tauri.windows.conf.json',
    JSON.stringify({
      bundle: {
        windows: {
          webviewInstallMode: { type: 'fixedRuntime', path: `./${runtime}/` },
        },
      },
    }),
  )
  for (const file of [
    'clash-verge.exe',
    'verge-mihomo.exe',
    'verge-mihomo-alpha.exe',
    'resources/clash-verge-service.exe',
  ]) {
    write(`${root}/${file}`, executable(machine))
  }
  write(`${root}/.config/profile.yaml`, 'private')
  write(`${root}/resources/locales/test.json`, '{}')
  const webview = `src-tauri/${runtime}/msedgewebview2.exe`
  write(webview, executable(machine))
  const output = path.join(cwd, 'output.txt')
  function run(script = 'portable-fixed-webview2') {
    return spawnSync(
      process.execPath,
      [path.join(import.meta.dirname, script + '.mjs'), target],
      {
        cwd,
        encoding: 'utf8',
        env: { GITHUB_OUTPUT: output, SystemRoot: process.env.SystemRoot },
      },
    )
  }
  return { cwd, root, runtime, webview, write, run, output }
}

for (const [target, arch, machine, version] of [
  ['x86_64-pc-windows-msvc', 'x64', 0x8664, '2.5.9'],
  ['aarch64-pc-windows-msvc', 'arm64', 0xaa64, '2.5.9+autobuild.1219.abc123'],
]) {
  test(`packages ${arch} from the workspace without user profiles`, (t) => {
    const { cwd, root, runtime, run, output } = fixture(
      t,
      target,
      machine,
      version,
    )
    const result = run()
    assert.equal(result.status, 0, result.stderr)
    const file = `Clash.Verge_${version}_${arch}_fixed_webview2_portable.zip`
    assert.equal(fs.readFileSync(output, 'utf8').trim(), `file=${file}`)
    const archive = new AdmZip(path.join(cwd, file))
    for (const name of [
      '.config/PORTABLE',
      'resources/locales/test.json',
      'clash-verge.exe',
      'verge-mihomo.exe',
      'verge-mihomo-alpha.exe',
      `${runtime}/msedgewebview2.exe`,
    ]) {
      assert.ok(archive.getEntry(name), name)
    }
    assert.ok(!archive.getEntry('.config/profile.yaml'))
    assert.ok(!fs.existsSync(path.join(cwd, root, '.config/PORTABLE')))
  })
}

test('rejects mismatched WebView2 and missing binaries before emitting a file', (t) => {
  const { root, run, write, webview, output } = fixture(
    t,
    'x86_64-pc-windows-msvc',
    0x8664,
  )
  write(webview, executable(0xaa64))
  const wrong = run()
  assert.equal(wrong.status, 1)
  assert.match(wrong.stderr, /Expected a x64 executable.*msedgewebview2/)
  write(webview, executable(0x8664))
  write(`${root}/verge-mihomo.exe`, '')
  const invalid = run()
  assert.equal(invalid.status, 1)
  assert.match(invalid.stderr, /invalid executable.*verge-mihomo/)
  assert.ok(!fs.existsSync(output))
})

test('standard portable build omits WebView2', (t) => {
  const { cwd, run, runtime } = fixture(t, 'x86_64-pc-windows-msvc', 0x8664)
  const result = run('portable')
  assert.equal(result.status, 0, result.stderr)
  const archive = new AdmZip(
    path.join(cwd, 'Clash.Verge_2.5.9_x64_portable.zip'),
  )
  assert.ok(archive.getEntry('.config/PORTABLE'))
  assert.ok(!archive.getEntry(`${runtime}/msedgewebview2.exe`))
})
