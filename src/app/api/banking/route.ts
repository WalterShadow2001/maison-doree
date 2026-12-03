import { NextRequest, NextResponse } from 'next/server'
import { db, initDatabase } from '@/lib/db'

export const runtime = 'nodejs'

// GET: load banking data (image + fields)
export async function GET() {
  try {
    await initDatabase()
    const keys = [
      'bank_image',
      'bank_name',
      'bank_account_holder',
      'bank_clabe',
      'bank_account_number',
      'bank_card_number',
      'bank_notes',
    ]
    const placeholders = keys.map(() => '?').join(',')
    const result = await db.execute({
      sql: `SELECT key, value FROM settings WHERE key IN (${placeholders})`,
      args: keys,
    })
    const map: Record<string, string> = {}
    for (const r of result.rows) {
      map[(r as any).key] = (r as any).value || ''
    }
    return NextResponse.json({
      image: map['bank_image'] || '',
      fields: {
        name: map['bank_name'] || '',
        accountHolder: map['bank_account_holder'] || '',
        clabe: map['bank_clabe'] || '',
        accountNumber: map['bank_account_number'] || '',
        cardNumber: map['bank_card_number'] || '',
        notes: map['bank_notes'] || '',
      },
    })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

// PUT: save banking data (image + fields)
export async function PUT(req: NextRequest) {
  try {
    await initDatabase()
    const body = await req.json()
    const { image, fields } = body

    const entries: [string, string][] = []
    if (typeof image === 'string') {
      entries.push(['bank_image', image])
    }
    if (fields) {
      if ('name' in fields) entries.push(['bank_name', String(fields.name || '')])
      if ('accountHolder' in fields) entries.push(['bank_account_holder', String(fields.accountHolder || '')])
      if ('clabe' in fields) entries.push(['bank_clabe', String(fields.clabe || '')])
      if ('accountNumber' in fields) entries.push(['bank_account_number', String(fields.accountNumber || '')])
      if ('cardNumber' in fields) entries.push(['bank_card_number', String(fields.cardNumber || '')])
      if ('notes' in fields) entries.push(['bank_notes', String(fields.notes || '')])
    }

    for (const [key, value] of entries) {
      await db.execute({
        sql: `INSERT INTO settings (key, value) VALUES (?, ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        args: [key, value],
      })
    }

    // Return the saved state
    const keys = ['bank_image', 'bank_name', 'bank_account_holder', 'bank_clabe', 'bank_account_number', 'bank_card_number', 'bank_notes']
    const placeholders = keys.map(() => '?').join(',')
    const result = await db.execute({
      sql: `SELECT key, value FROM settings WHERE key IN (${placeholders})`,
      args: keys,
    })
    const map: Record<string, string> = {}
    for (const r of result.rows) {
      map[(r as any).key] = (r as any).value || ''
    }
    return NextResponse.json({
      ok: true,
      image: map['bank_image'] || '',
      fields: {
        name: map['bank_name'] || '',
        accountHolder: map['bank_account_holder'] || '',
        clabe: map['bank_clabe'] || '',
        accountNumber: map['bank_account_number'] || '',
        cardNumber: map['bank_card_number'] || '',
        notes: map['bank_notes'] || '',
      },
    })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}
