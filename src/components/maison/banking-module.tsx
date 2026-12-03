'use client'

import { useState, useEffect, useRef } from 'react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Landmark, Save, Download, Share2, Check, Image as ImageIcon,
} from 'lucide-react'
import { toast } from 'sonner'

interface BankingFields {
  name: string
  accountHolder: string
  clabe: string
  accountNumber: string
  cardNumber: string
  notes: string
}

const EMPTY_FIELDS: BankingFields = {
  name: '',
  accountHolder: '',
  clabe: '',
  accountNumber: '',
  cardNumber: '',
  notes: '',
}

/* ---------- helpers ---------- */

function digitsOnly(s: string) {
  return (s || '').replace(/\D/g, '')
}

function formatClabe(clabe: string) {
  return digitsOnly(clabe).replace(/(.{4})/g, '$1 ').trim()
}

function formatCardNumber(card: string) {
  return digitsOnly(card).replace(/(.{4})/g, '$1 ').trim()
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/* ---------- canvas image generation ---------- */

const IMG_W = 1080
const IMG_H = 1350

const GOLD_LIGHT = '#E8C97C'
const GOLD = '#C9A961'
const GOLD_DARK = '#9C7B3F'
const CREAM = '#F3EBDD'
const MUTED = '#B3A389'
const SERIF = "Georgia, 'Times New Roman', serif"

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

/** Left-aligned text with letter spacing (for labels inside the card). */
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

/** Centered text with letter spacing (manual, widely supported). */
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

function drawHeader(ctx: CanvasRenderingContext2D, W: number, cx: number, businessName: string) {
  /* Top ornament + business name */
  const name = (businessName || 'Maison Dorée').trim()
  const nameText = name.toUpperCase()
  drawDiamond(ctx, cx, 132, 9, goldGradient(ctx, cx - 9, 123, cx + 9, 141))
  fitFont(ctx, nameText, 'bold', 62, W - 180, 40)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = goldGradient(ctx, 200, 190, W - 200, 230)
  drawSpacedText(ctx, nameText, cx, 232, 7)

  /* Divider under name */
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

  /* Section title */
  ctx.fillStyle = CREAM
  ctx.font = `600 27px ${SERIF}`
  drawSpacedText(ctx, 'DATOS BANCARIOS', cx, 372, 11)
}

export function drawBankImage(
  canvas: HTMLCanvasElement,
  businessName: string,
  fields: BankingFields,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const W = IMG_W
  const cx = W / 2

  /* Data rows (computed first so the canvas height can adapt) */
  const rows: { label: string; value: string; big?: boolean }[] = [
    { label: 'BANCO', value: (fields.name || '').trim() },
    { label: 'TITULAR DE LA CUENTA', value: (fields.accountHolder || '').trim() },
    { label: 'CLABE INTERBANCARIA', value: formatClabe(fields.clabe), big: true },
    { label: 'NÚMERO DE CUENTA', value: (fields.accountNumber || '').trim(), big: true },
    { label: 'TARJETA', value: formatCardNumber(fields.cardNumber), big: true },
  ].filter((r) => r.value)

  const cardX = 84
  const cardW = W - cardX * 2
  const padX = 56
  const labelH = 34
  const valueH = 64
  const rowGap = 36
  const padTop = 58
  const padBottom = 46

  if (rows.length === 0) {
    canvas.width = IMG_W
    canvas.height = IMG_H
    drawBackground(ctx, W, IMG_H, cx)
    drawHeader(ctx, W, cx, businessName)
    /* Empty state */
    const cardY = 430
    const cardH = 220
    roundRectPath(ctx, cardX, cardY, cardW, cardH, 22)
    ctx.fillStyle = 'rgba(201, 169, 97, 0.05)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(201, 169, 97, 0.45)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = MUTED
    ctx.font = `italic 30px ${SERIF}`
    ctx.textAlign = 'center'
    ctx.fillText('Completa el formulario para generar', cx, cardY + 100)
    ctx.fillText('tu imagen de datos bancarios', cx, cardY + 142)
    ctx.textAlign = 'left'
    return
  }

  const cardY = 420
  const cardH = padTop + rows.length * (labelH + valueH + rowGap) - rowGap + padBottom
  const cardInnerW = cardW - padX * 2

  /* Pre-measure the notes so the total height is known up front */
  const notes = (fields.notes || '').trim()
  ctx.font = `26px ${SERIF}`
  const notesLines = notes ? wrapLines(ctx, notes, cardW - 144, 3) : []
  const notesH = notesLines.length ? 46 + notesLines.length * 36 + 24 : 0
  const contentBottom = cardY + cardH + (notesH ? 34 + notesH : 0)
  /* Dynamic height: keeps the footer visible and well padded */
  const H = Math.max(IMG_H, contentBottom + 132)
  canvas.width = IMG_W
  canvas.height = H

  /* Background + header */
  drawBackground(ctx, W, H, cx)
  drawHeader(ctx, W, cx, businessName)

  const name = (businessName || 'Maison Dorée').trim()
  const nameText = name.toUpperCase()

  /* Card container */
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 22)
  const cardFill = ctx.createLinearGradient(0, cardY, 0, cardY + cardH)
  cardFill.addColorStop(0, 'rgba(46, 37, 28, 0.95)')
  cardFill.addColorStop(1, 'rgba(30, 24, 18, 0.95)')
  ctx.fillStyle = cardFill
  ctx.fill()
  ctx.strokeStyle = goldGradient(ctx, cardX, cardY, cardX + cardW, cardY + cardH)
  ctx.lineWidth = 2
  ctx.stroke()
  /* Inner subtle line */
  roundRectPath(ctx, cardX + 7, cardY + 7, cardW - 14, cardH - 14, 16)
  ctx.strokeStyle = 'rgba(201, 169, 97, 0.25)'
  ctx.lineWidth = 1
  ctx.stroke()

  let y = cardY + padTop
  rows.forEach((row, idx) => {
    /* Label */
    ctx.fillStyle = GOLD
    ctx.font = `600 21px ${SERIF}`
    drawSpacedTextLeft(ctx, row.label, cardX + padX, y + 20, 6)
    /* Value */
    y += labelH
    const value = row.value
    fitFont(ctx, value, 'bold', row.big ? 46 : 38, cardInnerW)
    ctx.fillStyle = row.big ? GOLD_LIGHT : CREAM
    ctx.fillText(value, cardX + padX, y + 38)
    y += valueH
    /* Divider between rows (with breathing room under descenders) */
    if (idx < rows.length - 1) {
      ctx.strokeStyle = 'rgba(201, 169, 97, 0.22)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(cardX + padX, y - rowGap / 2 + 8)
      ctx.lineTo(cardX + cardW - padX, y - rowGap / 2 + 8)
      ctx.stroke()
    }
    y += rowGap
  })

  /* Notes */
  const cursorBottom = contentBottom
  if (notesLines.length) {
    {
      const nY = cursorBottom - notesH
      const nH = notesH
      roundRectPath(ctx, cardX, nY, cardW, nH, 14)
      ctx.fillStyle = 'rgba(201, 169, 97, 0.07)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(201, 169, 97, 0.3)'
      ctx.lineWidth = 1
      ctx.stroke()
      /* Left accent bar */
      ctx.fillStyle = goldGradient(ctx, cardX, nY, cardX, nY + nH)
      ctx.fillRect(cardX, nY + 12, 4, nH - 24)
      ctx.fillStyle = GOLD
      ctx.font = `600 19px ${SERIF}`
      drawSpacedTextLeft(ctx, 'NOTAS DE PAGO', cardX + 36, nY + 36, 5)
      ctx.fillStyle = '#D8C8AC'
      ctx.font = `italic 26px ${SERIF}`
      notesLines.forEach((ln, i) => ctx.fillText(ln, cardX + 36, nY + 78 + i * 36))
    }
  }

  /* Footer (always visible thanks to the dynamic height) */
  const footY = cursorBottom + 58
  drawDiamond(ctx, cx, footY, 5, GOLD)
  ctx.fillStyle = MUTED
  ctx.font = `600 20px ${SERIF}`
  drawSpacedText(ctx, nameText, cx, footY + 44, 6)
}

/* ---------- component ---------- */

export function BankingModule() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [businessName, setBusinessName] = useState('')
  const [fields, setFields] = useState<BankingFields>({ ...EMPTY_FIELDS })
  const [savedSnapshot, setSavedSnapshot] = useState('')
  const [canShareFiles, setCanShareFiles] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  async function load() {
    setLoading(true)
    try {
      const [r, s] = await Promise.all([
        fetch('/api/banking').then((x) => x.json()),
        fetch('/api/settings').then((x) => x.json()),
      ])
      if (r.error) throw new Error(r.error)
      const f: BankingFields = {
        name: r.fields?.name || '',
        accountHolder: r.fields?.accountHolder || '',
        clabe: r.fields?.clabe || '',
        accountNumber: r.fields?.accountNumber || '',
        cardNumber: r.fields?.cardNumber || '',
        notes: r.fields?.notes || '',
      }
      setFields(f)
      setSavedSnapshot(JSON.stringify(f))
      setBusinessName(s?.settings?.business_name || '')
    } catch (e: any) {
      toast.error('Error al cargar datos bancarios: ' + e.message)
    } finally {
      setLoading(false)
    }
  }

  useState(() => { load() })

  useEffect(() => {
    setCanShareFiles(
      typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function'
    )
  }, [])

  /* Live preview: redraw whenever data changes */
  useEffect(() => {
    if (loading) return
    const canvas = canvasRef.current
    if (canvas) drawBankImage(canvas, businessName, fields)
  }, [fields, businessName, loading])

  async function save() {
    setSaving(true)
    try {
      const r = await fetch('/api/banking', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields }),
      })
      const d = await r.json()
      if (!r.ok || d.error) throw new Error(d.error || 'Error al guardar')
      setSavedSnapshot(JSON.stringify(fields))
      toast.success('Datos bancarios guardados')
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  const hasAnyData = !!(fields.name || fields.accountHolder || fields.clabe || fields.accountNumber || fields.cardNumber)
  const dirty = JSON.stringify(fields) !== savedSnapshot

  function imageFilename() {
    const base = slugify(businessName || 'maison-doree') || 'maison-doree'
    return `datos-bancarios-${base}.png`
  }

  function downloadImage() {
    if (!hasAnyData) {
      toast.error('Completa al menos un dato (banco, titular, CLABE, cuenta o tarjeta) para generar la imagen')
      return
    }
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error('No se pudo generar la imagen')
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = imageFilename()
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      toast.success('Imagen descargada · Ya puedes enviarla por WhatsApp o correo')
    }, 'image/png')
  }

  async function shareImage() {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!hasAnyData) {
      toast.error('Completa al menos un dato para generar la imagen')
      return
    }
    try {
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
      if (!blob) throw new Error('No se pudo generar la imagen')
      const file = new File([blob], imageFilename(), { type: 'image/png' })
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Datos bancarios' })
      } else {
        toast.info('Tu navegador no permite compartir imágenes directo. Descárgala y adjúntala en WhatsApp.')
      }
    } catch (e: any) {
      if (e?.name !== 'AbortError') toast.error(e.message || 'No se pudo compartir')
    }
  }

  if (loading) {
    return <Card className="p-8 text-center text-muted-foreground">Cargando...</Card>
  }

  return (
    <div className="space-y-4 max-w-4xl">
      {/* Generated image card */}
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b px-5 py-4 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full gold-gradient-bg flex items-center justify-center shadow-sm">
              <Landmark className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-serif-display text-xl leading-tight">Datos Bancarios</h3>
              <p className="text-xs text-muted-foreground">
                Configura tus datos y descarga la imagen para compartir con clientes
              </p>
            </div>
          </div>
          <Badge variant={hasAnyData ? 'default' : 'secondary'} className={hasAnyData ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100' : ''}>
            {hasAnyData ? <><Check className="h-3 w-3 mr-1" /> Configurado</> : 'Sin configurar'}
          </Badge>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,340px)_1fr] gap-5 items-start">
            {/* Preview */}
            <div className="mx-auto w-full max-w-[340px]">
              <div className="rounded-xl overflow-hidden border gold-border shadow-sm bg-secondary/30">
                <canvas
                  ref={canvasRef}
                  width={IMG_W}
                  height={IMG_H}
                  className="w-full h-auto block"
                  aria-label="Vista previa de la imagen de datos bancarios"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                Vista previa en vivo — se actualiza al escribir
              </p>
            </div>

            {/* Actions + explanation */}
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Generamos por ti una imagen elegante con tus datos de cobro, lista para enviar por
                WhatsApp, correo o imprimir. Se crea automáticamente con la información del
                formulario — no necesitas subir nada.
              </p>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={downloadImage}
                  className="gold-gradient-bg text-white hover:opacity-90 h-11"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Descargar imagen (PNG)
                </Button>
                {canShareFiles && (
                  <Button variant="outline" onClick={shareImage} className="h-11">
                    <Share2 className="h-4 w-4 mr-2" />
                    Compartir imagen
                  </Button>
                )}
              </div>
              <ul className="text-xs text-muted-foreground space-y-1.5">
                <li>· Formato vertical 1080 × 1350 px, ideal para WhatsApp e Instagram.</li>
                <li>· La tarjeta se incluye completa para que tus clientes puedan pagar.</li>
                <li>· La imagen usa los datos actuales del formulario (guardar no es obligatorio para descargar).</li>
              </ul>
            </div>
          </div>
        </div>
      </Card>

      {/* Fields card */}
      <Card className="p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <h3 className="font-serif-display text-lg flex items-center gap-2">
            <Landmark className="h-4 w-4 text-primary" />
            Información de la cuenta
          </h3>
          {dirty && (
            <span className="text-xs text-amber-600">Cambios sin guardar</span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label>Banco</Label>
            <Input
              placeholder="Ej. BBVA, Banorte, Santander..."
              value={fields.name}
              onChange={(e) => setFields({ ...fields, name: e.target.value })}
            />
          </div>
          <div>
            <Label>Titular de la cuenta</Label>
            <Input
              placeholder="Ej. Maison Dorée SA de CV"
              value={fields.accountHolder}
              onChange={(e) => setFields({ ...fields, accountHolder: e.target.value })}
            />
          </div>
          <div>
            <Label>CLABE interbancaria</Label>
            <Input
              placeholder="18 dígitos"
              inputMode="numeric"
              maxLength={18}
              value={fields.clabe}
              onChange={(e) => setFields({ ...fields, clabe: e.target.value.replace(/\D/g, '') })}
            />
            {fields.clabe && fields.clabe.length !== 18 && (
              <p className="text-xs text-amber-600 mt-1">La CLABE debe tener 18 dígitos ({fields.clabe.length}/18)</p>
            )}
          </div>
          <div>
            <Label>Número de cuenta</Label>
            <Input
              placeholder="Número de cuenta"
              value={fields.accountNumber}
              onChange={(e) => setFields({ ...fields, accountNumber: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Label>Tarjeta (débito / crédito)</Label>
            <Input
              placeholder="16 dígitos"
              inputMode="numeric"
              maxLength={16}
              value={fields.cardNumber}
              onChange={(e) => setFields({ ...fields, cardNumber: e.target.value.replace(/\D/g, '') })}
            />
            {fields.cardNumber && (
              <p className="text-xs text-muted-foreground mt-1">
                En la imagen se muestra como: {formatCardNumber(fields.cardNumber)}
              </p>
            )}
          </div>
          <div className="md:col-span-2">
            <Label>Notas / instrucciones de pago</Label>
            <Textarea
              rows={3}
              placeholder="Ej. Transferencias al correo X · Depósitos en ventanilla · Coobro con asesor..."
              value={fields.notes}
              onChange={(e) => setFields({ ...fields, notes: e.target.value })}
            />
            <p className="text-xs text-muted-foreground mt-1">
              Máx. 3 líneas visibles en la imagen (se recorta si es muy larga).
            </p>
          </div>
        </div>

        <div className="flex justify-end mt-6">
          <Button onClick={save} disabled={saving} className="gold-gradient-bg text-white hover:opacity-90">
            <Save className="h-4 w-4 mr-2" />
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </Button>
        </div>
      </Card>
    </div>
  )
}
