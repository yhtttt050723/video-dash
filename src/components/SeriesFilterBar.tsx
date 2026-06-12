import { type ReactNode } from 'react'
import {
  CONTENT_TYPE_LABELS,
  CONTENT_TYPES,
  SUBJECTS,
  type ContentType,
  type Subject,
} from '../lib/seriesTaxonomy'

export type SeriesFilters = {
  subject: Subject | 'all'
  contentType: ContentType | 'all'
}

type Props = {
  filters: SeriesFilters
  onChange: (next: SeriesFilters) => void
  counts: {
    total: number
    bySubject: Partial<Record<Subject, number>>
    byContentType: Partial<Record<ContentType, number>>
  }
}

export function SeriesFilterBar({ filters, onChange, counts }: Props) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          课程列表
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          显示 {counts.total} / 全部系列
        </span>
      </div>

      <div className="flex flex-col gap-3">
        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
            内容类型
          </p>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              active={filters.contentType === 'all'}
              onClick={() => onChange({ ...filters, contentType: 'all' })}
            >
              全部
            </FilterChip>
            {CONTENT_TYPES.map((t) => (
              <FilterChip
                key={t}
                active={filters.contentType === t}
                onClick={() => onChange({ ...filters, contentType: t })}
              >
                {CONTENT_TYPE_LABELS[t]}
                {counts.byContentType[t] != null ? (
                  <span className="ml-1 opacity-70">({counts.byContentType[t]})</span>
                ) : null}
              </FilterChip>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
            科目
          </p>
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              active={filters.subject === 'all'}
              onClick={() => onChange({ ...filters, subject: 'all' })}
            >
              全部科目
            </FilterChip>
            {SUBJECTS.map((s) => (
              <FilterChip
                key={s}
                active={filters.subject === s}
                onClick={() => onChange({ ...filters, subject: s })}
              >
                {s}
                {counts.bySubject[s] != null ? (
                  <span className="ml-1 opacity-70">({counts.bySubject[s]})</span>
                ) : null}
              </FilterChip>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        active
          ? 'rounded-full bg-sky-600 px-3 py-1 text-xs font-medium text-white shadow-sm'
          : 'rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 hover:border-sky-300 hover:bg-sky-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-sky-700'
      }
    >
      {children}
    </button>
  )
}
