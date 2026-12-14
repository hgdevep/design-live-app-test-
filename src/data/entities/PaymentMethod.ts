export type PaymentMethodType = 'PAGO_MOVIL' | 'TRANSFERENCIA' | 'PUNTO_VENTA'
export type IdentificationType = 'CEDULA' | 'RIF'

export interface Bank {
  id: string
  name: string
  sudebanCode: string
}

interface PaymentMethodBase {
  id: string
  businessId: string
  phone: string | null
  beneficiary: string | null
  accountNumber: string | null
  registeredAt: string
}

export type PaymentMethod = PaymentMethodBase & (
  { type: 'PAGO_MOVIL' | 'TRANSFERENCIA'; bank: Bank; identificationType: IdentificationType; identification: string }
  | { type: 'PUNTO_VENTA'; bank: null; identificationType: null; identification: null }
)

export interface CreatePaymentMethodInput {
  businessId: string
  type: PaymentMethodType
  bankId: string | null
  identificationType: IdentificationType | null
  identification: string | null
  phone: string | null
  beneficiary: string | null
  accountNumber: string | null
}
