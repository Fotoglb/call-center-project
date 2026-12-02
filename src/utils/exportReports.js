import ExcelJS from 'exceljs'
import JSZip from 'jszip'
import html2canvas from 'html2canvas-pro'
import jsPDF from 'jspdf'
import { Chart, registerables } from 'chart.js'
import { autoTable } from 'jspdf-autotable'

Chart.register(...registerables)
const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const COLORS = ['#2563eb', '#9333ea', '#10b981', '#f59e0b', '#ef4444', '#14b8a6', '#6366f1']
const text = v => (v == null ? '' : String(v))
const display = v => (v == null || v === '' ? '—' : String(v))
const number = v =>
  v == null || v === '' || typeof v === 'boolean' || !Number.isFinite(Number(v)) ? null : Number(v)
const percent = v => (number(v) == null ? null : number(v) / 100)
const list = v => (Array.isArray(v) ? v : [])
const hex = (v, fallback = '#64748b') => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : fallback)
const xml = v =>
  text(v)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
const date = v => {
  const s = text(v),
    m = /^(\d{4})-(\d{2})-(\d{2})(?:$|T| )/.exec(s)
  if (!m) return s || null
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`)
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s.slice(0, 10) ? d : s
}
const h = (label, key, kind = 'text') => ({ label, key, kind })
const EMP = [
  h('الموظف', 'name'),
  h('عدد المكالمات', 'calls', 'num'),
  h('عملاء جدد', 'newCustomers', 'num'),
  h('التحويلات', 'conversions', 'num'),
  h('معدل التحويل', 'conversionRate', 'pct'),
  h('مهتم', 'interested', 'num'),
  h('لا يرد', 'noAnswer', 'num'),
  h('متوسط مدة المكالمة (ثانية)', 'avgDurationSec', 'decimal'),
  h('الزيارات', 'visits', 'num'),
  h('نجاح الزيارات', 'visitSuccessRate', 'pct'),
  h('نقاط الأداء', 'score', 'decimal'),
  h('الأداء', 'performance')
]
const formats = { num: '#,##0', decimal: '#,##0.0#', pct: '0.0%', date: 'yyyy-mm-dd' }
const convert = (v, kind) =>
  kind === 'pct'
    ? percent(v)
    : kind === 'date'
      ? date(v)
      : ['num', 'decimal'].includes(kind)
        ? number(v)
        : text(v) || null
const pctLabel = v => (number(v) == null ? '—' : `${number(v)}%`)
const metricLabel = c =>
  c.value == null || c.value === ''
    ? '—'
    : `${c.value}${c.unit === '%' ? '%' : c.unit ? ' ' + c.unit : ''}`
function normalize(report) {
  const r = report || {}
  return {
    ...r,
    meta: r.meta || {},
    cards: list(r.cards),
    trend: list(r.trend),
    sources: list(r.sources),
    employees: list(r.employees),
    visitTrend: list(r.visitTrend),
    employeeTable: list(r.employeeTable)
  }
}
// Optional report.exportCharts[key]: {type,title,labels,datasets:[{label,data,backgroundColor,borderColor}],options}
// All dataset values must match the UI metric; percentage chart values are in 0–100 units.
// Defaults use explicit row fields. Never infer success percentages from visit counts.
function chartSpecs(r) {
  const rate =
    r.trend.length > 0 &&
    r.trend.every(x => x.conversionRate != null && number(x.conversionRate) != null)
  const success =
    r.visitTrend.length > 0 &&
    r.visitTrend.every(x => x.visitSuccessRate != null && number(x.visitSuccessRate) != null)
  const series = (label, data, color) => ({
    label,
    data,
    backgroundColor: color,
    borderColor: color
  })
  const defaults = {
    conversion: {
      type: 'line',
      title: rate ? 'معدل التحويل — الاتجاه الزمني' : 'الاتجاه الزمني — التحويلات والعملاء الجدد',
      labels: r.trend.map(x => text(x.date)),
      datasets: rate
        ? [
            series(
              'معدل التحويل (%)',
              r.trend.map(x => number(x.conversionRate)),
              COLORS[0]
            )
          ]
        : [
            series(
              'التحويلات',
              r.trend.map(x => number(x.converted)),
              COLORS[0]
            ),
            series(
              'عملاء جدد',
              r.trend.map(x => number(x.leads)),
              COLORS[2]
            )
          ]
    },
    sources: {
      type: 'doughnut',
      title: 'توزيع مصادر العملاء',
      labels: r.sources.map(x => text(x.name)),
      datasets: [
        series(
          'عدد العملاء',
          r.sources.map(x => number(x.count)),
          r.sources.map((x, i) => hex(x.color, COLORS[i % COLORS.length]))
        )
      ]
    },
    employees: {
      type: 'doughnut',
      title: 'أداء الموظفين — عدد المكالمات',
      labels: r.employees.map(x => text(x.name)),
      datasets: [
        series(
          'المكالمات',
          r.employees.map(x => number(x.calls)),
          r.employees.map((x, i) => hex(x.color, COLORS[i % COLORS.length]))
        )
      ]
    },
    visits: {
      type: 'bar',
      title: success ? 'معدل نجاح الزيارات' : 'عدد الزيارات',
      labels: r.visitTrend.map(x => text(x.date)),
      datasets: [
        series(
          success ? 'نجاح الزيارات (%)' : 'الزيارات',
          r.visitTrend.map(x => number(success ? x.visitSuccessRate : x.visits)),
          '#14b8a6'
        )
      ]
    }
  }
  return Object.fromEntries(
    Object.entries(defaults).map(([key, base]) => {
      const s = r.exportCharts?.[key] || base
      if (
        !['line', 'bar', 'pie', 'doughnut'].includes(s.type) ||
        !Array.isArray(s.labels) ||
        !Array.isArray(s.datasets) ||
        !s.datasets.length ||
        s.datasets.some(d => !Array.isArray(d.data) || d.data.length !== s.labels.length)
      )
        throw new Error(`Invalid export chart: ${key}`)
      if (['pie', 'doughnut'].includes(s.type) && s.datasets.length !== 1)
        throw new Error(`Circular chart requires one dataset: ${key}`)
      return [
        key,
        {
          ...s,
          key,
          title: s.title || base.title,
          labels: s.labels.map(text),
          datasets: s.datasets.map(d => ({ ...d, data: d.data.map(number) })),
          sourceRows: key === 'sources' ? r.sources : undefined
        }
      ]
    })
  )
}
function addSheet(w, name, headers, rows) {
  const s = w.addWorksheet(name, {
    views: [{ rightToLeft: true, showGridLines: false, state: 'frozen', ySplit: 1 }],
    properties: { defaultRowHeight: 19 }
  })
  s.columns = headers.map(x => ({
    header: x.label,
    key: x.key,
    width: Math.min(40, Math.max(15, x.label.length + 5)),
    style: { numFmt: formats[x.kind] || 'General' }
  }))
  for (const raw of rows)
    s.addRow(Object.fromEntries(headers.map(x => [x.key, convert(raw[x.key], x.kind)])))
  s.getRow(1).height = 34
  s.getRow(1).eachCell(c => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F2937' } }
    c.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true, readingOrder: 'rtl' }
  })
  for (let i = 2; i <= s.rowCount; i++) {
    const row = s.getRow(i)
    let lines = 1
    row.eachCell({ includeEmpty: true }, (c, j) => {
      const col = s.getColumn(j)
      const length = c.value instanceof Date ? 10 : text(c.value).length
      col.width = Math.min(52, Math.max(col.width, length + 3))
      lines = Math.max(lines, Math.ceil(length / 48))
      c.alignment = { vertical: 'middle', horizontal: 'right', readingOrder: 'rtl', wrapText: true }
      if (i % 2 === 0) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4F7FA' } }
    })
    row.height = Math.max(21, lines * 17)
  }
  s.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, s.rowCount), column: headers.length }
  }
  return s
}
// Native OOXML charts: data lives in visible cells, with editable chart references.
const NS = 'http://schemas.openxmlformats.org/'
const C = `${NS}drawingml/2006/chart`,
  A = `${NS}drawingml/2006/main`,
  R = `${NS}officeDocument/2006/relationships`,
  P = `${NS}package/2006/relationships`,
  XDR = `${NS}drawingml/2006/spreadsheetDrawing`
const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const colName = n => {
  let s = ''
  while (n) {
    n--
    s = String.fromCharCode(65 + (n % 26)) + s
    n = Math.floor(n / 26)
  }
  return s
}
const solid = c => `<a:solidFill><a:srgbClr val="${hex(c).slice(1).toUpperCase()}"/></a:solidFill>`
const colorAt = (d, i) =>
  hex(
    Array.isArray(d.backgroundColor) ? d.backgroundColor[i] : d.backgroundColor || d.borderColor,
    COLORS[i % COLORS.length]
  )
function chartXml(spec, sheet, start) {
  const n = spec.labels.length,
    ref = (col, first = 2, last = n + 1) =>
      xml(`'${sheet.replace(/'/g, "''")}'!$${colName(col)}$${first}:$${colName(col)}$${last}`)
  const circular = ['pie', 'doughnut'].includes(spec.type)
  const title = `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="ar"/><a:t>${xml(spec.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`
  const cats = `<c:cat><c:strRef><c:f>${ref(start)}</c:f><c:strCache><c:ptCount val="${n}"/>${spec.labels.map((x, i) => `<c:pt idx="${i}"><c:v>${xml(x)}</c:v></c:pt>`).join('')}</c:strCache></c:strRef></c:cat>`
  const series = spec.datasets
    .map((d, i) => {
      const col = start + i + 1
      const color = hex(d.borderColor || d.backgroundColor, COLORS[i % COLORS.length])
      return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:strRef><c:f>${xml(`'${sheet.replace(/'/g, "''")}'!$${colName(col)}$1`)}</c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${xml(d.label || '')}</c:v></c:pt></c:strCache></c:strRef></c:tx><c:spPr>${spec.type === 'line' ? `<a:ln w="25400">${solid(color)}</a:ln>` : solid(color)}</c:spPr>${spec.type === 'line' ? '<c:marker><c:symbol val="circle"/><c:size val="4"/></c:marker>' : ''}${circular ? d.data.map((_, j) => `<c:dPt><c:idx val="${j}"/><c:spPr>${solid(colorAt(d, j))}</c:spPr></c:dPt>`).join('') : ''}${cats}<c:val><c:numRef><c:f>${ref(col)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${n}"/>${d.data.map((v, j) => (v == null ? '' : `<c:pt idx="${j}"><c:v>${v}</c:v></c:pt>`)).join('')}</c:numCache></c:numRef></c:val></c:ser>`
    })
    .join('')
  const ids = '<c:axId val="100"/><c:axId val="200"/>'
  const kind =
    spec.type === 'line'
      ? `<c:lineChart><c:grouping val="standard"/>${series}${ids}</c:lineChart>`
      : spec.type === 'bar'
        ? `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/>${series}<c:gapWidth val="80"/>${ids}</c:barChart>`
        : `<c:${spec.type === 'pie' ? 'pieChart' : 'doughnutChart'}><c:varyColors val="1"/>${series}<c:firstSliceAng val="0"/>${spec.type === 'doughnut' ? '<c:holeSize val="65"/>' : ''}</c:${spec.type === 'pie' ? 'pieChart' : 'doughnutChart'}>`
  const axes = circular
    ? ''
    : `<c:catAx><c:axId val="100"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:tickLblPos val="nextTo"/><c:crossAx val="200"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:tickLblSkip val="${Math.max(1, Math.ceil(n / 16))}"/></c:catAx><c:valAx><c:axId val="200"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="General" sourceLinked="0"/><c:tickLblPos val="nextTo"/><c:crossAx val="100"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`
  return `${decl}<c:chartSpace xmlns:c="${C}" xmlns:a="${A}" xmlns:r="${R}"><c:lang val="ar"/><c:chart>${title}<c:plotArea><c:layout/>${kind}${axes}</c:plotArea><c:legend><c:legendPos val="${circular ? 'r' : 'b'}"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="0"/><c:dispBlanksAs val="gap"/></c:chart><c:printSettings><c:headerFooter/><c:pageMargins b="0.75" l="0.7" r="0.7" t="0.75" header="0.3" footer="0.3"/><c:pageSetup/></c:printSettings></c:chartSpace>`
}
const rel = (id, type, target) =>
  `<Relationship Id="${id}" Type="${R}/${type}" Target="${target}"/>`
const rels = body => `${decl}<Relationships xmlns="${P}">${body}</Relationships>`
async function injectCharts(buffer, items) {
  const zip = await JSZip.loadAsync(buffer)
  let types = await zip.file('[Content_Types].xml').async('string')
  for (const [i, item] of items.entries()) {
    const k = i + 1,
      sheetPath = `xl/worksheets/sheet${item.sheet.id}.xml`,
      rp = `xl/worksheets/_rels/sheet${item.sheet.id}.xml.rels`
    let sx = await zip.file(sheetPath).async('string')
    if (/<(?:\w+:)?drawing\b/.test(sx)) throw new Error('Unexpected existing drawing')
    const old = zip.file(rp),
      oldR = old ? await old.async('string') : rels('')
    let id = 'rIdExportChart'
    while (oldR.includes(`Id="${id}"`)) id += 'X'
    const drawing = `<drawing xmlns:r="${R}" r:id="${id}"/>`
    sx = /<extLst[ >]/.test(sx)
      ? sx.replace(/<extLst[ >]/, m => drawing + m)
      : sx.replace('</worksheet>', drawing + '</worksheet>')
    zip.file(sheetPath, sx)
    zip.file(
      rp,
      oldR.replace(
        '</Relationships>',
        `${rel(id, 'drawing', `../drawings/drawing${k}.xml`)}</Relationships>`
      )
    )
    const marker = (tag, col, row) =>
      `<xdr:${tag}><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${tag}>`
    const row = circular(item.spec) ? 1 : item.sheet.rowCount + 2
    const left = circular(item.spec) ? item.start + item.spec.datasets.length : 0
    const right = circular(item.spec)
      ? left + 7
      : Math.max(10, item.start + item.spec.datasets.length + 5)
    zip.file(
      `xl/drawings/drawing${k}.xml`,
      `${decl}<xdr:wsDr xmlns:xdr="${XDR}" xmlns:a="${A}">${`<xdr:twoCellAnchor>${marker('from', left, row)}${marker('to', right, row + 19)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="1" name="Chart ${k}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${C}"><c:chart xmlns:c="${C}" xmlns:r="${R}" r:id="rId1"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`}</xdr:wsDr>`
    )
    zip.file(
      `xl/drawings/_rels/drawing${k}.xml.rels`,
      rels(rel('rId1', 'chart', `../charts/chart${k}.xml`))
    )
    zip.file(`xl/charts/chart${k}.xml`, chartXml(item.spec, item.sheet.name, item.start))
    types = types.replace(
      '</Types>',
      `<Override PartName="/xl/drawings/drawing${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/><Override PartName="/xl/charts/chart${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/></Types>`
    )
  }
  zip.file('[Content_Types].xml', types)
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
// Fail closed: Excel must never silently substitute images for native charts.
async function verifyNativeCharts(buffer, items) {
  const zip = await JSZip.loadAsync(buffer)
  const paths = Object.keys(zip.files).filter(p => !zip.files[p].dir)
  const charts = paths.filter(p => /^xl\/charts\/chart\d+\.xml$/.test(p))
  if (paths.some(p => /^xl\/media\//.test(p)) || charts.length !== items.length) {
    throw new Error('Excel export failed: native charts are required; images are not permitted.')
  }
  for (let i = 0; i < items.length; i++) {
    const k = i + 1
    const item = items[i]
    const required = [
      `xl/charts/chart${k}.xml`,
      `xl/drawings/drawing${k}.xml`,
      `xl/drawings/_rels/drawing${k}.xml.rels`,
      `xl/worksheets/_rels/sheet${item.sheet.id}.xml.rels`,
      `xl/worksheets/sheet${item.sheet.id}.xml`
    ]
    if (required.some(p => !zip.file(p))) throw new Error(`Incomplete native Excel chart: ${k}`)
    const [chart, drawing, drawingRels, sheetRels, sheet] = await Promise.all(
      required.map(p => zip.file(p).async('string'))
    )
    if (
      !chart.includes('<c:numRef>') ||
      !chart.includes('<c:strRef>') ||
      !drawing.includes('<c:chart ') ||
      !drawingRels.includes(`../charts/chart${k}.xml`) ||
      !sheetRels.includes(`../drawings/drawing${k}.xml`) ||
      !sheet.includes('<drawing ')
    ) {
      throw new Error(`Invalid native Excel chart references: ${k}`)
    }
  }
}

export async function exportReportsExcel(report) {
  const r = normalize(report),
    specs = chartSpecs(r),
    w = new ExcelJS.Workbook()
  w.creator = 'نظام مركز الاتصالات'
  w.created = new Date()
  w.calcProperties.fullCalcOnLoad = true
  const summary = addSheet(
    w,
    'ملخص الإحصائيات',
    [h('المؤشر', 'label'), h('القيمة', 'value')],
    r.cards
      .map(c => ({ label: c.label, value: null, unit: c.unit }))
      .concat([{ label: 'الفترة الزمنية' }, { label: 'الفلاتر المطبقة' }])
  )
  r.cards.forEach((c, i) => {
    const cell = summary.getCell(i + 2, 2)
    cell.value = c.unit === '%' ? percent(c.value) : (number(c.value) ?? (text(c.value) || null))
    cell.numFmt =
      c.unit === '%'
        ? '0.0%'
        : c.unit
          ? '#,##0.## "' + String(c.unit).replace(/["\\]/g, '') + '"'
          : '#,##0.##'
  })
  summary.getCell(r.cards.length + 2, 2).value = `${text(r.meta.from)} إلى ${text(r.meta.to)}`
  summary.getCell(r.cards.length + 3, 2).value = text(r.meta.filters)
  summary.getColumn(2).width = 52
  summary.getColumn(1).width = 35
  summary.getRow(1).height = 32
  for (let i = 2; i <= r.cards.length + 1; i++) {
    summary.getRow(i).height = 35
    const c = summary.getCell(i, 2)
    c.font = { bold: true, size: 18, color: { argb: 'FF2563EB' } }
    c.alignment = { vertical: 'middle', horizontal: 'center' }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } }
  }
  summary.autoFilter = undefined
  const definitions = [
    [
      'conversion',
      'الاتجاه الزمني',
      [
        h('التاريخ', 'date', 'date'),
        h('عملاء جدد', 'leads', 'num'),
        h('التحويلات', 'converted', 'num'),
        h('المكالمات', 'calls', 'num'),
        h('الزيارات', 'visits', 'num'),
        h('معدل التحويل', 'conversionRate', 'pct')
      ],
      r.trend
    ],
    [
      'sources',
      'مصادر العملاء',
      [
        h('المصدر', 'name'),
        h('النسبة', 'percent', 'pct'),
        h('العدد', 'count', 'num'),
        h('اللون', 'color')
      ],
      r.sources
    ],
    [
      'employees',
      'أداء الموظفين',
      [
        h('الموظف', 'name'),
        h('المكالمات', 'calls', 'num'),
        h('عملاء جدد', 'newCustomers', 'num'),
        h('التحويلات', 'conversions', 'num')
      ],
      r.employees
    ],
    [
      'visits',
      specs.visits.title === 'عدد الزيارات' ? 'عدد الزيارات' : 'نجاح الزيارات',
      [
        h('التاريخ', 'date', 'date'),
        h('الزيارات', 'visits', 'num'),
        h('معدل نجاح الزيارات', 'visitSuccessRate', 'pct')
      ],
      r.visitTrend
    ]
  ]
  const items = []
  for (const [key, name, headers, rows] of definitions) {
    const s = addSheet(w, name, headers, rows),
      spec = specs[key]
    if (!spec.labels.length) continue
    // Default charts refer directly to existing data cells when possible.
    // Visible, labelled chart inputs; formulas link defaults back to original table.
    const start = headers.length + 2
    const labelsMatch =
      spec.labels.length === rows.length &&
      spec.labels.every((label, i) => label === text(rows[i][headers[0].key]))
    s.getCell(1, start).value = 'تصنيفات الرسم'
    spec.datasets.forEach((d, i) => {
      s.getCell(1, start + i + 1).value = d.label || `Series ${i + 1}`
    })
    const candidates = headers
      .map((header, i) => ({ header, col: i + 1 }))
      .filter(x => ['num', 'decimal', 'pct'].includes(x.header.kind))
    const links = spec.datasets.map(d => {
      if (!labelsMatch) return null
      const matches = candidates.filter(({ header }) =>
        rows.every((row, i) => number(row[header.key]) === d.data[i])
      )
      // Avoid guessing when several metrics have identical values.
      const named = matches.filter(
        ({ header }) => header.label === d.label || header.key === d.key || header.key === d.dataKey
      )
      return named.length === 1 ? named[0] : matches.length === 1 ? matches[0] : null
    })
    spec.labels.forEach((label, i) => {
      const row = i + 2
      s.getCell(row, start).value = labelsMatch
        ? {
            formula:
              headers[0].kind === 'date'
                ? `IF(A${row}="","",IF(ISNUMBER(A${row}),TEXT(A${row},"yyyy-mm-dd"),A${row}))`
                : `A${row}`,
            result: label
          }
        : label
      spec.datasets.forEach((d, j) => {
        const v = d.data[i],
          c = s.getCell(row, start + j + 1),
          link = links[j]
        if (link) {
          const ref = `${colName(link.col)}${row}`
          c.value = {
            formula: `IF(ISNUMBER(${ref}),${ref}${link.header.kind === 'pct' ? '*100' : ''},NA())`,
            ...(v == null ? { result: { error: '#N/A' } } : { result: v })
          }
        } else c.value = v
      })
    })
    for (let j = start; j <= start + spec.datasets.length; j++) {
      const c = s.getCell(1, j)
      c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } }
      c.alignment = { wrapText: true, vertical: 'middle', horizontal: 'right' }
      s.getColumn(j).width = 20
      s.getColumn(j).hidden = j === start ? labelsMatch : Boolean(links[j - start - 1])
    }
    if (key === 'sources')
      rows.forEach((x, i) => {
        s.getCell(i + 2, 4).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF' + hex(x.color).slice(1).toUpperCase() }
        }
      })
    items.push({ sheet: s, spec, start })
  }
  const emp = addSheet(
    w,
    'تقرير الأداء الوظيفي',
    EMP,
    r.employeeTable.map(x => ({ ...x, performance: performanceLabel(x.performance) }))
  )
  for (let i = 2; i <= emp.rowCount; i++) {
    const c = emp.getCell(i, 12)
    const shade = { ضعيف: 'FEE2E2', متوسط: 'FEF3C7', جيد: 'DCFCE7', ممتاز: 'DCFCE7' }[c.value]
    if (shade) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + shade } }
  }
  for (const sh of w.worksheets) {
    sh.pageSetup = {
      orientation: 'landscape',
      paperSize: 9,
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      printTitlesRow: '1:1',
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.15, footer: 0.15 }
    }
  }

  const buffer = await w.xlsx.writeBuffer()
  const output = await injectCharts(buffer, items)
  await verifyNativeCharts(output, items)
  return new Blob([output], { type: MIME })
}

// PDF: render charts at export dimensions, independent of the dashboard viewport.
const circular = s => ['pie', 'doughnut'].includes(s.type)
function sliceSpec(s, from, to) {
  return {
    ...s,
    labels: s.labels.slice(from, to),
    datasets: s.datasets.map(d => ({
      ...d,
      data: d.data.slice(from, to),
      backgroundColor: Array.isArray(d.backgroundColor)
        ? d.backgroundColor.slice(from, to)
        : d.backgroundColor,
      borderColor: Array.isArray(d.borderColor) ? d.borderColor.slice(from, to) : d.borderColor
    }))
  }
}
function sections(r, specs) {
  const out = []
  if (r.cards.length) out.push({ type: 'summary', title: 'ملخص الإحصائيات' })
  for (const s of Object.values(specs)) {
    if (!s.labels.length) {
      out.push({ type: 'empty', title: s.title })
      continue
    }
    // Split rather than aggregate: no loss of detail or changed denominators.
    const limit = circular(s)
      ? s.labels.length
      : Math.ceil(s.labels.length / Math.ceil(s.labels.length / 45))
    for (let i = 0; i < s.labels.length; i += limit) {
      // A circular chart represents the full distribution: never split its denominator.
      const part = circular(s) ? s : sliceSpec(s, i, i + limit)
      out.push({
        type: 'chart',
        title:
          s.title +
          (s.labels.length > limit && !circular(s)
            ? ` (${Math.floor(i / limit) + 1}/${Math.ceil(s.labels.length / limit)})`
            : ''),
        spec: part
      })
      if (circular(s)) break
    }
  }
  out.push({ type: 'table', title: 'تقرير الأداء الوظيفي' })
  if (
    out[0]?.type === 'summary' &&
    r.cards.length <= 6 &&
    out[1]?.type === 'chart' &&
    !circular(out[1].spec)
  ) {
    out[0].preview = out[1].spec
    out[0].previewPart = out[1]
  }
  return out
}
const fontFamily = 'Tajawal, Arial, sans-serif'
async function renderChart(s) {
  const canvas = document.createElement('canvas')
  canvas.width = circular(s) ? 900 : 1500
  canvas.height = circular(s) ? 900 : 480
  let chart
  try {
    const options = s.options || {},
      isCircular = circular(s),
      n = s.labels.length
    const yScale = { ...options.scales?.y }
    delete yScale.min
    delete yScale.max
    delete yScale.suggestedMin
    delete yScale.suggestedMax
    const yTicks = { ...yScale.ticks }
    delete yTicks.stepSize
    delete yTicks.callback
    delete yTicks.count
    const isPercent = s.datasets.every(d => d.unit === '%' || String(d.label).includes('%'))
    const axisTicks = {
      ...yTicks,
      color: '#475569',
      font: { family: fontFamily, size: 22 },
      ...(isPercent
        ? { callback: v => `${v}%` }
        : s.datasets.every(d => d.data.every(v => v == null || Number.isInteger(v)))
          ? { precision: 0 }
          : {})
    }

    chart = new Chart(canvas, {
      type: s.type,
      data: {
        labels: s.labels,
        datasets: s.datasets.map((d, i) => ({
          ...d,
          borderColor: d.borderColor || COLORS[i % COLORS.length],
          backgroundColor: d.backgroundColor || COLORS[i % COLORS.length],
          borderWidth: d.borderWidth ?? (isCircular ? 2 : 2.5),
          pointRadius: d.pointRadius ?? (n > 20 ? 2 : 3),
          spanGaps: false
        }))
      },
      options: {
        ...options,
        responsive: false,
        maintainAspectRatio: false,
        animation: false,
        devicePixelRatio: 2,
        locale: 'ar',
        layout: { padding: 20 },
        plugins: {
          ...options.plugins,
          datalabels: { display: false },
          annotation: false,
          legend: {
            ...options.plugins?.legend,
            display: !isCircular && s.datasets.length > 1,
            position: 'bottom',
            rtl: true,
            labels: {
              ...options.plugins?.legend?.labels,
              color: '#334155',
              font: { family: fontFamily, size: 23 },
              padding: 22
            }
          },
          title: { display: false },
          tooltip: { enabled: false }
        },
        ...(isCircular
          ? { scales: {}, ...(s.type === 'doughnut' ? { cutout: options.cutout || '65%' } : {}) }
          : {
              scales: {
                ...options.scales,
                x: {
                  ...options.scales?.x,
                  ticks: {
                    ...options.scales?.x?.ticks,
                    autoSkip: true,
                    maxTicksLimit: 12,
                    maxRotation: 0,
                    color: '#475569',
                    font: { family: fontFamily, size: 21 }
                  },
                  grid: { display: false }
                },
                y: { ...yScale, beginAtZero: true, ticks: axisTicks, grid: { color: '#e2e8f0' } }
              }
            })
      }
    })
    chart.update('none')
    return { url: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }
  } finally {
    chart?.destroy()
    canvas.width = 0
    canvas.height = 0
  }
}
// Tables are built from the exact plotted values, never from the chart image.
function chartTable(spec) {
  const isCircular = circular(spec)
  const total = isCircular ? spec.datasets[0].data.reduce((sum, v) => sum + (v ?? 0), 0) : 0
  const canShare =
    isCircular &&
    spec.datasets[0].unit !== '%' &&
    !String(spec.datasets[0].label).includes('%') &&
    total > 0 &&
    spec.datasets[0].data.every(v => v == null || v >= 0)
  const headers = [
    spec.categoryLabel || (isCircular ? 'التصنيف' : 'التاريخ / التصنيف'),
    ...spec.datasets.map((d, i) => d.label || `المؤشر ${i + 1}`),
    ...(canShare ? ['النسبة من الإجمالي'] : [])
  ]
  const rows = spec.labels.map((label, i) => [
    label,
    ...spec.datasets.map(d => {
      const v = d.data[i]
      return v == null ? '—' : d.unit === '%' || String(d.label).includes('%') ? `${v}%` : String(v)
    }),
    ...(canShare
      ? [
          spec.datasets[0].data[i] == null
            ? '—'
            : `${((spec.datasets[0].data[i] / total) * 100).toFixed(2)}%`
        ]
      : [])
  ])
  if (spec.key === 'sources' && spec.sourceRows) {
    const matched = spec.labels.map(label => spec.sourceRows.find(x => text(x.name) === label))
    const same = field =>
      matched.every(
        (x, i) =>
          x &&
          number(x[field]) != null &&
          Math.abs(number(x[field]) - spec.datasets[0].data[i]) < 1e-8
      )
    if (spec.datasets.length === 1 && (same('count') || same('percent'))) {
      return {
        headers: ['المصدر', 'العدد', 'النسبة'],
        rows: matched.map(x => [x.name, display(x.count), pctLabel(x.percent)])
      }
    }
  }
  return { headers, rows }
}
const legendEntries = s =>
  s.labels.map((label, i) => ({
    label,
    color: colorAt(s.datasets[0], i),
    value: s.datasets[0].data[i]
  }))
const performanceLabel = v =>
  ({ average: 'متوسط', weak: 'ضعيف', good: 'جيد', excellent: 'ممتاز', strong: 'قوي' })[v] ||
  display(v)
const performanceColors = v =>
  ({
    ضعيف: [
      [254, 226, 226],
      [153, 27, 27]
    ],
    متوسط: [
      [254, 243, 199],
      [146, 64, 14]
    ],
    جيد: [
      [220, 252, 231],
      [22, 101, 52]
    ],
    ممتاز: [
      [220, 252, 231],
      [22, 101, 52]
    ],
    قوي: [
      [220, 252, 231],
      [22, 101, 52]
    ]
  })[v]
function tableData(r) {
  return r.employeeTable.map(row =>
    EMP.map(c =>
      c.kind === 'pct'
        ? pctLabel(row[c.key])
        : c.key === 'performance'
          ? performanceLabel(row[c.key])
          : display(row[c.key])
    )
  )
}
const reportTitle = 'تقرير الأداء والتحليلات'
const metaLine = r =>
  `تاريخ التصدير: ${text(r.meta.exportedAt)} | الفترة: ${text(r.meta.from)} إلى ${text(r.meta.to)}`
// Set report.pdfFontUrl to an existing, same-origin Arabic TTF asset (not WOFF2).
// If omitted/unavailable, the HTML fallback retains Arabic shaping and works without a font asset.
async function loadPdfFont(pdf, r) {
  if (!r.pdfFontUrl) return false
  try {
    const res = await fetch(r.pdfFontUrl)
    if (!res.ok) throw new Error(`Font HTTP ${res.status}`)
    const bytes = new Uint8Array(await res.arrayBuffer())
    let binary = ''
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
    if (
      bytes.length < 12 ||
      !(bytes[0] === 0 && bytes[1] === 1 && bytes[2] === 0 && bytes[3] === 0)
    )
      throw new Error('Expected a TrueType font')
    pdf.addFileToVFS('ReportArabic.ttf', btoa(binary))
    pdf.addFont('ReportArabic.ttf', 'ReportArabic', 'normal')
    pdf.setFont('ReportArabic', 'normal')
    return true
  } catch (e) {
    console.warn('Arabic PDF font unavailable; using HTML fallback.', e)
    return false
  }
}
function addImageFit(pdf, img, x, y, w, h) {
  const ratio = Math.min(w / img.width, h / img.height),
    iw = img.width * ratio,
    ih = img.height * ratio
  pdf.addImage(img.url, 'PNG', x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, 'FAST')
}
function nativeText(pdf, value, x, y, size = 10, color = [30, 41, 59], align = 'right') {
  pdf.setFont('ReportArabic', 'normal')
  pdf.setFontSize(size)
  pdf.setTextColor(...color)
  pdf.text(text(value), x, y, { align })
}
function nativeHeader(pdf, r, title) {
  nativeText(pdf, reportTitle, 285, 13, 17)
  nativeText(pdf, metaLine(r), 285, 20, 9, [71, 85, 105])
  pdf.setFillColor(37, 99, 235)
  pdf.rect(12, 8, 2, 18, 'F')
  const lines = pdf.splitTextToSize(text(r.meta.filters), 273)
  let y = 26
  for (const l of lines) {
    nativeText(pdf, l, 285, y, 9, [71, 85, 105])
    y += 4.5
  }
  pdf.setDrawColor(226, 232, 240)
  pdf.line(12, y, 285, y)
  nativeText(pdf, title, 285, y + 8, 13)
  return y + 13
}
async function nativePdf(pdf, r, parts) {
  let first = true
  for (const part of parts) {
    if (!first) pdf.addPage()
    first = false
    const y = nativeHeader(pdf, r, part.title),
      bottom = 191
    if (part.type === 'summary') {
      const cols = 3,
        w = 87,
        gap = 6,
        h = 25,
        perPage = Math.max(3, Math.floor((bottom - y) / (h + gap)) * cols)
      for (let i = 0; i < r.cards.length; i++) {
        if (i && i % perPage === 0) {
          pdf.addPage()
          nativeHeader(pdf, r, part.title)
        }
        const j = i % perPage,
          x = 285 - w - (j % cols) * (w + gap),
          cy = y + Math.floor(j / cols) * (h + gap),
          c = r.cards[i]
        pdf.setDrawColor(226, 232, 240)
        pdf.setFillColor(248, 250, 252)
        pdf.roundedRect(x, cy, w, h, 2, 2, 'FD')
        nativeText(pdf, c.label, x + w / 2, cy + 8, 10, [71, 85, 105], 'center')
        pdf.setFillColor(37, 99, 235)
        pdf.roundedRect(x + w - 2, cy + 3, 1.2, h - 6, 0.6, 0.6, 'F')
        nativeText(pdf, metricLabel(c), x + w / 2, cy + 19, 17, [37, 99, 235], 'center')
      }
      if (part.preview) {
        const cy = y + Math.ceil(r.cards.length / 3) * (h + gap)
        if (cy + 32 < bottom) {
          part.previewPart.tableOnly = true
          nativeText(pdf, part.preview.title, 285, cy + 5, 12)
          addImageFit(pdf, await renderChart(part.preview), 12, cy + 9, 273, bottom - cy - 9)
        }
      }
    } else if (part.type === 'chart') {
      const img = part.tableOnly ? null : await renderChart(part.spec)
      const data = chartTable(part.spec),
        side = circular(part.spec) && data.rows.length <= 18,
        imageHeight = side ? 112 : circular(part.spec) ? 80 : 58
      // Keep space for the first data rows; AutoTable continues on subsequent pages.
      const h = Math.min(imageHeight, Math.max(25, bottom - y - 25))
      if (img) addImageFit(pdf, img, 12, y, side ? 105 : 273, h)
      const tableY = part.tableOnly || side ? y : y + h + 5
      autoTable(pdf, {
        startY: tableY,
        head: [data.headers.slice().reverse()],
        body: data.rows.map(row => row.slice().reverse()),
        margin: { left: side ? 125 : 12, right: 12, top: y, bottom: 19 },
        showHead: 'everyPage',
        rowPageBreak: 'avoid',
        theme: 'grid',
        styles: {
          font: 'ReportArabic',
          fontStyle: 'normal',
          fontSize: 9,
          cellPadding: side ? 1.2 : 1.5,
          halign: 'right',
          valign: 'middle',
          overflow: 'linebreak',
          lineColor: [226, 232, 240],
          lineWidth: 0.15
        },
        headStyles: {
          font: 'ReportArabic',
          fontStyle: 'normal',
          fillColor: [31, 41, 55],
          textColor: [255, 255, 255]
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        willDrawPage: ({ pageNumber }) => {
          if (pageNumber > 1) nativeHeader(pdf, r, part.title + ' — البيانات (تابع)')
        },
        didDrawCell: ({ section, row, column, cell }) => {
          if (
            circular(part.spec) &&
            section === 'body' &&
            column.index === data.headers.length - 1
          ) {
            pdf.setFillColor(colorAt(part.spec.datasets[0], row.index))
            pdf.circle(cell.x + 2.5, cell.y + cell.height / 2, 1, 'F')
          }
        }
      })
    } else if (part.type === 'table') {
      if (!r.employeeTable.length) {
        nativeText(pdf, 'لا توجد بيانات', 148, y + 25, 13, [100, 116, 139], 'center')
        continue
      }
      // Reverse columns physically for RTL; the font and jsPDF Bidi engine handle cell text.
      const head = EMP.map(c => c.label).reverse(),
        body = tableData(r).map(row => row.reverse())
      autoTable(pdf, {
        startY: y,
        head: [head],
        body,
        margin: { left: 12, right: 12, top: y, bottom: 19 },
        showHead: 'everyPage',
        rowPageBreak: 'avoid',
        theme: 'grid',
        styles: {
          font: 'ReportArabic',
          fontStyle: 'normal',
          fontSize: 8,
          cellPadding: 2.3,
          halign: 'right',
          valign: 'middle',
          overflow: 'linebreak',
          lineColor: [226, 232, 240],
          lineWidth: 0.15,
          textColor: [30, 41, 59]
        },
        headStyles: {
          font: 'ReportArabic',
          fontStyle: 'normal',
          fillColor: [31, 41, 55],
          textColor: [255, 255, 255]
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: { 11: { cellWidth: 30 }, 4: { cellWidth: 29 } },
        didParseCell: ({ section, column, cell }) => {
          if (section === 'body' && column.index === 0) {
            const colors = performanceColors(cell.raw)
            if (colors) {
              cell.styles.fillColor = colors[0]
              cell.styles.textColor = colors[1]
            }
          }
        },
        willDrawPage: ({ pageNumber }) => {
          if (pageNumber > 1) nativeHeader(pdf, r, part.title)
        }
      })
    } else nativeText(pdf, 'لا توجد بيانات', 148, y + 25, 13, [100, 116, 139], 'center')
  }
}
// Arabic-safe fallback for projects which have not provided a TTF. Uses one canvas per page.
// Text in fallback PDFs is rasterized; pass pdfFontUrl for searchable native text.
function element(tag, value, css = '') {
  const e = document.createElement(tag)
  if (value != null) e.textContent = text(value)
  e.style.cssText = css
  return e
}
function htmlHeader(r, title) {
  const box = element(
    'header',
    null,
    'margin-bottom:20px;border-bottom:1px solid #e2e8f0;padding-bottom:12px'
  )
  box.append(
    element('h1', reportTitle, 'font-size:30px;margin:0 0 6px;color:#0f172a'),
    element('div', metaLine(r), 'font-size:16px;color:#475569'),
    element('div', r.meta.filters, 'font-size:16px;color:#475569;overflow-wrap:anywhere'),
    element('h2', title, 'font-size:24px;margin:12px 0 0')
  )
  return box
}
function htmlTable(headers = EMP.map(c => c.label)) {
  const t = element(
    'table',
    null,
    'width:100%;border-collapse:collapse;table-layout:fixed;font-size:16px;'
  )
  const head = element('thead'),
    tr = element('tr')
  headers.forEach((label, i) => {
    const th = element(
      'th',
      label,
      `padding:9px 5px;background:#1f2937;color:white;border:1px solid #cbd5e1;overflow-wrap:anywhere;${headers.length === 12 ? (i === 0 ? 'width:12%' : i === 7 ? 'width:11%' : '') : ''}`
    )
    tr.append(th)
  })
  head.append(tr)
  t.append(head, element('tbody'))
  return t
}
function htmlRow(row, i) {
  const tr = element('tr', null, `background:${i % 2 ? '#f8fafc' : '#fff'}`)
  row.forEach(v =>
    tr.append(
      element(
        'td',
        v,
        'padding:4px 6px;border:1px solid #e2e8f0;overflow-wrap:anywhere;text-align:center;vertical-align:middle'
      )
    )
  )
  return tr
}
async function fallbackPdf(pdf, r, parts) {
  const host = element(
    'div',
    null,
    `position:absolute;left:-20000px;top:0;width:1500px;min-height:965px;box-sizing:border-box;padding:28px;background:white;color:#1e293b;font-family:${fontFamily};direction:rtl;text-align:right;line-height:1.8;`
  )
  document.body.append(host)
  await document.fonts.load('16px Tajawal', 'العربية 123')
  await document.fonts.ready
  const limit = 965
  let first = true
  const reset = title => host.replaceChildren(htmlHeader(r, title))
  const capture = async () => {
    const c = await html2canvas(host, {
      scale: 2,
      backgroundColor: '#fff',
      windowWidth: 1550,
      logging: false
    })
    try {
      if (!first) pdf.addPage()
      first = false
      addImageFit(
        pdf,
        { url: c.toDataURL('image/png'), width: c.width, height: c.height },
        10,
        10,
        277,
        183
      )
    } finally {
      c.width = 0
      c.height = 0
    }
  }
  try {
    for (const part of parts) {
      reset(part.title)
      if (part.type === 'summary') {
        let grid = element(
          'div',
          null,
          'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px'
        )
        host.append(grid)
        for (const c of r.cards) {
          const card = element(
            'div',
            null,
            'border:1px solid #e2e8f0;background:#f8fafc;border-radius:12px;padding:14px;text-align:center'
          )
          card.append(
            element('div', c.label, 'font-size:21px;color:#475569'),
            element('strong', metricLabel(c), 'display:block;font-size:34px;margin-top:8px')
          )
          grid.append(card)
          if (host.scrollHeight > limit && grid.children.length > 1) {
            card.remove()
            await capture()
            reset(part.title)
            grid = element(
              'div',
              null,
              'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px'
            )
            host.append(grid)
            grid.append(card)
          }
        }
        if (part.preview) {
          const img = await renderChart(part.preview)
          const preview = element('img', null, 'display:block;width:100%;height:auto')
          preview.src = img.url
          await preview.decode()
          const block = element('div')
          block.append(
            element('h2', part.preview.title, 'font-size:23px;margin:12px 0 4px'),
            preview
          )
          host.append(block)
          if (host.scrollHeight > limit) {
            block.remove()
            await capture()
            reset(part.preview.title)
            host.append(block)
          }
        }
        await capture()
      } else if (part.type === 'chart') {
        const img = part.tableOnly ? null : await renderChart(part.spec),
          data = chartTable(part.spec)
        const side = circular(part.spec) && data.rows.length <= 18
        const image = element(
          'img',
          null,
          side
            ? 'display:block;width:36%;height:auto;aspect-ratio:1/1;flex-shrink:0'
            : 'display:block;width:100%;height:auto;margin-bottom:12px'
        )
        if (img) {
          image.src = img.url
          await image.decode()
        }
        const layout = element(
          'div',
          null,
          side ? 'display:flex;align-items:flex-start;gap:20px;flex-direction:row-reverse' : ''
        )
        host.append(layout)
        if (img) layout.append(image)
        let t = htmlTable(data.headers)
        if (side) t.style.width = '60%'
        layout.append(t)
        for (let i = 0; i < data.rows.length; i++) {
          const row = htmlRow(data.rows[i], i)
          if (circular(part.spec)) {
            const sw = element(
              'span',
              null,
              `display:inline-block;width:12px;height:12px;margin-left:8px;background:${colorAt(part.spec.datasets[0], i)}`
            )
            row.cells[0].prepend(sw)
          }
          t.tBodies[0].append(row)
          if (host.scrollHeight > limit) {
            row.remove()
            if (t.tBodies[0].rows.length || host.contains(image)) {
              if (!t.tBodies[0].rows.length) t.remove()
              await capture()
              reset(part.title + ' — البيانات (تابع)')
              t = htmlTable(data.headers)
              host.append(t)
              t.tBodies[0].append(row)
            } else {
              t.tBodies[0].append(row)
            }
          }
        }
        await capture()
      } else if (part.type === 'table') {
        let t = htmlTable()
        host.append(t)
        const rows = tableData(r)
        if (!rows.length) {
          host.append(
            element('p', 'لا توجد بيانات', 'text-align:center;padding:40px;font-size:22px')
          )
          await capture()
          continue
        }
        for (let i = 0; i < rows.length; i++) {
          const row = htmlRow(rows[i], i)
          const colors = performanceColors(rows[i][11])
          if (colors) {
            row.cells[11].style.background = `rgb(${colors[0].join(',')})`
            row.cells[11].style.color = `rgb(${colors[1].join(',')})`
          }
          t.tBodies[0].append(row)
          if (host.scrollHeight > limit && t.tBodies[0].rows.length > 1) {
            row.remove()
            await capture()
            reset(part.title)
            t = htmlTable()
            host.append(t)
            t.tBodies[0].append(row)
          }
        }
        await capture()
      } else {
        host.append(
          element(
            'p',
            'لا توجد بيانات',
            'text-align:center;padding:50px;font-size:22px;color:#64748b'
          )
        )
        await capture()
      }
    }
  } finally {
    host.remove()
  }
}
export async function exportReportsPdf(report) {
  const r = normalize(report),
    specs = chartSpecs(r),
    parts = sections(r, specs)
  await document.fonts?.ready
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  const native = await loadPdfFont(pdf, r)
  if (!native && r.requireNativePdf)
    throw new Error('Arabic TTF font is required for searchable PDF. Set report.pdfFontUrl.')
  if (native) await nativePdf(pdf, r, parts)
  else await fallbackPdf(pdf, r, parts)
  const pages = pdf.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    pdf.setTextColor(71, 85, 105)
    pdf.text(`${i} / ${pages}`, 148.5, 202, { align: 'center' })
  }
  return pdf.output('blob')
}
