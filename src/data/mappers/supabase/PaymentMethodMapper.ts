import type { Bank, CreatePaymentMethodInput, PaymentMethod, PaymentMethodType } from '@/data/entities/PaymentMethod'
import { normalizePaymentMethodInput } from '../../../helpers/paymentMethods.ts'

export type BankSupabaseRow = {
  id: string
  codigoSudeban: string
  nombre: string
}

export type PaymentMethodSupabaseRow = {
  id: string
  negocioId: string
  tipo: PaymentMethodType
  bancoId: string | null
  tipoIdentificacion: 'CEDULA' | 'RIF' | null
  identificacion: string | null
  telefono: string | null
  beneficiario: string | null
  numeroCuenta: string | null
  fechaRegistro: string
}

export class PaymentMethodMapper {
  static bankToEntity(row: BankSupabaseRow): Bank {
    return {
      id: row.id,
      name: row.nombre,
      sudebanCode: row.codigoSudeban,
    }
  }

  static toPayload(input: Omit<CreatePaymentMethodInput, 'businessId'>) {
    const value = normalizePaymentMethodInput(input)
    return { tipo: value.type, bancoId: value.bankId, tipoIdentificacion: value.identificationType,
      identificacion: value.identification, telefono: value.phone, beneficiario: value.beneficiary, numeroCuenta: value.accountNumber }
  }

  static toEntity(row: PaymentMethodSupabaseRow, bank: BankSupabaseRow | null = null): PaymentMethod {
    if (row.tipo === 'PUNTO_VENTA') return {
      id: row.id, businessId: row.negocioId, type: 'PUNTO_VENTA', bank: null, identificationType: null,
      identification: null, phone: null, beneficiary: null, accountNumber: null, registeredAt: row.fechaRegistro,
    }
    if (!bank || !row.tipoIdentificacion || !row.identificacion) throw new Error('Los datos bancarios del método de pago están incompletos.')
    return {
      id: row.id,
      businessId: row.negocioId,
      type: row.tipo,
      bank: PaymentMethodMapper.bankToEntity(bank),
      identificationType: row.tipoIdentificacion,
      identification: row.identificacion,
      phone: row.telefono,
      beneficiary: row.beneficiario,
      accountNumber: row.numeroCuenta,
      registeredAt: row.fechaRegistro,
    }
  }
}
