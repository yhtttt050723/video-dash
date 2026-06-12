import type { SeriesRecord } from '../types'
import { sumSeconds } from '../stores/seriesStore'
import type { ContentType, Subject } from './seriesTaxonomy'
import {
  parseSeriesMetaFromMarkdown,
  parseVideoDetailChecklist,
} from './videoDetailParse'

const FENCE = 'smr-video-progress'
const BOARD_NAME = '视频进度看板数据.md'
const SKIP_BOARD = new Set(['总览.md', '视频进度看板数据.md'])

export type VideoProgressSeriesEntry = {
  bvid: string
  label: string
  detailRelPath: string
  subject?: Subject
  contentType?: ContentType
  totalSeconds?: number
  creditedWatchedSeconds?: number
}

export type VideoProgressData = {
  dailyLog: Record<string, number>
  series: VideoProgressSeriesEntry[]
}

const DEFAULT_DATA: VideoProgressData = { dailyLog: {}, series: [] }

function todayYmd() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseVideoProgressMarkdown(md: string): VideoProgressData {
  const re = new RegExp('```' + FENCE + '\\s*\\r?\\n([\\s\\S]*?)```', 'm')
  const m = md.match(re)
  if (!m) return structuredClone(DEFAULT_DATA)
  try {
    const parsed = JSON.parse(m[1].trim()) as VideoProgressData
    return {
      dailyLog:
        parsed.dailyLog && typeof parsed.dailyLog === 'object'
          ? { ...parsed.dailyLog }
          : {},
      series: Array.isArray(parsed.series) ? parsed.series : [],
    }
  } catch {
    return structuredClone(DEFAULT_DATA)
  }
}

export function buildVideoProgressMarkdown(data: VideoProgressData): string {
  const json = JSON.stringify(data, null, 2)
  return `# 视频进度看板数据

本文件由 Study Markdown Reader **视频进度看板** 与 **video-dash** 同步读写。下方 \`${FENCE}\` 代码块中：

- **dailyLog**：自然日 **YYYY-MM-DD → 当日看视频学习分钟数**（手改、看板内改，或 **video-dash 勾选新分 P 时自动累加**）。
- **series**：每个 B 站稿件一条；**creditedWatchedSeconds** 为已计入 dailyLog 的勾选秒数（避免重复累计）。
- **subject**：科目（高数 / 线代 / 概率论 / 408 四门 / 英语 / 其他）。
- **contentType**：\`teaching\` 教学 · \`question_explanation\` 题目讲解 · \`other\` 其他。

\`\`\`${FENCE}
${json}
\`\`\`
`
}

/**
 * 将新勾选时长计入 dailyLog；首次见到某 BV 时仅建立 baseline，不灌入历史勾选。
 */
export function creditWatchedDelta(
  data: VideoProgressData,
  updates: Array<{
    bvid: string
    label: string
    detailRelPath: string
    subject: Subject
    contentType: ContentType
    watchedSeconds: number
    totalSeconds: number
  }>,
  dateStr = todayYmd(),
): VideoProgressData {
  const dailyLog = { ...data.dailyLog }
  const byBvid = new Map(data.series.map((s) => [s.bvid, { ...s }]))
  let addedMinutes = 0

  for (const u of updates) {
    const prev = byBvid.get(u.bvid) ?? {
      bvid: u.bvid,
      label: u.label,
      detailRelPath: u.detailRelPath,
    }
    const credited = Math.max(
      0,
      Math.floor(Number(prev.creditedWatchedSeconds) || 0),
    )
    const watched = Math.max(0, Math.floor(u.watchedSeconds))

    if (prev.creditedWatchedSeconds == null) {
      prev.creditedWatchedSeconds = watched
    } else {
      const delta = Math.max(0, watched - credited)
      if (delta > 0) {
        addedMinutes += Math.round(delta / 60)
        prev.creditedWatchedSeconds = watched
      }
    }

    prev.label = u.label || prev.label || u.bvid
    prev.detailRelPath = u.detailRelPath || prev.detailRelPath
    prev.subject = u.subject || prev.subject
    prev.contentType = u.contentType || prev.contentType
    prev.totalSeconds = u.totalSeconds > 0 ? u.totalSeconds : prev.totalSeconds
    byBvid.set(u.bvid, prev)
  }

  if (addedMinutes > 0) {
    dailyLog[dateStr] = Math.min(
      24 * 60,
      (dailyLog[dateStr] || 0) + addedMinutes,
    )
  }

  return { dailyLog, series: Array.from(byBvid.values()) }
}

async function findBoardFile(
  dir: FileSystemDirectoryHandle,
): Promise<FileSystemFileHandle | null> {
  try {
    return await dir.getFileHandle(BOARD_NAME)
  } catch {
    return null
  }
}

/** 根据 BV 详情文件名推断 detailRelPath（与 Reader 一致） */
export async function resolveDetailRelPath(
  dir: FileSystemDirectoryHandle,
  bvid: string,
): Promise<string> {
  const esc = bvid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const reDash = new RegExp(`^${esc}-.+\\.md$`, 'i')
  for await (const ent of dir.values()) {
    if (ent.kind !== 'file') continue
    if (reDash.test(ent.name)) {
      return `学习资料\\学习视频进度\\${ent.name}`
    }
  }
  return `学习资料\\学习视频进度\\${bvid}-video-dash.md`
}

function labelFromFilename(name: string, bvid: string) {
  const rest = name.replace(/^BV[\w]+-?/i, '').replace(/\.md$/i, '').trim()
  if (rest && rest.toLowerCase() !== 'video-dash') return rest
  return bvid
}

/** 扫描文件夹内全部 BV*.md，补全 series 列表 */
export async function discoverSeriesInDirectory(
  dir: FileSystemDirectoryHandle,
): Promise<
  Array<{
    bvid: string
    label: string
    detailRelPath: string
    subject: Subject
    contentType: ContentType
    totalSeconds: number
    watchedSeconds: number
  }>
> {
  const out: Array<{
    bvid: string
    label: string
    detailRelPath: string
    subject: Subject
    contentType: ContentType
    totalSeconds: number
    watchedSeconds: number
  }> = []

  for await (const ent of dir.values()) {
    if (ent.kind !== 'file') continue
    const name = ent.name
    if (!name.toLowerCase().endsWith('.md')) continue
    if (SKIP_BOARD.has(name)) continue
    const bvidM = name.match(/^(BV[\w]+)/i)
    if (!bvidM) continue
    const bvid = bvidM[1]
    const fh = ent as FileSystemFileHandle
    const md = await (await fh.getFile()).text()
    const meta = parseSeriesMetaFromMarkdown(
      md,
      labelFromFilename(name, bvid),
      undefined,
      name,
    )
    const stats = parseVideoDetailChecklist(md)
    out.push({
      bvid: meta.bvid || bvid,
      label: meta.label,
      detailRelPath: `学习资料\\学习视频进度\\${name}`,
      subject: meta.subject,
      contentType: meta.contentType,
      totalSeconds: stats?.totalSeconds ?? 0,
      watchedSeconds: stats?.doneSeconds ?? 0,
    })
  }

  out.sort((a, b) => {
    const sub = a.subject.localeCompare(b.subject, 'zh-CN')
    if (sub !== 0) return sub
    const ct = a.contentType.localeCompare(b.contentType)
    if (ct !== 0) return ct
    return a.label.localeCompare(b.label, 'zh-CN')
  })
  return out
}

export async function syncVideoProgressBoard(
  dir: FileSystemDirectoryHandle,
  list: SeriesRecord[],
): Promise<void> {
  const discovered = await discoverSeriesInDirectory(dir)

  const storeByBvid = new Map(
    (
      await Promise.all(
        list.map(async (ser) => {
          const { total, watched } = sumSeconds(ser.parts)
          const detailRelPath = await resolveDetailRelPath(dir, ser.bvid)
          return {
            bvid: ser.bvid,
            label: ser.title,
            detailRelPath,
            subject: ser.subject,
            contentType: ser.contentType,
            watchedSeconds: watched,
            totalSeconds: total,
          }
        }),
      )
    ).map((u) => [u.bvid, u] as const),
  )

  const updates = discovered.map((d) => {
    const fromStore = storeByBvid.get(d.bvid)
    if (!fromStore) return d
    return {
      ...d,
      label: fromStore.label || d.label,
      detailRelPath: fromStore.detailRelPath || d.detailRelPath,
      subject: fromStore.subject || d.subject,
      contentType: fromStore.contentType || d.contentType,
      watchedSeconds: fromStore.watchedSeconds,
      totalSeconds:
        fromStore.totalSeconds > 0 ? fromStore.totalSeconds : d.totalSeconds,
    }
  })

  for (const [bvid, u] of storeByBvid) {
    if (!updates.some((x) => x.bvid === bvid)) updates.push(u)
  }

  if (updates.length === 0) return

  let raw = ''
  const fh = await findBoardFile(dir)
  if (fh) {
    raw = await (await fh.getFile()).text()
  }

  let data = parseVideoProgressMarkdown(raw)
  data = creditWatchedDelta(data, updates)

  const out = buildVideoProgressMarkdown(data)
  const target = fh ?? (await dir.getFileHandle(BOARD_NAME, { create: true }))
  const w = await target.createWritable()
  await w.write(out)
  await w.close()
}
