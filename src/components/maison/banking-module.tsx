'use client'

import { useState, useRef } from 'react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Landmark, Save, Upload, Trash2, Image as ImageIcon, Check, RefreshCw,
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

const MAX_IMAGE_SIZE = 2 * 1024 * 1024 // 2MB before compression

function displayCardNumber(card: string) {
  if (!card) return ''
  const digits = card.replace(/\D/g, '')
  if (digits.length !== 16) return card
  return `•••• •••• •••• ${digits.slice(-4)}`
}

export function BankingModule() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [image, setImage] = useState('') // base64 data URL
  const [fields, setFields] = useState<BankingFields>({
    name: '',
    accountHolder: '',
    clabe: '',
    accountNumber: '',
    cardNumber: '',
    notes: '',
  })
  const [hasSavedImage, setHasSavedImage] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function load() {
    setLoading(true)
    try {
      const r = await fetch('/api/banking')
      const d = await r.json()
      if (d.error) throw new Error(d.error)
      setImage(d.image || '')
      setHasSavedImage(!!d.image)
      setFields({
        name: d.fields?.name || '',
        accountHolder: d.fields?.accountHolder || '',
        clabe: d.fields?.clabe || '',
        accountNumber: d.fields?.accountNumber || '',
        cardNumber: d.fields?.cardNumber || '',
        notes: d.fields?.notes || '',
      })
    } catch (e: any) {
      toast.error('Error al cargar datos bancarios: ' + e.message)
    } finally {
      setLoading(false)
    }
  }

  useState(() => { load() })

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('El archivo debe ser una imagen')
      return
    }
    try {
      // Read and compress
      const dataUrl = await compressImage(file)
      setImage(dataUrl)
      toast.success('Imagen cargada. Recuerda guardar los cambios.')
    } catch (err: any) {
      toast.error('Error al procesar la imagen: ' + err.message)
    } finally {
      // Reset the input so the same file can be selected again
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function compressImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const img = new window.Image()
        img.onload = () => {
          try {
            // Scale down if too large (max dimension 1200px)
            const maxDim = 1200
            let { width, height } = img
            if (width > maxDim || height > maxDim) {
              const ratio = Math.min(maxDim / width, maxDim / height)
              width = Math.round(width * ratio)
              height = Math.round(height * ratio)
            }
            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height
            const ctx = canvas.getContext('2d')!
            ctx.fillStyle = '#FFFFFF'
            ctx.fillRect(0, 0, width, height)
            ctx.drawImage(img, 0, 0, width, height)
            // Export as JPEG with good quality, then check size
            let quality = 0.88
            let dataUrl = canvas.toDataURL('image/jpeg', quality)
            while (dataUrl.length > MAX_IMAGE_SIZE && quality > 0.3) {
              quality -= 0.1
              dataUrl = canvas.toDataURL('image/jpeg', quality)
            }
            resolve(dataUrl)
          } catch (e) {
            reject(e)
          }
        }
        img.onerror = () => reject(new Error('No se pudo cargar la imagen'))
        img.src = reader.result as string
      }
      reader.onerror = () => reject(new Error('No se pudo leer el archivo'))
      reader.readAsDataURL(file)
    })
  }

  async function save() {
    setSaving(true)
    try {
      const r = await fetch('/api/banking', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, fields }),
      })
      const d = await r.json()
      if (!r.ok || d.error) throw new Error(d.error || 'Error al guardar')
      setHasSavedImage(!!d.image)
      toast.success('Datos bancarios guardados')
    } catch (e: any) {
      toast.error(e.message)
    } finally {
      setSaving(false)
    }
  }

  function removeImage() {
    setImage('')
    setHasSavedImage(false)
    toast.info('Imagen eliminada. Recuerda guardar los cambios.')
  }

  if (loading) {
    return <Card className="p-8 text-center text-muted-foreground">Cargando...</Card>
  }

  const hasData = fields.name || fields.accountHolder || fields.clabe || fields.accountNumber || fields.cardNumber || image

  return (
    <div className="space-y-4 max-w-4xl">
      {/* Hero image card */}
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b px-5 py-4 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full gold-gradient-bg flex items-center justify-center shadow-sm">
              <Landmark className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-serif-display text-xl leading-tight">Datos Bancarios</h3>
              <p className="text-xs text-muted-foreground">
                Imagen y datos de cobro · Editables en cualquier momento
              </p>
            </div>
          </div>
          <Badge variant={hasData ? 'default' : 'secondary'} className={hasData ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100' : ''}>
            {hasData ? <><Check className="h-3 w-3 mr-1" /> Configurado</> : 'Sin configurar'}
          </Badge>
        </div>

        {/* Image area */}
        <div className="p-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />

          {image ? (
            <div className="relative group rounded-xl overflow-hidden border gold-border shadow-sm">
              <img
                src={image}
                alt="Datos bancarios de Maison Dorée"
                className="w-full max-h-96 object-contain bg-secondary/30"
              />
              <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()}>
                  <RefreshCw className="h-3.5 w-3.5 mr-1" /> Cambiar
                </Button>
                <Button size="sm" variant="destructive" onClick={removeImage}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-primary/40 rounded-xl p-10 text-center hover:bg-secondary/40 transition-colors group"
            >
              <div className="w-14 h-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors mb-3">
                <ImageIcon className="h-7 w-7 text-primary" />
              </div>
              <p className="font-medium">Sube una imagen con tus datos bancarios</p>
              <p className="text-sm text-muted-foreground mt-1">
                Puede ser una captura de tu tarjeta digital, QR de pago o diseño con tus datos
              </p>
              <span className="inline-flex items-center gap-1 mt-3 text-sm text-primary font-medium">
                <Upload className="h-4 w-4" /> Elegir imagen (JPG, PNG · máx 2MB)
              </span>
            </button>
          )}

          {image && !hasSavedImage && (
            <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
              <Check className="h-3 w-3" />
              Imagen nueva sin guardar — presiona "Guardar cambios"
            </p>
          )}
        </div>
      </Card>

      {/* Fields card */}
      <Card className="p-5">
        <h3 className="font-serif-display text-lg mb-4 flex items-center gap-2">
          <Landmark className="h-4 w-4 text-primary" />
          Información de la cuenta
        </h3>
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
            <Label>Tarjeta (últimos visible para mostrar)</Label>
            <Input
              placeholder="16 dígitos — solo se muestran los últimos 4 en pantalla"
              inputMode="numeric"
              maxLength={16}
              value={fields.cardNumber}
              onChange={(e) => setFields({ ...fields, cardNumber: e.target.value.replace(/\D/g, '') })}
            />
            {fields.cardNumber && (
              <p className="text-xs text-muted-foreground mt-1">
                Se muestra como: {displayCardNumber(fields.cardNumber)}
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
