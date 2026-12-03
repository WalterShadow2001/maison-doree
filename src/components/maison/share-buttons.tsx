'use client'

import { useState, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
  DropdownMenuSeparator, DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { Share2, MessageCircle, Link as LinkIcon, Mail, Check, Copy } from 'lucide-react'
import { toast } from 'sonner'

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
}

/**
 * Share button for quotations.
 * Builds a public PDF URL and offers WhatsApp / Email / Copy link / Native share.
 */
export function ShareQuotationButton({ id, folio, clientName, total, date }: ShareQuotationButtonProps) {
  const [copied, setCopied] = useState(false)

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

  const hasNativeShare = typeof navigator !== 'undefined' && !!navigator.share

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" title="Compartir cotización">
          <Share2 className="h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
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
        <DropdownMenuItem onClick={copyLink} className="cursor-pointer gap-2">
          {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <LinkIcon className="h-4 w-4" />}
          <span>{copied ? '¡Copiado!' : 'Copiar enlace PDF'}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
