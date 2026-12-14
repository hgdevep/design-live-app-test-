import type { CreatePaymentMethodInput, PaymentMethodType } from '../data/entities/PaymentMethod.ts'

type PaymentDetails = Omit<CreatePaymentMethodInput, 'businessId'>

export const paymentMethodLabels: Record<PaymentMethodType, string> = {
  PAGO_MOVIL: 'Pago móvil', TRANSFERENCIA: 'Transferencia', PUNTO_VENTA: 'Punto de venta',
}
export const pointOfSaleDescription = 'Este negocio tiene punto de venta. Acércate a la caja para pagar.'

export function pointOfSaleInput(): PaymentDetails {
  return { type: 'PUNTO_VENTA', bankId: null, identificationType: null, identification: null,
    phone: null, beneficiary: null, accountNumber: null }
}

export function validatePaymentMethodInput(input: PaymentDetails): string | null {
  if (!['PAGO_MOVIL', 'TRANSFERENCIA', 'PUNTO_VENTA'].includes(input.type)) return 'Selecciona un método de pago válido.'
  if (input.type === 'PUNTO_VENTA') return null
  if (!input.bankId?.trim()) return 'Selecciona el banco.'
  const identification = input.identification?.trim().toUpperCase() ?? ''
  if (input.identificationType !== 'CEDULA' && input.identificationType !== 'RIF') return 'Selecciona el tipo de identificación.'
  const pattern = input.identificationType === 'CEDULA' ? /^[0-9]{5,9}$/ : /^[VJ][0-9]{5,9}$/
  if (!pattern.test(identification)) return input.identificationType === 'CEDULA' ? 'La cédula debe contener solo números.' : 'El RIF debe comenzar con V o J.'
  if (input.type === 'PAGO_MOVIL' && !/^04[0-9]{9}$/.test(input.phone?.replace(/\D/g, '') ?? '')) return 'El teléfono debe tener 11 dígitos y comenzar con 04.'
  if (input.type === 'TRANSFERENCIA' && !input.beneficiary?.trim()) return 'Escribe el nombre del beneficiario.'
  if (input.type === 'TRANSFERENCIA' && !/^[0-9]{20}$/.test(input.accountNumber?.replace(/\D/g, '') ?? '')) return 'El número de cuenta debe tener 20 dígitos.'
  return null
}

/** POS advertises availability, never a bank account or invented identifiers. */
export function normalizePaymentMethodInput(input: PaymentDetails): PaymentDetails {
  const error = validatePaymentMethodInput(input)
  if (error) throw new Error(error)
  if (input.type === 'PUNTO_VENTA') return pointOfSaleInput()
  return {
    type: input.type, bankId: input.bankId!.trim(), identificationType: input.identificationType,
    identification: input.identification!.trim().toUpperCase(),
    phone: input.type === 'PAGO_MOVIL' ? input.phone!.replace(/\D/g, '') : null,
    beneficiary: input.type === 'TRANSFERENCIA' ? input.beneficiary!.trim() : null,
    accountNumber: input.type === 'TRANSFERENCIA' ? input.accountNumber!.replace(/\D/g, '') : null,
  }
}
