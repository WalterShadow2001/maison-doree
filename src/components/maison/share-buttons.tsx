'use client'

import { useState, useCallback, useEffect, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuSeparator, DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Share2, MessageCircle, Link as LinkIcon, Mail, Check,
  ImageIcon, ImageDown, FileDown, Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { drawQuotationImage, type QuotationImageInput } from './quotation-image'

function fmt(n: number) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0)
}
function fmtDate(d: string) {
  if (!d) return ''
  try { return new Date(d + 'T00:00:00').toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) } catch { return d }
}

interface ShareQuotationButtonProps {
  /** Quotation id */
  id: string
  /** Folio, e.g. COT-00001 */
  folio: string
  /** Client display name */
  clientName?: string | null
  /** Total amount */
  total: number
  /** Quotation date (YYYY-MM-DD) */
  date?: string
  /** Valid until (YYYY-MM-DD) */
  validUntil?: string
  /** Quotation items (for the share image) */
  items?: QuotationImageInput['items']
  /** Amount breakdown (for the share image) */
  subtotal?: number
  discount?: number
  ivaRate?: number
  iva?: number
  notes?: string
}

/* Cache the business name/tagline so each share menu doesn't refetch */
let _businessCache: { name: string; tagline: string } | null = null
async function getBusiness(): Promise<{ name: string; tagline: string }> {
  if (_businessCache) return _businessCache
  try {
    const r = await fetch('/api/settings').then((x) => x.json())
    _businessCache = {
      name: r?.settings?.business_name || 'Maison Dorée',
      tagline: r?.settings?.business_tagline || 'Loza & Eventos de Lujo',
    }
  } catch {
    _businessCache = { name: 'Maison Dorée', tagline: 'Loza & Eventos de Lujo' }
  }
  return _businessCache
}

/**
 * Share button for quotations.
 * Offers WhatsApp / Email / Copy link / Native share (PDF link),
 * a PNG image preview with download + Web Share, and direct PDF download.
 */
export function ShareQuotationButton({
  id, folio, clientName, total, date, validUntil, items,
  subtotal, discount, ivaRate, iva, notes,
}: ShareQuotationButtonProps) {
  const [copied, setCopied] = useState(false)
  const [imgOpen, setImgOpen] = useState(false)
  const [imgBusy, setImgBusy] = useState(false)
  const [canShareFiles, setCanShareFiles] = useState(false)
  /* Callback ref: the canvas lives inside the dialog, which mounts after
     imgOpen flips to true — state re-triggers the draw effect on mount. */
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null)

  useEffect(() => {
    setCanShareFiles(
      typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function'
    )
  }, [])

  const imageData: QuotationImageInput = useMemo(
    () => ({
      folio,
      clientName,
      date,
      validUntil,
      items: items || [],
      subtotal: subtotal ?? total,
      discount: discount ?? 0,
      ivaRate: ivaRate ?? 0,
      iva: iva ?? 0,
      total,
      notes,
    }),
    [folio, clientName, date, validUntil, items, subtotal, discount, ivaRate, iva, total, notes]
  )

  /* Draw the preview canvas whenever the dialog opens */
  useEffect(() => {
    if (!imgOpen || !canvasEl) return
    let cancelled = false
    ;(async () => {
      const biz = await getBusiness()
      if (!cancelled) drawQuotationImage(canvasEl, imageData, biz.name, biz.tagline)
    })()
    return () => { cancelled = true }
  }, [imgOpen, canvasEl, imageData])

  const pdfUrl = useCallback(() => {
    // Use current origin so links work on the live deployment
    return `${window.location.origin}/api/quotations/pdf?id=${id}`
  }, [id])

  const buildMessage = useCallback(() => {
    const lines = [
      '🏛️ *Maison Dorée* — Loza & Eventos',
      '',
      `📋 *Cotización ${folio}*`,
    ]
    if (clientName && clientName !== '—') lines.push(`👤 Cliente: ${clientName}`)
    if (date) lines.push(`📅 Fecha: ${fmtDate(date)}`)
    lines.push(`💰 Total: *${fmt(total)}*`)
    lines.push('')
    lines.push('📄 Ver o descargar la cotización completa:')
    lines.push(pdfUrl())
    lines.push('')
    lines.push('_Vigencia sujeta a confirmación. Gracias por su preferencia._')
    return lines.join('\n')
  }, [folio, clientName, total, date, pdfUrl])

  function shareWhatsApp() {
    const msg = encodeURIComponent(buildMessage())
    window.open(`https://wa.me/?text=${msg}`, '_blank')
  }

  function shareEmail() {
    const subject = encodeURIComponent(`Cotización ${folio} · Maison Dorée`)
    const body = encodeURIComponent(buildMessage().replace(/\*/g, '').replace(/_/g, ''))
    window.open(`mailto:?subject=${subject}&body=${body}`)
  }

  async function copyLink() {
    const url = pdfUrl()
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success('Enlace copiado al portapapeles')
    } catch {
      // Fallback for older browsers
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success('Enlace copiado')
    }
  }

  async function nativeShare() {
    if (!navigator.share) return
    try {
      await navigator.share({
        title: `Cotización ${folio} · Maison Dorée`,
        text: buildMessage().replace(/\*/g, '').replace(/_/g, ''),
        url: pdfUrl(),
      })
    } catch {
      // user cancelled
    }
  }

  function downloadPDF() {
    window.open(pdfUrl(), '_blank')
  }

  function imageFilename() {
    return `cotizacion-${folio}.png`
  }

  async function buildImageBlob(): Promise<Blob | null> {
    const canvas = canvasEl
    if (!canvas) return null
    return new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
  }

  async function downloadImage() {
    setImgBusy(true)
    try {
      const blob = await buildImageBlob()
      if (!blob) throw new Error('No se pudo generar la imagen')
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = imageFilename()
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
      toast.success('Imagen descargada · Ya puedes enviarla por WhatsApp o correo')
    } catch (e: any) {
      toast.error(e.message || 'No se pudo generar la imagen')
    } finally {
      setImgBusy(false)
    }
  }

  async function shareImage() {
    setImgBusy(true)
    try {
      const blob = await buildImageBlob()
      if (!blob) throw new Error('No se pudo generar la imagen')
      const file = new File([blob], imageFilename(), { type: 'image/png' })
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Cotización ${folio} · Maison Dorée`,
          text: buildMessage().replace(/\*/g, '').replace(/_/g, ''),
        })
      } else {
        await downloadImage()
      }
    } catch {
      // user cancelled or unsupported
    } finally {
      setImgBusy(false)
    }
  }

  const hasNativeShare = typeof navigator !== 'undefined' && !!navigator.share

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="ghost" title="Compartir cotización">
            <Share2 className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Compartir cotización
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={shareWhatsApp} className="cursor-pointer gap-2">
            <MessageCircle className="h-4 w-4 text-emerald-600" />
            <span className="flex-1">WhatsApp</span>
            <span className="text-[10px] text-muted-foreground">con mensaje listo</span>
          </DropdownMenuItem>
          {hasNativeShare && (
            <DropdownMenuItem onClick={nativeShare} className="cursor-pointer gap-2">
              <Share2 className="h-4 w-4" />
              <span>Compartir…</span>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={shareEmail} className="cursor-pointer gap-2">
            <Mail className="h-4 w-4 text-primary" />
            <span>Correo</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-[10px] text-muted-foreground">
            Imagen · PNG
          </DropdownMenuLabel>
          <DropdownMenuItem onClick={() => setImgOpen(true)} className="cursor-pointer gap-2">
            <ImageIcon className="h-4 w-4 text-amber-600" />
            <span className="flex-1">Imagen de la cotización…</span>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-[10px] text-muted-foreground">
            Documento · PDF
          </DropdownMenuLabel>
          <DropdownMenuItem onClick={downloadPDF} className="cursor-pointer gap-2">
            <FileDown className="h-4 w-4 text-red-600" />
            <span>Descargar PDF</span>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={copyLink} className="cursor-pointer gap-2">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <LinkIcon className="h-4 w-4" />}
            <span>{copied ? '¡Copiado!' : 'Copiar enlace PDF'}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={imgOpen} onOpenChange={setImgOpen}>
        <DialogContent className="max-w-md max-h-[92vh] flex flex-col overflow-hidden">
          <DialogHeader className="flex-none">
            <DialogTitle className="font-serif-display text-lg flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-amber-600" />
              Imagen de la cotización {folio}
              <span className="text-sm font-normal text-muted-foreground">PNG</span>
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto scroll-area-thin flex justify-center rounded-lg bg-secondary/50 p-2">
            <canvas ref={setCanvasEl} className="w-full h-auto rounded-md shadow" />
          </div>
          <p className="flex-none text-xs text-muted-foreground">
            Perfecta para enviar por WhatsApp, correo o redes sociales. El PDF completo
            incluye todos los conceptos, descripciones y notas.
          </p>
          <div className="flex-none flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" onClick={downloadImage} disabled={imgBusy} className="gap-2">
              {imgBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageDown className="h-4 w-4" />}
              Descargar PNG
            </Button>
            {canShareFiles && (
              <Button onClick={shareImage} disabled={imgBusy} className="gold-gradient-bg text-white hover:opacity-90 gap-2">
                <Share2 className="h-4 w-4" />
                Compartir imagen
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

interface ShareContractButtonProps {
  id: string
  folio: string
  clientName?: string | null
  total: number
  eventDate?: string
  eventType?: string | null
}

/**
 * Share button for rental contracts.
 * Builds a public PDF URL and offers WhatsApp / Email / Copy link / Native share.
 */
export function ShareContractButton({ id, folio, clientName, total, eventDate, eventType }: ShareContractButtonProps) {
  const [copied, setCopied] = useState(false)

  const pdfUrl = useCallback(() => {
    return `${window.location.origin}/api/contracts/pdf?id=${id}`
  }, [id])

  const buildMessage = useCallback(() => {
    const lines = [
      '🏛️ *Maison Dorée* — Loza & Eventos',
      '',
      `📝 *Contrato de Renta ${folio}*`,
    ]
    if (clientName && clientName !== '—') lines.push(`👤 Cliente: ${clientName}`)
    if (eventType) lines.push(`🎉 Evento: ${eventType}`)
    if (eventDate) lines.push(`📅 Fecha del evento: ${fmtDate(eventDate)}`)
    lines.push(`💰 Total: *${fmt(total)}*`)
    lines.push('')
    lines.push('📄 Ver o descargar el contrato completo:')
    lines.push(pdfUrl())
    lines.push('')
    lines.push('_El depósito del 50% confirma la reserva de fecha y mercancía._')
    return lines.join('\n')
  }, [folio, clientName, total, eventDate, eventType, pdfUrl])

  function shareWhatsApp() {
    const msg = encodeURIComponent(buildMessage())
    window.open(`https://wa.me/?text=${msg}`, '_blank')
  }

  function shareEmail() {
    const subject = encodeURIComponent(`Contrato de Renta ${folio} · Maison Dorée`)
    const body = encodeURIComponent(buildMessage().replace(/\*/g, '').replace(/_/g, ''))
    window.open(`mailto:?subject=${subject}&body=${body}`)
  }

  async function copyLink() {
    const url = pdfUrl()
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success('Enlace copiado al portapapeles')
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success('Enlace copiado')
    }
  }

  async function nativeShare() {
    if (!navigator.share) return
    try {
      await navigator.share({
        title: `Contrato ${folio} · Maison Dorée`,
        text: buildMessage().replace(/\*/g, '').replace(/_/g, ''),
        url: pdfUrl(),
      })
    } catch {
      // user cancelled
    }
  }

  const hasNativeShare = typeof navigator !== 'undefined' && !!navigator.share

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" title="Compartir contrato">
          <Share2 className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Compartir contrato
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={shareWhatsApp} className="cursor-pointer gap-2">
          <MessageCircle className="h-4 w-4 text-emerald-600" />
          <span className="flex-1">WhatsApp</span>
          <span className="text-[10px] text-muted-foreground">con mensaje listo</span>
        </DropdownMenuItem>
        {hasNativeShare && (
          <DropdownMenuItem onClick={nativeShare} className="cursor-pointer gap-2">
            <Share2 className="h-4 w-4" />
            <span>Compartir…</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={shareEmail} className="cursor-pointer gap-2">
          <Mail className="h-4 w-4 text-primary" />
          <span>Correo</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={copyLink} className="cursor-pointer gap-2">
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <LinkIcon className="h-4 w-4" />}
          <span>{copied ? '¡Copiado!' : 'Copiar enlace PDF'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
