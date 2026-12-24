import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (name) => fs.readFile(path.join(root, name), 'utf8')

function fail(message) {
  console.error(`check failed: ${message}`)
  process.exitCode = 1
}

const pkg = JSON.parse(await read('package.json'))
if (!pkg.name || !pkg.version) fail('package.json 缺少 name 或 version')
if (!/^\d+\.\d+\.\d+/.test(pkg.version)) fail('version 不是 SemVer')
if (pkg.dsh?.bundle?.patch !== './cordis.patch.yml') fail('dsh.bundle.patch 未指向 ./cordis.patch.yml')
if (pkg.dsh?.client?.platform !== 'web') fail('dsh.client.platform 必须为 web')
if (!Array.isArray(pkg.dsh?.client?.inject) || !pkg.dsh.client.inject.includes('dsh-desktop-workbenches')) {
  fail('dsh.client.inject 必须包含 dsh-desktop-workbenches')
}
if (pkg.exports?.['.'] !== './dsh/index.js') fail('exports["."] 必须指向服务端入口')
if (pkg.exports?.['./client'] !== './lib/client.js') fail('exports["./client"] 必须指向客户端入口')

const filesToCheck = ['cordis.patch.yml', pkg.exports['.'], pkg.exports['./client']]
for (const file of filesToCheck) {
  try {
    const stat = await fs.stat(path.join(root, file))
    if (!stat.isFile()) fail(`${file} 不是文件`)
    if (stat.size === 0) fail(`${file} 为空`)
  } catch {
    fail(`缺少文件 ${file}`)
  }
}

const patch = await read('cordis.patch.yml')
if (!patch.includes(`name: ${pkg.name}`)) fail('cordis.patch.yml 的 name 必须等于包名')
if (patch.includes('repository:')) fail('本地工作台不需要 repository')

const client = await read(pkg.exports['./client'])
if (!client.includes('window.__ModuleLoader__.load(')) fail('客户端入口未通过 __ModuleLoader__ 注册')
if (!client.includes(`id: '${pkg.name}'`)) fail('客户端模块 id 必须等于包名')
if (!client.includes('desktopWorkbenches')) fail('客户端未注册工作台')
if (!client.includes('customFrame: true')) fail('未声明整页布局')

const sensitive = ['.env', 'settings.json', 'data.json']
for (const name of sensitive) {
  try {
    await fs.stat(path.join(root, name))
    fail(`包根目录不应包含 ${name}`)
  } catch {}
}
if (JSON.stringify(pkg).includes('102.76.167.59')) fail('包清单不得包含语音识别地址')
if (client.includes('102.76.167.59')) fail('客户端不得硬编码语音识别地址')

if (!process.exitCode) console.log(`package ${pkg.name}@${pkg.version} check passed`)
