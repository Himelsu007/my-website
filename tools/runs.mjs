#!/usr/bin/env node
// The runs listed in javascript/events.js, read and written for Matrix.
//
//   node tools/runs.mjs list         → the listed runs as JSON, newest first
//   node tools/runs.mjs add '<json>' → puts a run on the list and prints the
//                                      commit subject ("Runs: add …, drop …")
//
// Adding keeps the list at its length (three runs): the new run takes its
// place by date and the oldest one drops off. A run on a date already listed
// is replaced in place instead, so pushing the same run twice is harmless.
// Only the `events` array is rewritten; the rest of the file is left as is.
// tools/publish-run.sh does the git side.
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'javascript', 'events.js')
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const ORDER = ['type', 'title', 'date', 'time', 'location', 'map', 'spotsTaken', 'spotsTotal', 'price', 'priceLabel', 'waitlist']
const ARRAY = /const events\s*=\s*(\[[\s\S]*?\n\]);/

const fail = (msg) => { console.log(`error: ${msg}`); process.exit(1) }
const pad = (n) => String(n).padStart(2, '0')
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// "December 19th" has no year: it's the nearest such day to today, as the site reads it.
function isoFromLabel(label, now = new Date()) {
  const m = String(label || '').toLowerCase().match(/([a-z]+)\s*\.?\s*(\d{1,2})/)
  if (!m) return ''
  const mi = MONTHS.findIndex((x) => x.toLowerCase().startsWith(m[1].slice(0, 3)))
  if (mi < 0) return ''
  let d = new Date(now.getFullYear(), mi, +m[2], 12)
  const months = (d - now) / (30.4 * 864e5)
  if (months > 6) d = new Date(now.getFullYear() - 1, mi, +m[2], 12)
  else if (months < -6) d = new Date(now.getFullYear() + 1, mi, +m[2], 12)
  return isoOf(d)
}
const short = (iso) => {
  const d = new Date(`${iso}T12:00:00`)
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`
}

function read() {
  const src = fs.readFileSync(FILE, 'utf8')
  const m = src.match(ARRAY)
  if (!m) fail('events.js has no `const events = [ … ];`')
  let list
  try { list = vm.runInNewContext(`(${m[1]})`, Object.create(null), { timeout: 500 }) } catch (e) { fail(`events.js didn't read: ${e.message}`) }
  if (!Array.isArray(list)) fail('events is not a list')
  return { src, m, list: list.filter(Boolean) }
}

// Written the way the file has always been written: four-space objects,
// a blank line between runs, the date padded like the rest.
const write = ({ src, m }, list) => {
  const val = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v))
  const obj = (e) => {
    const keys = [...ORDER.filter((k) => k in e), ...Object.keys(e).filter((k) => !ORDER.includes(k))]
    return `    {\n${keys.map((k) => `        ${k}:${k === 'date' ? '  ' : ' '}${val(e[k])}`).join(',\n')}\n    }`
  }
  const body = `[\n\n${list.map(obj).join(',\n\n')}\n]`
  fs.writeFileSync(FILE, src.replace(m[0], `const events = ${body};`))
}

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'list') {
  const { list } = read()
  console.log(JSON.stringify(list.map((e) => ({ ...e, iso: isoFromLabel(e.date) }))))
} else if (cmd === 'add') {
  let run
  try { run = JSON.parse(arg || '') } catch { fail('the run is not JSON') }
  const iso = String(run.iso || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) fail('the run has no date')
  for (const k of ['date', 'time', 'title', 'location']) if (!String(run[k] || '').trim()) fail(`the run has no ${k}`)
  if (!(+run.spotsTotal > 0)) fail('the run has no spots')
  const entry = {
    type: String(run.type || 'PICKUP GAME'), title: String(run.title).trim(), date: String(run.date).trim(),
    time: String(run.time).trim(), location: String(run.location).trim(), map: String(run.map || '#').trim() || '#',
    spotsTaken: 0, spotsTotal: Math.round(+run.spotsTotal), price: String(run.price || '€5'),
    priceLabel: String(run.priceLabel || 'Entry Fee'), waitlist: false,
  }
  const file = read()
  const rows = file.list.map((e) => ({ e, iso: isoFromLabel(e.date) }))
  const same = rows.find((r) => r.iso === iso)
  let subject
  if (same) {
    // Keep what the site has counted for it (spots handed out by hand).
    Object.assign(same.e, { ...entry, spotsTaken: same.e.spotsTaken || 0 })
    subject = `Runs: update ${short(iso)}`
  } else {
    const keep = Math.max(3, rows.length)
    const all = [...rows, { e: entry, iso }].sort((a, b) => b.iso.localeCompare(a.iso))
    const dropped = all.slice(keep)
    if (dropped.some((r) => r.e === entry)) fail(`${short(iso)} is older than every run on the site`)
    rows.length = 0
    rows.push(...all.slice(0, keep))
    subject = `Runs: add ${short(iso)}${dropped.length ? `, drop ${dropped.map((r) => short(r.iso)).join(', ')}` : ''}`
  }
  write(file, rows.map((r) => r.e))
  console.log(subject)
} else {
  fail('use: runs.mjs list | add <json>')
}
