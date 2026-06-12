/** 视频系列分类：科目 + 内容类型（教学 / 题目讲解） */

export const CONTENT_TYPES = ['teaching', 'question_explanation', 'other'] as const
export type ContentType = (typeof CONTENT_TYPES)[number]

export const SUBJECTS = [
  '高数',
  '线代',
  '概率论',
  '计算机网络',
  '数据结构',
  '操作系统',
  '计算机组成原理',
  '英语',
  '其他',
] as const
export type Subject = (typeof SUBJECTS)[number]

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  teaching: '教学',
  question_explanation: '题目讲解',
  other: '其他',
}

export const SUBJECT_ORDER: Subject[] = [...SUBJECTS]

function isSubject(v: string): v is Subject {
  return (SUBJECTS as readonly string[]).includes(v)
}

function isContentType(v: string): v is ContentType {
  return (CONTENT_TYPES as readonly string[]).includes(v)
}

export function parseYamlField(md: string, key: string): string | undefined {
  const re = new RegExp(`^${key}:\\s*["']?(.+?)["']?\\s*$`, 'im')
  const m = md.match(re)
  return m?.[1]?.trim() || undefined
}

export function inferSubject(
  blob: string,
  rawTitle = '',
  filename = '',
): Subject {
  const text = `${blob}\n${rawTitle}\n${filename}`

  if (/Kira|线代|线性代数|行列式|矩阵|向量/i.test(text)) return '线代'
  if (/概率论|概率|随机事件|随机变量/i.test(text)) return '概率论'
  if (/田静|英语|单词|语法/i.test(text)) return '英语'

  if (/计网|计算机网络|物理层|数据链路|TCP|UDP|咸鱼/i.test(text))
    return '计算机网络'
  if (/数据结构|线性表|树与二叉|图论|排序|查找/i.test(text)) return '数据结构'
  if (/操作系统|进程|内存管理|文件管理|I\/O/i.test(text)) return '操作系统'
  if (/组成原理|计组|计算机组成|CPU|指令系统|总线/i.test(text))
    return '计算机组成原理'

  if (/高等数学|高数|函数极限|微积分|定积分|张宇|660|880|1000题|汤家凤|30讲/i.test(text))
    return '高数'

  return '其他'
}

export function inferContentType(blob: string, rawTitle = '', label = ''): ContentType {
  const text = `${blob}\n${rawTitle}\n${label}`

  if (
    /题目讲解|选择题精讲|逐题|660|880|1000题|1000 题|精讲|错题讲解|选择\d|选择\s*\d|^计网\d|^数据结构\d|^操作系统\d|^组成原理\d/i.test(
      text,
    )
  ) {
    return 'question_explanation'
  }

  if (
    /完整课程|零基础|Kira|开篇|第\d+章|1\.\d+_|\bP\d+[-—]\d|王道 ·|30讲|学习册|正课/i.test(
      text,
    ) &&
    !/选择\d|选择\s*\d|逐题精讲/i.test(text)
  ) {
    return 'teaching'
  }

  if (/课程白嫖|白嫖指南|讲解说明|学习指南|说明/i.test(text)) return 'other'

  if (/选择\d|选择\s*\d/.test(rawTitle)) return 'question_explanation'

  return 'teaching'
}

export type SeriesTaxonomy = {
  contentType: ContentType
  subject: Subject
}

/** 从 markdown / 标题推断；YAML 字段优先 */
export function resolveSeriesTaxonomy(
  md: string,
  opts: {
    rawTitle?: string
    label?: string
    partNames?: string[]
    filename?: string
  } = {},
): SeriesTaxonomy {
  const yamlType = parseYamlField(md, 'content_type')
  const yamlSubject = parseYamlField(md, 'subject')

  const partSample = (opts.partNames || []).slice(0, 20).join('\n')
  const blob = `${opts.rawTitle || ''}\n${partSample}\n${opts.label || ''}`

  const subject =
    yamlSubject && isSubject(yamlSubject)
      ? yamlSubject
      : inferSubject(blob, opts.rawTitle || '', opts.filename || '')

  const contentType =
    yamlType && isContentType(yamlType)
      ? yamlType
      : inferContentType(blob, opts.rawTitle || '', opts.label || '')

  return { contentType, subject }
}

export function groupKey(subject: Subject, contentType: ContentType): string {
  return `${subject} · ${CONTENT_TYPE_LABELS[contentType]}`
}

export function compareGroupKeys(a: string, b: string): number {
  const [subA, typeA] = a.split(' · ')
  const [subB, typeB] = b.split(' · ')
  const siA = SUBJECT_ORDER.indexOf(subA as Subject)
  const siB = SUBJECT_ORDER.indexOf(subB as Subject)
  if (siA !== siB) return (siA < 0 ? 99 : siA) - (siB < 0 ? 99 : siB)
  const typeOrder: ContentType[] = ['teaching', 'question_explanation', 'other']
  const tiA = typeOrder.indexOf(
    (Object.entries(CONTENT_TYPE_LABELS).find(([, v]) => v === typeA)?.[0] ||
      'other') as ContentType,
  )
  const tiB = typeOrder.indexOf(
    (Object.entries(CONTENT_TYPE_LABELS).find(([, v]) => v === typeB)?.[0] ||
      'other') as ContentType,
  )
  return tiA - tiB
}
