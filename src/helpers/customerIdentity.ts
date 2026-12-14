export type CustomerIdentity = { name: string; identification: string }

const identityStorageKey = 'design-app:customer'
function legacyStorageKey(publicCode: string): string {
  return `design-app:customer:${publicCode}`
}

export function readCustomerIdentity(publicCode: string): CustomerIdentity | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const value: unknown = JSON.parse(localStorage.getItem(identityStorageKey) ?? localStorage.getItem(legacyStorageKey(publicCode)) ?? 'null')
    if (!value || typeof value !== 'object') return null
    const identity = value as Partial<CustomerIdentity>
    return typeof identity.name === 'string' && typeof identity.identification === 'string'
      ? { name: identity.name, identification: identity.identification }
      : null
  } catch { return null }
}

export function saveCustomerIdentity(publicCode: string, identity: CustomerIdentity): void {
  try {
    localStorage.setItem(identityStorageKey, JSON.stringify(identity))
    localStorage.removeItem(legacyStorageKey(publicCode))
    localStorage.removeItem(`design-app:orders:${publicCode}`)
  } catch { /* Storage may be unavailable. */ }
}
