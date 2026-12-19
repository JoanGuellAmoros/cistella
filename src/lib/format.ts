const eur = new Intl.NumberFormat('ca-ES', { style: 'currency', currency: 'EUR' })

export function formatEUR(n: number): string {
  return eur.format(n)
}

export function formatNumero(n: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('ca-ES', { maximumFractionDigits: maxDecimals }).format(n)
}

export function avuiISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dia}`
}

export function formatData(isoData: string): string {
  const [y, m, d] = isoData.split('-').map(Number)
  if (!y || !m || !d) return isoData
  return new Date(y, m - 1, d).toLocaleDateString('ca-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDataCurta(isoData: string): string {
  const [y, m, d] = isoData.split('-').map(Number)
  if (!y || !m || !d) return isoData
  return new Date(y, m - 1, d).toLocaleDateString('ca-ES', { day: 'numeric', month: 'short' })
}

export function parseNumero(text: string): number | null {
  const net = text.trim().replace(',', '.')
  if (net === '') return null
  const n = Number(net)
  return Number.isFinite(n) ? n : null
}

export function faEstona(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (ms < 60_000) return 'ara mateix'
  const min = Math.floor(ms / 60_000)
  if (min < 60) return `fa ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `fa ${h} h`
  const d = Math.floor(h / 24)
  return d === 1 ? 'ahir' : `fa ${d} dies`
}
