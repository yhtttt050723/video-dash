import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  inferSeriesDisplayLabel,
  metaFromMd,
  patchMarkdownSeriesTitle,
} from './seriesLabel.mjs'
import {
  CONTENT_TYPE_LABELS,
  resolveSeriesTaxonomy,
} from './seriesTaxonomy.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const dir = path.join(root, '学习资料', '学习视频进度')
const boardPath = path.join(dir, '视频进度看板数据.md')
const skip = new Set(['总览.md', '视频进度看板数据.md'])
const lineRe =
  /^-\s*\[([^\]]*)\]\s+\*\*P(\d+)\*\*\s*[（(](\d+)s[）)]/

function parseChecklist(md) {
  let totalSeconds = 0
  let doneSeconds = 0
  let totalParts = 0
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(lineRe)
    if (!m) continue
    const sec = Math.max(0, Number(m[3]) || 0)
    totalParts += 1
    totalSeconds += sec
    if (/x/i.test(m[1])) doneSeconds += sec
  }
  return totalParts ? { totalSeconds, doneSeconds } : null
}

function upsertYamlLine(md, key, value) {
  const re = new RegExp(`^${key}:\\s*.+$`, 'im')
  const line = `${key}: ${value}`
  if (re.test(md)) return md.replace(re, line)
  if (/^---\s*$/m.test(md)) return md.replace(/^(---\s*\r?\n)/, `$1${line}\n`)
  return `---\n${line}\n---\n\n${md}`
}

function patchMarkdownTaxonomy(md, taxonomy) {
  let out = md
  out = upsertYamlLine(out, 'subject', taxonomy.subject)
  out = upsertYamlLine(out, 'content_type', taxonomy.contentType)
  out = upsertYamlLine(
    out,
    'content_type_label',
    CONTENT_TYPE_LABELS[taxonomy.contentType],
  )
  return out
}

let dailyLog = {}
let series = []
const raw = fs.readFileSync(boardPath, 'utf8')
const jm = raw.match(/```smr-video-progress\s*\r?\n([\s\S]*?)```/)
if (jm) {
  try {
    const p = JSON.parse(jm[1])
    dailyLog = p.dailyLog || {}
    series = p.series || []
  } catch {
    /* ignore */
  }
}

const byBvid = new Map(series.map((s) => [s.bvid, { ...s }]))

for (const name of fs.readdirSync(dir)) {
  if (!name.endsWith('.md') || skip.has(name)) continue
  const filePath = path.join(dir, name)
  let md = fs.readFileSync(filePath, 'utf8')
  const meta = metaFromMd(md, name)
  if (!meta) continue

  const taxonomy = resolveSeriesTaxonomy(md, {
    rawTitle: meta.raw,
    label: meta.label,
    partNames: meta.partNames,
    filename: name,
  })

  let patched = patchMarkdownSeriesTitle(md, meta.label)
  patched = patchMarkdownTaxonomy(patched, taxonomy)
  if (patched !== md) {
    fs.writeFileSync(filePath, patched, 'utf8')
    md = patched
    console.log(`  updated: ${name} → ${taxonomy.subject} · ${taxonomy.contentType}`)
  }

  const stats = parseChecklist(md)
  const prev = byBvid.get(meta.bvid) || {}
  byBvid.set(meta.bvid, {
    bvid: meta.bvid,
    label: meta.label,
    subject: taxonomy.subject,
    contentType: taxonomy.contentType,
    detailRelPath: `学习资料\\学习视频进度\\${name}`,
    totalSeconds: stats?.totalSeconds ?? prev.totalSeconds,
    creditedWatchedSeconds: prev.creditedWatchedSeconds,
  })
}

series = Array.from(byBvid.values()).sort((a, b) => {
  const sub = (a.subject || '').localeCompare(b.subject || '', 'zh-CN')
  if (sub !== 0) return sub
  const ct = (a.contentType || '').localeCompare(b.contentType || '')
  if (ct !== 0) return ct
  return a.label.localeCompare(b.label, 'zh-CN')
})

const body = `# 视频进度看板数据

本文件由 Study Markdown Reader **视频进度看板** 与 **video-dash** 同步读写。下方 \`smr-video-progress\` 代码块中：

- **dailyLog**：自然日 **YYYY-MM-DD → 当日看视频学习分钟数**（手改、看板内改，或 **video-dash 勾选新分 P 时自动累加**）。
- **series**：每个 B 站稿件一条；**creditedWatchedSeconds** 为已计入 dailyLog 的勾选秒数（避免重复累计）。
- **subject**：科目（高数 / 线代 / 概率论 / 408 四门 / 英语 / 其他）。
- **contentType**：\`teaching\` 教学 · \`question_explanation\` 题目讲解 · \`other\` 其他。

\`\`\`smr-video-progress
${JSON.stringify({ dailyLog, series }, null, 2)}
\`\`\`
`

fs.writeFileSync(boardPath, body, 'utf8')
console.log(`Wrote ${series.length} series to ${boardPath}`)

const byGroup = new Map()
for (const s of series) {
  const key = `${s.subject || '其他'} · ${CONTENT_TYPE_LABELS[s.contentType] || s.contentType || '其他'}`
  byGroup.set(key, (byGroup.get(key) || 0) + 1)
}
for (const [k, n] of [...byGroup.entries()].sort()) {
  console.log(`  ${k}: ${n}`)
}
