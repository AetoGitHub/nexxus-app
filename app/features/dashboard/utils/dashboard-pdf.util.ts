import type {
  ApiKpi,
  ApiKpisResponse,
  ApiLoadDistributionResponse,
  ApiPeopleExportResponse,
  ApiPriorityDistribution,
  ApiProjectsResponse,
  ApiRange,
} from '~/features/dashboard/types/dashboard-api.types'
import type { DashboardTone } from '~/features/dashboard/types/dashboard.types'
import { NO_DATA, formatHours, formatPercent, formatSigned, rangeOf } from '~/features/dashboard/utils/dashboard.util'

/** `t` de vue-i18n: con parámetros nombrados o con un número (plural). */
export type DashboardPdfTranslate = (key: string, arg?: Record<string, unknown> | number) => string

/** Todo lo que lleva el reporte: lo que está en pantalla, pero con las tablas completas (sin paginar). */
export interface DashboardPdfInput {
  t: DashboardPdfTranslate
  locale: string
  company: string
  organization: string
  /** «Dashboard del equipo» / «Mi dashboard». */
  title: string
  /** Filtros activos en texto («Proyectos: Todos», «Usuario: Ana», «vs semana anterior»…). */
  filters: string[]
  kpis: ApiKpisResponse | undefined
  load: ApiLoadDistributionResponse | undefined
  attention: { urgent: number | null, lowLoad: number | null, approvals: number | null }
  people: ApiPeopleExportResponse | undefined
  projects: ApiProjectsResponse | undefined
}

type Rgb = [number, number, number]

// Paleta del Dashboard (mismos tonos que la pantalla).
const TEAL: Rgb = [40, 205, 168]
const TEAL_DARK: Rgb = [11, 122, 99]
const TEAL_SOFT: Rgb = [223, 247, 241]
const INK: Rgb = [21, 23, 28]
const MUTED: Rgb = [90, 96, 109]
const BORDER: Rgb = [224, 227, 235]
const PAGE_BG: Rgb = [243, 244, 248]
const WHITE: Rgb = [255, 255, 255]
const NIGHT: Rgb = [14, 14, 17]

const TONE_RGB: Record<DashboardTone, Rgb> = {
  neutral: INK,
  excellent: [22, 163, 74],
  good: TEAL_DARK,
  warning: [217, 119, 6],
  danger: [220, 38, 38],
}

/** Relleno de las barras de carga por rango (igual que la gráfica de la pantalla). */
const RANGE_FILL: Record<ApiRange, Rgb> = {
  excellent: [22, 163, 74],
  good: TEAL,
  regular: [245, 158, 11],
  critical: [220, 38, 38],
}

const LOGO_URL = '/logos/Nexxus_Logo_LightMode_WhiteBG.png'

/** Fecha `YYYY-MM-DD` como «1 de noviembre de 2026» (día, mes y año) en el idioma activo. */
function longDate(day: string | null | undefined, locale: string): string {
  if (!day) {
    return NO_DATA
  }
  const [year, month, date] = day.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year!, (month ?? 1) - 1, date ?? 1)))
}

/** Fecha corta para los ejes de las gráficas («3 nov»). */
function shortDate(day: string, locale: string): string {
  const [year, month, date] = day.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year!, (month ?? 1) - 1, date ?? 1)))
}

async function loadLogo(): Promise<{ data: string, width: number, height: number } | null> {
  try {
    const blob = await (await fetch(LOGO_URL)).blob()
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
    const size = await new Promise<{ width: number, height: number }>((resolve, reject) => {
      const image = new Image()
      image.onload = () => resolve({ width: image.naturalWidth, height: image.naturalHeight })
      image.onerror = reject
      image.src = data
    })
    return { data, ...size }
  }
  catch {
    return null
  }
}

function distributionText(distribution: ApiPriorityDistribution | undefined): string {
  if (!distribution) {
    return NO_DATA
  }
  return `R ${distribution.quick} · N ${distribution.normal} · A ${distribution.complex} · U ${distribution.urgent}`
}

function signed(value: number | null | undefined, unit: string): string {
  return value == null ? NO_DATA : formatSigned(value, unit)
}

/** Color de la variación: sube = bien, baja = mal (en TPR al revés: menos horas es mejor). */
function deltaColor(delta: number | null | undefined, lowerIsBetter = false): Rgb {
  if (delta == null || delta === 0) {
    return MUTED
  }
  const good = lowerIsBetter ? delta < 0 : delta > 0
  return good ? TONE_RGB.excellent : TONE_RGB.danger
}

/**
 * Reporte del Dashboard en PDF (horizontal, A4):
 * 1. Portada: logo, organización, compañía, periodo (día, mes y año), filtros y fecha de generación.
 * 2. Índice con la página de cada sección (con enlace).
 * 3. Secciones: indicadores (TCT con su tendencia y tarjetas con minigráfica), distribución de carga (barras por persona
 *    con la meta), requiere atención, rendimiento individual y por proyecto (tablas completas, sin paginación ni tooltips).
 * Las gráficas se dibujan con vectores (nítidas a cualquier zoom). Las librerías se cargan al exportar.
 */
export async function exportDashboardPdf(input: DashboardPdfInput): Promise<void> {
  const { t, locale } = input
  const [{ jsPDF }, autoTableModule] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  // Según el empaquetado (ESM / CJS) la función llega como `default` o como `autoTable`.
  const moduleExports = autoTableModule as unknown as { default?: unknown, autoTable?: unknown }
  const autoTable = (typeof moduleExports.default === 'function'
    ? moduleExports.default
    : moduleExports.autoTable ?? (moduleExports.default as { default?: unknown } | undefined)?.default) as typeof import('jspdf-autotable').default

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 14
  const contentWidth = pageWidth - margin * 2
  const contentBottom = pageHeight - 14

  const period = input.kpis ?? input.people ?? input.projects
  const rangeText = period ? `${longDate(period.start, locale)} – ${longDate(period.end, locale)}` : NO_DATA
  const compareText = period?.compare_start
    ? `${longDate(period.compare_start, locale)} – ${longDate(period.compare_end, locale)}`
    : ''
  const generatedAt = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(new Date())

  // ── Ayudas de dibujo ────────────────────────────────────────────────────────────────────────────────────────────
  function font(size: number, style: 'normal' | 'bold' = 'normal', color: Rgb = INK) {
    doc.setFont('helvetica', style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  function card(x: number, y: number, w: number, h: number, accent?: Rgb) {
    doc.setFillColor(...WHITE)
    doc.setDrawColor(...BORDER)
    doc.setLineWidth(0.3)
    doc.roundedRect(x, y, w, h, 2.5, 2.5, 'FD')
    if (accent) {
      doc.setFillColor(...accent)
      doc.roundedRect(x, y, w, 1.6, 0.8, 0.8, 'F')
    }
  }

  /**
   * Línea de tendencia dentro de la caja (x, y, w, h). Los tramos sin dato cortan la línea. Con `goal` dibuja la meta
   * punteada; con `axis` pone el valor máximo/mínimo y las fechas de los extremos.
   */
  function trendLine(
    points: { start: string, value: number | null }[],
    box: { x: number, y: number, w: number, h: number },
    options: { color: Rgb, goal?: number | null, axis?: boolean, fill?: boolean, unit?: string },
  ) {
    const values = points.map(point => point.value).filter((value): value is number => value != null)
    if (values.length === 0) {
      font(8, 'normal', MUTED)
      doc.text(t('dashboard.pdf.noTrend'), box.x + box.w / 2, box.y + box.h / 2, { align: 'center' })
      return
    }
    const withGoal = options.goal != null ? [...values, options.goal] : values
    let min = Math.min(...withGoal)
    let max = Math.max(...withGoal)
    if (max - min < 1) {
      max += 1
      min -= 1
    }
    const pad = (max - min) * 0.12
    min -= pad
    max += pad
    const step = points.length > 1 ? box.w / (points.length - 1) : 0
    const px = (index: number) => box.x + (points.length > 1 ? index * step : box.w / 2)
    const py = (value: number) => box.y + box.h - ((value - min) / (max - min)) * box.h

    if (options.axis) {
      doc.setDrawColor(...BORDER)
      doc.setLineWidth(0.2)
      for (let i = 0; i <= 3; i++) {
        const gy = box.y + (box.h / 3) * i
        doc.line(box.x, gy, box.x + box.w, gy)
      }
      font(6.5, 'normal', MUTED)
      const unit = options.unit ?? ''
      doc.text(`${Math.round(max)}${unit}`, box.x - 1.5, box.y + 1.5, { align: 'right' })
      doc.text(`${Math.round(min)}${unit}`, box.x - 1.5, box.y + box.h, { align: 'right' })
      doc.text(shortDate(points[0]!.start, locale), box.x, box.y + box.h + 4)
      doc.text(shortDate(points[points.length - 1]!.start, locale), box.x + box.w, box.y + box.h + 4, { align: 'right' })
    }

    if (options.goal != null) {
      doc.setDrawColor(...TONE_RGB.danger)
      doc.setLineWidth(0.3)
      doc.setLineDashPattern([1.2, 1], 0)
      doc.line(box.x, py(options.goal), box.x + box.w, py(options.goal))
      doc.setLineDashPattern([], 0)
      if (options.axis) {
        font(6.5, 'bold', TONE_RGB.danger)
        // A la izquierda, para no taparse con el último punto de la línea.
        doc.text(t('dashboard.load.goal', { goal: Math.round(options.goal) }), box.x + 1, py(options.goal) - 1.2)
      }
    }

    // Área suave debajo de la línea (tramo continuo más largo con datos).
    if (options.fill) {
      doc.setFillColor(...TEAL_SOFT)
      let segment: [number, number][] = []
      const flush = () => {
        if (segment.length > 1) {
          const baseY = box.y + box.h
          const path: [number, number][] = [[segment[0]![0], baseY], ...segment, [segment[segment.length - 1]![0], baseY]]
          const lines = path.slice(1).map((point, index) => [point[0] - path[index]![0], point[1] - path[index]![1]])
          doc.lines(lines, path[0]![0], path[0]![1], [1, 1], 'F', true)
        }
        segment = []
      }
      points.forEach((point, index) => {
        if (point.value == null) {
          flush()
        }
        else {
          segment.push([px(index), py(point.value)])
        }
      })
      flush()
    }

    doc.setDrawColor(...options.color)
    doc.setLineWidth(options.axis ? 0.8 : 0.6)
    let previous: [number, number] | null = null
    points.forEach((point, index) => {
      if (point.value == null) {
        previous = null
        return
      }
      const current: [number, number] = [px(index), py(point.value)]
      if (previous) {
        doc.line(previous[0], previous[1], current[0], current[1])
      }
      previous = current
    })
    // Último punto marcado.
    let lastIndex = -1
    points.forEach((point, index) => {
      if (point.value != null) {
        lastIndex = index
      }
    })
    if (lastIndex >= 0) {
      doc.setFillColor(...options.color)
      doc.circle(px(lastIndex), py(points[lastIndex]!.value!), options.axis ? 1.1 : 0.8, 'F')
    }
  }

  // ── 1. Portada ──────────────────────────────────────────────────────────────────────────────────────────────────
  // Franja oscura a la izquierda (como la barra lateral de la app) con el acento teal.
  doc.setFillColor(...NIGHT)
  doc.rect(0, 0, 92, pageHeight, 'F')
  doc.setFillColor(...TEAL)
  doc.rect(92, 0, 2.5, pageHeight, 'F')
  font(9, 'bold', TEAL)
  doc.text(t('dashboard.pdf.reportTitle').toUpperCase(), 14, 30, { charSpace: 0.6 })
  font(22, 'bold', WHITE)
  doc.text(doc.splitTextToSize(input.title, 66), 14, 44)
  font(9, 'normal', [163, 166, 177])
  doc.text(`${t('dashboard.pdf.generatedAt')}`, 14, pageHeight - 26)
  font(10, 'bold', WHITE)
  doc.text(doc.splitTextToSize(generatedAt, 66), 14, pageHeight - 20)

  const logo = await loadLogo()
  const right = 108
  let y = 34
  if (logo) {
    const logoWidth = 74
    const logoHeight = (logo.height / logo.width) * logoWidth
    doc.addImage(logo.data, 'PNG', right, y - 10, logoWidth, logoHeight)
    y += logoHeight + 8
  }
  font(10, 'normal', MUTED)
  doc.text(input.organization, right, y)
  y += 12
  font(30, 'bold', INK)
  doc.text(doc.splitTextToSize(input.company || NO_DATA, pageWidth - right - margin), right, y)
  y += 18

  // Recuadro con el periodo.
  const boxHeight = compareText ? 30 : 22
  doc.setFillColor(...PAGE_BG)
  doc.roundedRect(right, y, pageWidth - right - margin, boxHeight, 3, 3, 'F')
  doc.setFillColor(...TEAL)
  doc.roundedRect(right, y, 1.6, boxHeight, 0.8, 0.8, 'F')
  font(8.5, 'bold', MUTED)
  doc.text(t('dashboard.pdf.period').toUpperCase(), right + 7, y + 8, { charSpace: 0.4 })
  font(14, 'bold', INK)
  doc.text(rangeText, right + 7, y + 16)
  if (compareText) {
    font(9.5, 'normal', MUTED)
    doc.text(`${t('dashboard.pdf.compared')}: ${compareText}`, right + 7, y + 24)
  }
  y += boxHeight + 12

  font(8.5, 'bold', MUTED)
  doc.text(t('dashboard.pdf.filters').toUpperCase(), right, y, { charSpace: 0.4 })
  y += 6
  font(10, 'normal', INK)
  for (const filter of input.filters) {
    doc.setFillColor(...TEAL)
    doc.circle(right + 1, y - 1.2, 0.8, 'F')
    doc.text(filter, right + 4.5, y)
    y += 6
  }

  // ── 2. Índice (se llena al final, cuando ya se sabe la página de cada sección) ─────────────────────────────────
  doc.addPage()
  const indexPage = doc.getNumberOfPages()
  const sections: { title: string, page: number }[] = []

  function sectionHeader(title: string, number: number, continued = false): number {
    doc.setFillColor(...PAGE_BG)
    doc.rect(0, 0, pageWidth, 24, 'F')
    doc.setFillColor(...TEAL)
    doc.circle(margin + 4, 12, 4, 'F')
    font(10, 'bold', WHITE)
    doc.text(String(number), margin + 4, 13.4, { align: 'center' })
    font(15, 'bold', INK)
    doc.text(continued ? `${title} (${t('dashboard.pdf.continued')})` : title, margin + 11, 14)
    font(8.5, 'normal', MUTED)
    doc.text(rangeText, pageWidth - margin, 14, { align: 'right' })
    return 32
  }

  /** Nueva página con el encabezado de la sección; regresa la Y donde empieza el contenido. */
  function startSection(title: string): number {
    doc.addPage()
    sections.push({ title, page: doc.getNumberOfPages() })
    return sectionHeader(title, sections.length)
  }

  const tableStyles = {
    theme: 'grid' as const,
    margin: { left: margin, right: margin, top: 30, bottom: 16 },
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2, textColor: INK, lineColor: BORDER, lineWidth: 0.2, valign: 'middle' as const },
    headStyles: { fillColor: NIGHT, textColor: WHITE, fontStyle: 'bold' as const },
    alternateRowStyles: { fillColor: [248, 249, 251] as Rgb },
  }

  /** Pinta del color de su rango las celdas de porcentaje (TCT, TC, IUR…) de las columnas `percentColumns`. */
  function colorPercentCells(values: (row: number, column: number) => number | null | undefined) {
    return (data: { section: string, row: { index: number }, column: { index: number }, cell: { styles: { textColor: unknown, fontStyle: unknown } } }) => {
      if (data.section !== 'body') {
        return
      }
      const value = values(data.row.index, data.column.index)
      if (value === undefined) {
        return
      }
      data.cell.styles.textColor = TONE_RGB[rangeOf(value)]
      data.cell.styles.fontStyle = 'bold'
    }
  }

  function note(text: string, atY: number): number {
    font(9, 'normal', MUTED)
    doc.text(text, margin, atY)
    return atY + 6
  }

  // ── 3.1 Indicadores clave: TCT grande con su tendencia y 5 tarjetas con minigráfica ─────────────────────────────
  y = startSection(t('dashboard.pdf.sections.kpis'))
  if (input.kpis) {
    const k = input.kpis.kpis

    // TCT (tarjeta principal).
    const heroHeight = 52
    const tctTone = rangeOf(k.tct.value)
    card(margin, y, contentWidth, heroHeight, TONE_RGB[tctTone] === INK ? TEAL : TONE_RGB[tctTone])
    font(9, 'bold', MUTED)
    doc.text(t('dashboard.kpis.tct.label').toUpperCase(), margin + 7, y + 11, { charSpace: 0.3 })
    font(40, 'bold', TONE_RGB[tctTone])
    doc.text(formatPercent(k.tct.value), margin + 7, y + 29)
    font(10, 'bold', deltaColor(k.tct.delta))
    doc.text(`${signed(k.tct.delta, 'pp')}  ${t('dashboard.pdf.vsPrevious')}`, margin + 7, y + 37)
    font(9, 'normal', MUTED)
    doc.text(`${t('dashboard.pdf.columns.goal')}: ${formatPercent(k.tct.goal)}   ·   ${t('dashboard.pdf.columns.previous')}: ${formatPercent(k.tct.previous)}`, margin + 7, y + 45)
    trendLine(k.tct.trend, { x: margin + 105, y: y + 10, w: contentWidth - 115, h: heroHeight - 22 }, { color: TEAL_DARK, goal: k.tct.goal, axis: true, fill: true, unit: '%' })
    y += heroHeight + 6

    // Las otras 5 tarjetas.
    const cards: { label: string, value: string, tone: DashboardTone, kpi: ApiKpi, foot: string, unit: string, lowerIsBetter?: boolean }[] = [
      {
        label: t('dashboard.kpis.tc.label'),
        value: formatPercent(k.tc.value),
        tone: rangeOf(k.tc.value),
        kpi: k.tc,
        foot: k.tc.total != null ? `${k.tc.completed ?? 0}/${k.tc.total}` : `${t('dashboard.pdf.columns.goal')}: ${formatPercent(k.tc.goal)}`,
        unit: 'pp',
      },
      {
        label: t('dashboard.kpis.created.label'),
        value: k.tasks_created.value == null ? NO_DATA : String(k.tasks_created.value),
        tone: 'neutral',
        kpi: k.tasks_created,
        foot: `${t('dashboard.pdf.columns.previous')}: ${k.tasks_created.previous ?? NO_DATA}`,
        unit: '',
      },
      {
        label: t('dashboard.kpis.iur.label'),
        value: formatPercent(k.iur.value),
        tone: rangeOf(k.iur.value),
        kpi: k.iur,
        foot: t('dashboard.pdf.unattended', { count: k.iur.unattended }),
        unit: 'pp',
      },
      {
        label: t('dashboard.kpis.tpr.label'),
        value: formatHours(k.tpr.value),
        tone: 'neutral',
        kpi: k.tpr,
        foot: `${t('dashboard.pdf.columns.previous')}: ${formatHours(k.tpr.previous)}`,
        unit: 'h',
        lowerIsBetter: true,
      },
      {
        label: t('dashboard.kpis.ica.label'),
        value: formatPercent(k.ica.value),
        tone: rangeOf(k.ica.value),
        kpi: k.ica,
        foot: `${t('dashboard.pdf.columns.goal')}: ${formatPercent(k.ica.goal)}`,
        unit: 'pp',
      },
    ]
    const gap = 4
    const cardWidth = (contentWidth - gap * (cards.length - 1)) / cards.length
    const cardHeight = 50
    cards.forEach((item, index) => {
      const x = margin + index * (cardWidth + gap)
      const accent = item.tone === 'neutral' ? TEAL : TONE_RGB[item.tone]
      card(x, y, cardWidth, cardHeight, accent)
      font(7.5, 'bold', MUTED)
      doc.text(doc.splitTextToSize(item.label.toUpperCase(), cardWidth - 8).slice(0, 2), x + 4, y + 8)
      font(20, 'bold', TONE_RGB[item.tone])
      doc.text(item.value, x + 4, y + 25)
      font(8, 'bold', deltaColor(item.kpi.delta, item.lowerIsBetter))
      doc.text(signed(item.kpi.delta, item.unit), x + cardWidth - 4, y + 25, { align: 'right' })
      trendLine(item.kpi.trend, { x: x + 4, y: y + 29, w: cardWidth - 8, h: 11 }, { color: accent, goal: item.kpi.goal })
      font(7.5, 'normal', MUTED)
      doc.text(doc.splitTextToSize(item.foot, cardWidth - 8)[0] ?? '', x + 4, y + cardHeight - 5)
    })
    y += cardHeight + 6

    // Detalle en tabla (los mismos números, para consulta).
    const rate = (kpi: ApiKpi) => [formatPercent(kpi.value), formatPercent(kpi.goal), formatPercent(kpi.previous), signed(kpi.delta, 'pp')]
    autoTable(doc, {
      ...tableStyles,
      startY: y,
      styles: { ...tableStyles.styles, fontSize: 7.5, cellPadding: 1.2 },
      head: [[
        t('dashboard.pdf.columns.indicator'),
        t('dashboard.pdf.columns.value'),
        t('dashboard.pdf.columns.goal'),
        t('dashboard.pdf.columns.previous'),
        t('dashboard.pdf.columns.delta'),
      ]],
      body: [
        [t('dashboard.kpis.tct.label'), ...rate(k.tct)],
        [t('dashboard.kpis.tc.label'), ...rate(k.tc)],
        [
          t('dashboard.kpis.created.label'),
          k.tasks_created.value == null ? NO_DATA : String(k.tasks_created.value),
          k.tasks_created.goal == null ? NO_DATA : String(k.tasks_created.goal),
          k.tasks_created.previous == null ? NO_DATA : String(k.tasks_created.previous),
          signed(k.tasks_created.delta, ''),
        ],
        [t('dashboard.kpis.iur.label'), ...rate(k.iur)],
        [t('dashboard.kpis.tpr.label'), formatHours(k.tpr.value), NO_DATA, formatHours(k.tpr.previous), signed(k.tpr.delta, 'h')],
        [t('dashboard.kpis.ica.label'), ...rate(k.ica)],
      ],
      columnStyles: { 0: { cellWidth: 90, fontStyle: 'bold' } },
      didParseCell: colorPercentCells((row, column) => {
        const rateKpis = [k.tct, k.tc, null, k.iur, null, k.ica]
        const kpi = rateKpis[row]
        return kpi && column === 1 ? kpi.value : undefined
      }),
      didDrawPage: () => {
        if (doc.getNumberOfPages() > sections[sections.length - 1]!.page) {
          sectionHeader(t('dashboard.pdf.sections.kpis'), sections.length, true)
        }
      },
    })
  }
  else {
    note(t('dashboard.pdf.noData'), y)
  }

  // ── 3.2 Distribución de carga: barras horizontales por persona con la meta ──────────────────────────────────────
  const loadTitle = t('dashboard.load.titleProductive')
  y = startSection(loadTitle)
  if (input.load?.bars.length) {
    const load = input.load
    // Chips de resumen + leyenda de colores.
    font(9, 'bold', INK)
    const chips = [
      t('dashboard.load.goal', { goal: load.goal }),
      t('dashboard.load.saturated', { count: load.saturated_count }),
      t('dashboard.load.people', load.bars.length),
    ]
    let chipX = margin
    chips.forEach((chip) => {
      const width = doc.getTextWidth(chip) + 8
      doc.setFillColor(...PAGE_BG)
      doc.roundedRect(chipX, y - 4.5, width, 7, 3.5, 3.5, 'F')
      doc.text(chip, chipX + 4, y)
      chipX += width + 3
    })
    const legend: { label: string, color: Rgb }[] = [
      { label: t('dashboard.ranges.excellent'), color: RANGE_FILL.excellent },
      { label: t('dashboard.ranges.good'), color: RANGE_FILL.good },
      { label: t('dashboard.ranges.regular'), color: RANGE_FILL.regular },
      { label: t('dashboard.ranges.critical'), color: RANGE_FILL.critical },
    ]
    font(8, 'normal', MUTED)
    let legendX = pageWidth - margin
    for (const item of [...legend].reverse()) {
      const width = doc.getTextWidth(item.label)
      legendX -= width
      doc.text(item.label, legendX, y)
      legendX -= 4
      doc.setFillColor(...item.color)
      doc.roundedRect(legendX, y - 2.6, 3, 3, 0.6, 0.6, 'F')
      legendX -= 5
    }
    y += 8

    const nameWidth = 58
    const valueWidth = 16
    const barX = margin + nameWidth
    const barWidth = contentWidth - nameWidth - valueWidth
    const rowHeight = 6.4
    const scaleMax = Math.max(100, ...load.bars.map(bar => bar.value ?? 0), load.goal)
    const goalX = barX + (load.goal / scaleMax) * barWidth

    function drawScale(atY: number) {
      font(6.5, 'normal', MUTED)
      for (const mark of [0, 25, 50, 75, 100]) {
        const mx = barX + (mark / scaleMax) * barWidth
        doc.text(`${mark}%`, mx, atY, { align: 'center' })
      }
    }

    drawScale(y)
    y += 3
    let chartTop = y
    const drawGoal = (top: number, bottom: number) => {
      doc.setDrawColor(...TONE_RGB.danger)
      doc.setLineWidth(0.35)
      doc.setLineDashPattern([1.2, 1], 0)
      doc.line(goalX, top, goalX, bottom)
      doc.setLineDashPattern([], 0)
    }

    load.bars.forEach((bar, index) => {
      if (y + rowHeight > contentBottom) {
        drawGoal(chartTop, y)
        doc.addPage()
        y = sectionHeader(loadTitle, sections.length, true)
        drawScale(y)
        y += 3
        chartTop = y
      }
      if (index % 2 === 0) {
        doc.setFillColor(248, 249, 251)
        doc.rect(margin, y, contentWidth, rowHeight, 'F')
      }
      font(8, 'normal', INK)
      doc.text(doc.splitTextToSize(bar.name, nameWidth - 4)[0] ?? '', margin + 2, y + rowHeight / 2 + 1.2)
      // Fondo y barra.
      doc.setFillColor(...BORDER)
      doc.roundedRect(barX, y + 1.7, barWidth, rowHeight - 3.4, 1.2, 1.2, 'F')
      if (bar.value != null && bar.value > 0) {
        doc.setFillColor(...(bar.range ? RANGE_FILL[bar.range] : MUTED))
        doc.roundedRect(barX, y + 1.7, Math.max(1.5, (Math.min(bar.value, scaleMax) / scaleMax) * barWidth), rowHeight - 3.4, 1.2, 1.2, 'F')
      }
      font(8, 'bold', bar.range ? (bar.range === 'good' ? TEAL_DARK : RANGE_FILL[bar.range]) : MUTED)
      doc.text(formatPercent(bar.value), pageWidth - margin - 1, y + rowHeight / 2 + 1.2, { align: 'right' })
      y += rowHeight
    })
    drawGoal(chartTop, y)
  }
  else {
    note(t('dashboard.load.empty'), y)
  }

  // ── 3.3 Requiere atención: un recuadro por aviso ────────────────────────────────────────────────────────────────
  y = startSection(t('dashboard.attention.title'))
  const { urgent, lowLoad, approvals } = input.attention
  const tiles = [
    { count: urgent, label: urgent == null ? '' : t('dashboard.attention.urgent', urgent), hint: t('dashboard.pdf.attentionHints.urgent'), color: TONE_RGB.danger },
    { count: lowLoad, label: lowLoad == null ? '' : t('dashboard.attention.lowLoad', lowLoad), hint: t('dashboard.attention.lowLoadHint'), color: TONE_RGB.warning },
    { count: approvals, label: approvals == null ? '' : t('dashboard.attention.approvals', approvals), hint: t('dashboard.attention.approvalsHint'), color: [108, 140, 255] as Rgb },
  ].filter(tile => tile.count != null)
  if (tiles.length) {
    const gap = 6
    const tileWidth = (contentWidth - gap * 2) / 3
    tiles.forEach((tile, index) => {
      const x = margin + index * (tileWidth + gap)
      card(x, y, tileWidth, 44, tile.color)
      font(32, 'bold', tile.color)
      doc.text(String(tile.count), x + 7, y + 22)
      font(10, 'bold', INK)
      doc.text(doc.splitTextToSize(tile.label, tileWidth - 14), x + 7, y + 31)
      font(8, 'normal', MUTED)
      doc.text(doc.splitTextToSize(tile.hint, tileWidth - 14)[0] ?? '', x + 7, y + 39)
    })
  }
  else {
    note(t('dashboard.pdf.noData'), y)
  }

  // ── 3.4 Rendimiento individual (todas las filas) ────────────────────────────────────────────────────────────────
  const peopleTitle = t('dashboard.individual.title')
  y = startSection(peopleTitle)
  if (input.people?.people.length) {
    const people = input.people.people
    autoTable(doc, {
      ...tableStyles,
      startY: y,
      styles: { ...tableStyles.styles, fontSize: 7.5, cellPadding: 1.6 },
      head: [[
        '#',
        t('dashboard.individual.columns.collaborator'),
        'TCT',
        'IUR',
        'TPR',
        'TC',
        t('dashboard.individual.columns.completed'),
        t('dashboard.individual.columns.weightedLoad'),
        t('dashboard.individual.columns.pendingLoad'),
        t('dashboard.individual.columns.tctDistribution'),
        t('dashboard.individual.columns.tcDistribution'),
        `${t('dashboard.individual.columns.trend')} (pp)`,
      ]],
      body: people.map(person => [
        String(person.position),
        person.name,
        formatPercent(person.tct),
        formatPercent(person.iur),
        formatHours(person.tpr),
        formatPercent(person.tc),
        `${person.completed}/${person.total}`,
        `${formatPercent(person.weighted_load.percentage)} (${person.weighted_load.points_done}/${person.weighted_load.capacity} pts)`,
        `${person.pending_load.points}/${person.pending_load.capacity} pts · ${t(`dashboard.individual.pendingState.${person.pending_load.status}`)}`,
        distributionText(person.distribution),
        distributionText(person.tc_distribution),
        signed(person.trend.delta, ''),
      ]),
      columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 1: { cellWidth: 40, fontStyle: 'bold' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { halign: 'center' } },
      didParseCell: colorPercentCells((row, column) => {
        const person = people[row]
        if (!person) {
          return undefined
        }
        if (column === 2) {
          return person.tct
        }
        if (column === 3) {
          return person.iur
        }
        if (column === 5) {
          return person.tc
        }
        return undefined
      }),
      didDrawPage: () => {
        if (doc.getNumberOfPages() > sections[sections.length - 1]!.page) {
          sectionHeader(peopleTitle, sections.length, true)
        }
      },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6
    y = note(t('dashboard.pdf.distributionLegend'), y)
    if (input.people.inactive_hidden) {
      note(t('dashboard.activeOnly.hiddenPeople', input.people.inactive_hidden), y)
    }
  }
  else {
    note(t('dashboard.individual.empty'), y)
  }

  // ── 3.5 Rendimiento por proyecto (todas las filas) ──────────────────────────────────────────────────────────────
  const projectsTitle = t('dashboard.topics.title')
  y = startSection(projectsTitle)
  if (input.projects?.projects.length) {
    const projects = input.projects.projects
    autoTable(doc, {
      ...tableStyles,
      startY: y,
      head: [[
        t('dashboard.topics.columns.topic'),
        'TCT',
        t('dashboard.topics.columns.completed'),
        t('dashboard.topics.columns.active'),
        t('dashboard.topics.columns.overdue'),
        t('dashboard.topics.columns.urgent'),
        t('dashboard.topics.columns.members'),
        `${t('dashboard.topics.columns.trend')} (pp)`,
      ]],
      body: projects.map(project => [
        project.name,
        formatPercent(project.tct),
        `${project.completed}/${project.total}`,
        String(project.active),
        project.max_overdue_days
          ? `${project.overdue} (${t('dashboard.topics.maxDays', { days: project.max_overdue_days })})`
          : String(project.overdue),
        String(project.urgent),
        project.members.map(member => member.name).join(', ')
        + (project.members_count > project.members.length
          ? ` ${t('dashboard.topics.andMore', { count: project.members_count - project.members.length })}`
          : ''),
        signed(project.trend.delta, ''),
      ]),
      columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' }, 1: { halign: 'center' }, 2: { halign: 'center' }, 3: { halign: 'center' }, 4: { halign: 'center' }, 5: { halign: 'center' }, 6: { cellWidth: 80 } },
      didParseCell: colorPercentCells((row, column) => (column === 1 ? projects[row]?.tct : undefined)),
      didDrawPage: () => {
        if (doc.getNumberOfPages() > sections[sections.length - 1]!.page) {
          sectionHeader(projectsTitle, sections.length, true)
        }
      },
    })
    if (input.projects.inactive_hidden) {
      note(
        t('dashboard.activeOnly.hiddenProjects', input.projects.inactive_hidden),
        (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6,
      )
    }
  }
  else {
    note(t('dashboard.topics.empty'), y)
  }

  // ── Índice ──────────────────────────────────────────────────────────────────────────────────────────────────────
  doc.setPage(indexPage)
  doc.setFillColor(...PAGE_BG)
  doc.rect(0, 0, pageWidth, 24, 'F')
  font(18, 'bold', INK)
  doc.text(t('dashboard.pdf.index'), margin, 15)
  let indexY = 42
  sections.forEach((section, index) => {
    const label = section.title
    const pageLabel = String(section.page)
    // Número en círculo teal.
    doc.setFillColor(...TEAL)
    doc.circle(margin + 4, indexY - 1.5, 4, 'F')
    font(10, 'bold', WHITE)
    doc.text(String(index + 1), margin + 4, indexY - 0.1, { align: 'center' })
    font(13, 'normal', INK)
    doc.textWithLink(label, margin + 12, indexY, { pageNumber: section.page })
    const labelEnd = margin + 12 + doc.getTextWidth(label) + 3
    font(13, 'bold', TEAL_DARK)
    const pageStart = pageWidth - margin - doc.getTextWidth(pageLabel)
    doc.text(pageLabel, pageStart, indexY)
    // Puntos guía entre el título y el número de página.
    doc.setDrawColor(...BORDER)
    doc.setLineWidth(0.5)
    doc.setLineDashPattern([0.4, 1.6], 0)
    doc.line(labelEnd, indexY - 0.6, pageStart - 3, indexY - 0.6)
    doc.setLineDashPattern([], 0)
    indexY += 14
  })

  // ── Pie de página (menos en la portada) ─────────────────────────────────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages()
  for (let page = 2; page <= totalPages; page++) {
    doc.setPage(page)
    doc.setDrawColor(...BORDER)
    doc.setLineWidth(0.3)
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11)
    font(7.5, 'normal', MUTED)
    doc.text(`${input.company} · ${input.title}`, margin, pageHeight - 6.5)
    doc.text(t('dashboard.pdf.page', { page, total: totalPages }), pageWidth - margin, pageHeight - 6.5, { align: 'right' })
  }

  const fileDate = period?.start ?? new Date().toISOString().slice(0, 10)
  const slug = (input.company || 'nexxus').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').toLowerCase()
  doc.save(`reporte-dashboard-${slug}-${fileDate}.pdf`)
}
