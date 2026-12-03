/* ------------------------------------------------------------------ */
/* Imagen compartible de cotización (canvas · estilo Maison Dorée)     */
/* ------------------------------------------------------------------ */

export interface QuotationImageItem {
  name: string
  description?: string
  quantity: number
  unitPrice: number
}

export interface QuotationImageInput {
  folio: string
  clientName?: string | null
  date?: string
  validUntil?: string
  items: QuotationImageItem[]
  subtotal: number
  discount: number
  ivaRate: number
  iva: number
  total: number
  notes?: string
}

const IMG_W = 1080

const GOLD_LIGHT = '#E8C97C'
const GOLD = '#C9A961'
const GOLD_DARK = '#9C7B3F'
const CREAM = '#F3EBDD'
const MUTED = '#B3A389'
const SERIF = "Georgia, 'Times New Roman', serif"

/* Máximo de conceptos en la imagen; el PDF completo los incluye todos */
const MAX_ITEMS = 7

function goldGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, GOLD_LIGHT)
  g.addColorStop(0.5, GOLD)
  g.addColorStop(1, GOLD_DARK)
  return g
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string | CanvasGradient) {
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx + r, cy)
  ctx.lineTo(cx, cy + r)
  ctx.lineTo(cx - r, cy)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}

/** Left-aligned text with letter spacing. */
function drawSpacedTextLeft(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
) {
  ctx.textAlign = 'left'
  let cx = x
  for (const c of Array.from(text)) {
    ctx.fillText(c, cx, y)
    cx += ctx.measureText(c).width + spacing
  }
}

/** Centered text with letter spacing. */
function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  spacing: number,
): number {
  const chars = Array.from(text)
  const widths = chars.map((c) => ctx.measureText(c).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1)
  let x = cx - total / 2
  ctx.textAlign = 'left'
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y)
    x += widths[i] + spacing
  })
  return total
}

/** Reduce font size until the text fits maxWidth. Sets ctx.font accordingly. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: string,
  baseSize: number,
  maxWidth: number,
  minSize = 28,
) {
  let size = baseSize
  ctx.font = `${weight} ${size}px ${SERIF}`
  while (ctx.measureText(text).width > maxWidth && size > minSize) {
    size -= 2
    ctx.font = `${weight} ${size}px ${SERIF}`
  }
  return size
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = (text || '').trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      if (lines.length >= maxLines) return lines
      line = w
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines.slice(0, maxLines)
}

function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number, cx: number) {
  ctx.fillStyle = '#171210'
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(cx, 140, 40, cx, 140, 720)
  glow.addColorStop(0, 'rgba(201, 169, 97, 0.15)')
  glow.addColorStop(1, 'rgba(201, 169, 97, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, 760)
  const bottomGlow = ctx.createRadialGradient(cx, H, 100, cx, H, 600)
  bottomGlow.addColorStop(0, 'rgba(201, 169, 97, 0.06)')
  bottomGlow.addColorStop(1, 'rgba(201, 169, 97, 0)')
  ctx.fillStyle = bottomGlow
  ctx.fillRect(0, H - 500, W, 500)
}

function fmtMoney(n: number) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0)
}

function fmtDate(d?: string) {
  if (!d) return '—'
  try {
    return new Date(d + 'T00:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch {
    return d
  }
}

interface ItemRow {
  nameLines: string[]
  qty: string
  amount: string
}

/**
 * Dibuja la cotización como tarjeta vertical (1080 px de ancho, altura
 * dinámica según el número de conceptos) lista para compartir como PNG.
 */
export function drawQuotationImage(
  canvas: HTMLCanvasElement,
  data: QuotationImageInput,
  businessName: string,
  tagline?: string,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const W = IMG_W
  const cx = W / 2

  const cardX = 84
  const cardW = W - cardX * 2
  const padX = 52
  const innerX = cardX + padX
  const innerW = cardW - padX * 2

  const client = data.clientName && data.clientName !== '—' ? data.clientName.trim() : ''
  const items = (data.items || []).slice(0, MAX_ITEMS)
  const hidden = Math.max(0, (data.items || []).length - MAX_ITEMS)

  /* ---------- medición (antes de fijar el tamaño del canvas) ---------- */

  // Cliente
  ctx.font = `bold 42px ${SERIF}`
  let clientLines: string[] = [client || 'Cliente General']
  if (ctx.measureText(clientLines[0]).width > innerW) {
    ctx.font = `bold 34px ${SERIF}`
    const wrapped = wrapLines(ctx, clientLines[0], innerW, 2)
    if (wrapped.length) clientLines = wrapped
  }
  const clientLineH = 46

  // Conceptos
  const priceColW = 290
  const itemNameW = innerW - priceColW - 24
  const rows: ItemRow[] = items.map((it) => {
    ctx.font = `600 28px ${SERIF}`
    let nameLines = wrapLines(ctx, (it.name || '').trim() || '—', itemNameW, 2)
    if (!nameLines.length) nameLines = ['—']
    return {
      nameLines,
      qty: `${it.quantity || 0} × ${fmtMoney(it.unitPrice || 0)}`,
      amount: fmtMoney((it.quantity || 0) * (it.unitPrice || 0)),
    }
  })

  // Notas
  ctx.font = `italic 26px ${SERIF}`
  const notesLines = (data.notes || '').trim() ? wrapLines(ctx, (data.notes || '').trim(), innerW - 72, 3) : []

  // Totales
  const totalRows: { label: string; value: string }[] = [{ label: 'Subtotal', value: fmtMoney(data.subtotal) }]
  if (data.discount > 0) totalRows.push({ label: 'Descuento', value: `-${fmtMoney(data.discount)}` })
  if (data.iva > 0) totalRows.push({ label: `IVA (${Math.round((data.ivaRate || 0) * 100)}%)`, value: fmtMoney(data.iva) })

  /* ---------- cálculo de posiciones ---------- */

  const cardTop = 462

  // Sección de meta (cliente + fechas)
  const metaStart = cardTop + 56
  const clientBaseline0 = metaStart + 34 + 36
  const metaDividerY = metaStart + 34 + clientLines.length * clientLineH + 26
  const dateLabelY = metaDividerY + 30 + 20
  const dateValueY = dateLabelY + 38
  const metaEnd = dateValueY + 24

  // Conceptos
  const itemsStart = metaEnd + 40
  let iy = itemsStart
  const rowHeights: number[] = rows.map((r) => r.nameLines.length * 36 + 30 + 42)
  rowHeights.forEach((h) => (iy += h))
  if (hidden > 0) iy += 44
  if (rows.length === 0) iy += 70
  const itemsEnd = iy

  // Totales
  const totalsY = itemsEnd + 12
  const totalsH = 40 + totalRows.length * 42 + 16 + 66 + 36
  const totalsEnd = totalsY + totalsH

  // Notas
  const notesH = notesLines.length ? 46 + notesLines.length * 36 + 24 : 0
  const notesY = notesLines.length ? totalsEnd + 34 : totalsEnd
  const contentBottom = notesLines.length ? notesY + notesH : totalsEnd

  const cardH = contentBottom - cardTop + 48

  const footY = cardTop + cardH + 58
  const H = footY + (tagline ? 132 : 108)

  canvas.width = W
  canvas.height = H

  /* ---------- dibujo ---------- */

  drawBackground(ctx, W, H, cx)

  const name = (businessName || 'Maison Dorée').trim()
  const nameText = name.toUpperCase()

  // Ornamento + nombre del negocio
  drawDiamond(ctx, cx, 132, 9, goldGradient(ctx, cx - 9, 123, cx + 9, 141))
  fitFont(ctx, nameText, 'bold', 62, W - 180, 40)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = goldGradient(ctx, 200, 190, W - 200, 230)
  drawSpacedText(ctx, nameText, cx, 232, 7)

  // Divisor bajo el nombre
  const divY = 282
  const divW = 300
  const lineGrad = ctx.createLinearGradient(cx - divW / 2, 0, cx + divW / 2, 0)
  lineGrad.addColorStop(0, 'rgba(201,169,97,0)')
  lineGrad.addColorStop(0.5, GOLD)
  lineGrad.addColorStop(1, 'rgba(201,169,97,0)')
  ctx.strokeStyle = lineGrad
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx - divW / 2, divY)
  ctx.lineTo(cx + divW / 2, divY)
  ctx.stroke()
  drawDiamond(ctx, cx, divY, 5, GOLD_LIGHT)

  // Título de sección + folio
  ctx.fillStyle = CREAM
  ctx.font = `600 27px ${SERIF}`
  drawSpacedText(ctx, 'COTIZACIÓN', cx, 372, 11)
  ctx.fillStyle = GOLD
  ctx.font = `600 30px ${SERIF}`
  drawSpacedText(ctx, `FOLIO ${data.folio}`, cx, 418, 6)

  // Tarjeta contenedora
  roundRectPath(ctx, cardX, cardTop, cardW, cardH, 22)
  const cardFill = ctx.createLinearGradient(0, cardTop, 0, cardTop + cardH)
  cardFill.addColorStop(0, 'rgba(46, 37, 28, 0.95)')
  cardFill.addColorStop(1, 'rgba(30, 24, 18, 0.95)')
  ctx.fillStyle = cardFill
  ctx.fill()
  ctx.strokeStyle = goldGradient(ctx, cardX, cardTop, cardX + cardW, cardTop + cardH)
  ctx.lineWidth = 2
  ctx.stroke()
  roundRectPath(ctx, cardX + 7, cardTop + 7, cardW - 14, cardH - 14, 16)
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.25)'
  ctx.lineWidth = 1
  ctx.stroke()

  // --- Cliente ---
  ctx.fillStyle = GOLD
  ctx.font = `600 21px ${SERIF}`
  drawSpacedTextLeft(ctx, 'CLIENTE', innerX, metaStart + 20, 6)
  const clientSize = clientLines.length > 1 ? 34 : fitFont(ctx, clientLines[0], 'bold', 42, innerW, 30)
  ctx.fillStyle = CREAM
  ctx.font = `bold ${clientSize}px ${SERIF}`
  clientLines.forEach((ln, i) => ctx.fillText(ln, innerX, clientBaseline0 + i * clientLineH))

  // Divisor meta
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.22)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(innerX, metaDividerY)
  ctx.lineTo(innerX + innerW, metaDividerY)
  ctx.stroke()

  // --- Fechas (dos columnas) ---
  const col2X = innerX + innerW / 2 + 20
  ctx.fillStyle = GOLD
  ctx.font = `600 21px ${SERIF}`
  drawSpacedTextLeft(ctx, 'EMISIÓN', innerX, dateLabelY, 6)
  drawSpacedTextLeft(ctx, 'VIGENCIA', col2X, dateLabelY, 6)
  ctx.fillStyle = CREAM
  ctx.font = `30px ${SERIF}`
  ctx.fillText(fmtDate(data.date), innerX, dateValueY)
  ctx.fillText(fmtDate(data.validUntil), col2X, dateValueY)

  // --- Conceptos ---
  if (rows.length === 0) {
    ctx.fillStyle = MUTED
    ctx.font = `italic 28px ${SERIF}`
    ctx.textAlign = 'center'
    ctx.fillText('Sin conceptos registrados', cx, itemsStart + 44)
    ctx.textAlign = 'left'
  } else {
    let ry = itemsStart
    rows.forEach((r, idx) => {
      // Nombre (hasta 2 líneas)
      ctx.fillStyle = CREAM
      ctx.font = `600 28px ${SERIF}`
      r.nameLines.forEach((ln, i) => ctx.fillText(ln, innerX, ry + 28 + i * 36))
      // Cantidad × precio unitario
      ctx.fillStyle = MUTED
      ctx.font = `22px ${SERIF}`
      ctx.fillText(r.qty, innerX, ry + 28 + r.nameLines.length * 36 + 6)
      // Importe (derecha)
      ctx.fillStyle = GOLD_LIGHT
      ctx.font = `bold 30px ${SERIF}`
      ctx.textAlign = 'right'
      ctx.fillText(r.amount, innerX + innerW, ry + 34)
      ctx.textAlign = 'left'
      // Divisor entre conceptos
      if (idx < rows.length - 1) {
        ctx.strokeStyle = 'rgba(201, 169, 97, 0.18)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(innerX, ry + rowHeights[idx] - 24)
        ctx.lineTo(innerX + innerW, ry + rowHeights[idx] - 24)
        ctx.stroke()
      }
      ry += rowHeights[idx]
    })
    if (hidden > 0) {
      ctx.fillStyle = MUTED
      ctx.font = `italic 24px ${SERIF}`
      ctx.textAlign = 'center'
      ctx.fillText(`+ ${hidden} concepto${hidden === 1 ? '' : 's'} más · consulta el PDF completo`, cx, iy - 22)
      ctx.textAlign = 'left'
    }
  }

  // --- Totales ---
  roundRectPath(ctx, innerX, totalsY, innerW, totalsH, 14)
  ctx.fillStyle = 'rgba(201, 169, 97, 0.07)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.3)'
  ctx.lineWidth = 1
  ctx.stroke()

  let ty = totalsY + 40
  totalRows.forEach((r) => {
    ctx.fillStyle = CREAM
    ctx.font = `26px ${SERIF}`
    ctx.fillText(r.label, innerX + 24, ty + 6)
    ctx.textAlign = 'right'
    ctx.fillText(r.value, innerX + innerW - 24, ty + 6)
    ctx.textAlign = 'left'
    ty += 42
  })

  const totalsDividerY = ty - 26
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.35)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(innerX + 24, totalsDividerY)
  ctx.lineTo(innerX + innerW - 24, totalsDividerY)
  ctx.stroke()

  ctx.fillStyle = GOLD
  ctx.font = `600 30px ${SERIF}`
  drawSpacedTextLeft(ctx, 'TOTAL', innerX + 24, totalsDividerY + 52, 6)
  ctx.fillStyle = GOLD_LIGHT
  ctx.font = `bold 46px ${SERIF}`
  ctx.textAlign = 'right'
  ctx.fillText(fmtMoney(data.total), innerX + innerW - 24, totalsDividerY + 58)
  ctx.textAlign = 'left'

  // --- Notas ---
  if (notesLines.length) {
    roundRectPath(ctx, innerX, notesY, innerW, notesH, 14)
    ctx.fillStyle = 'rgba(201, 169, 97, 0.07)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(201, 169, 97, 0.3)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = goldGradient(ctx, innerX, notesY, innerX, notesY + notesH)
    ctx.fillRect(innerX, notesY + 12, 4, notesH - 24)
    ctx.fillStyle = GOLD
    ctx.font = `600 19px ${SERIF}`
    drawSpacedTextLeft(ctx, 'NOTAS', innerX + 36, notesY + 36, 5)
    ctx.fillStyle = '#D8C8AC'
    ctx.font = `italic 26px ${SERIF}`
    notesLines.forEach((ln, i) => ctx.fillText(ln, innerX + 36, notesY + 78 + i * 36))
  }

  /* ---------- pie de página ---------- */
  drawDiamond(ctx, cx, footY, 5, GOLD)
  ctx.fillStyle = MUTED
  ctx.font = `600 20px ${SERIF}`
  drawSpacedText(ctx, nameText, cx, footY + 44, 6)
  if (tagline) {
    ctx.fillStyle = 'rgba(179, 163, 137, 0.85)'
    ctx.font = `italic 19px ${SERIF}`
    ctx.textAlign = 'center'
    ctx.fillText(tagline, cx, footY + 80)
    ctx.textAlign = 'left'
  }
}
