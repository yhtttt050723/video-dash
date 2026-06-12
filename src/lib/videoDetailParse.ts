/** 解析 BV 详情 .md 分 P 勾选行（与 md-reader videoDetailParse.js 一致） */

import {
  extractPartNamesFromMarkdown,
  inferSeriesDisplayLabel,
} from './seriesLabel'
import {
  resolveSeriesTaxonomy,
  type ContentType,
  type Subject,
} from './seriesTaxonomy'

export type ChecklistStats = {
  totalParts: number
  doneParts: number
  totalSeconds: number
  doneSeconds: number
}

export function parseVideoDetailChecklist(md: string): ChecklistStats | null {
  if (!md.trim()) return null
  const lines = md.split(/\r?\n/)
  let totalSeconds = 0
  let doneSeconds = 0
  let totalParts = 0
  let doneParts = 0
  const re = /^-\s*\[([^\]]*)\]\s+\*\*P(\d+)\*\*\s*[（(](\d+)s[）)]/
  for (const line of lines) {
    const m = line.match(re)
    if (!m) continue
    const checked = /x/i.test((m[1] || '').trim())
    const sec = Math.max(0, Math.floor(Number(m[3]) || 0))
    totalParts += 1
    totalSeconds += sec
    if (checked) {
      doneParts += 1
      doneSeconds += sec
    }
  }
  if (totalParts === 0) return null
  return { totalParts, doneParts, totalSeconds, doneSeconds }
}

export function parseSeriesMetaFromMarkdown(
  md: string,
  fallbackLabel: string,
  viewTitle?: string,
  filename = '',
) {
  const bvidM = md.match(/^bvid:\s*(BV\w+)/im)
  const titleM = md.match(/^series_title:\s*["']?(.+?)["']?\s*$/im)
  const bvid = bvidM?.[1]?.trim() || ''
  const raw = titleM?.[1]?.trim() || fallbackLabel
  const partNames = extractPartNamesFromMarkdown(md)
  const label = inferSeriesDisplayLabel(bvid, raw, partNames, viewTitle)
  const taxonomy = resolveSeriesTaxonomy(md, {
    rawTitle: raw,
    label,
    partNames,
    filename,
  })
  return {
    bvid,
    label,
    contentType: taxonomy.contentType as ContentType,
    subject: taxonomy.subject as Subject,
  }
}
