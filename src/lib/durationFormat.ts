/** 时长展示：分钟取 floor，与原始秒数一致；占比保留 1 位小数 */

export function floorMinutes(sec: number) {
  return Math.floor(Math.max(0, sec) / 60)
}

export function formatKpiDuration(sec: number) {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  const min = floorMinutes(s)
  return {
    minutes: min,
    minutesLabel: `${min} 分`,
    subLabel: `${s}s`,
  }
}

export function formatKpiPercent(part: number, whole: number) {
  if (whole <= 0) return '—'
  const pct = (part / whole) * 100
  return `${pct.toFixed(1)}%`
}

export function formatSeriesMinutes(sec: number) {
  const s = Math.max(0, Math.floor(Number(sec) || 0))
  const m = Math.round(s / 60)
  return m
}

export function formatSeriesPercent(watched: number, total: number) {
  if (total <= 0) return 0
  return Math.min(100, Math.round((watched / total) * 1000) / 10)
}
