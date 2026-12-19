export function nouId(): string {
  return crypto.randomUUID()
}

const ALFABET = 'abcdefghjkmnpqrstuvwxyz23456789'

export function nouCodi(llargada = 6): string {
  const valors = new Uint32Array(llargada)
  crypto.getRandomValues(valors)
  return Array.from(valors, (n) => ALFABET[n % ALFABET.length]).join('')
}

export function araISO(): string {
  return new Date().toISOString()
}
