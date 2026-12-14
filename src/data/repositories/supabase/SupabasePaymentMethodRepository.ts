import type { Bank, CreatePaymentMethodInput, PaymentMethod } from '@/data/entities/PaymentMethod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/data/config/supabase/SupabaseConfig'
import { PaymentMethodMapper, type BankSupabaseRow, type PaymentMethodSupabaseRow } from '@/data/mappers/supabase/PaymentMethodMapper'
import type { PaymentMethodRepository } from '@/data/repositories/PaymentMethodRepository'

export class SupabasePaymentMethodRepository implements PaymentMethodRepository {
  constructor(private readonly client: SupabaseClient = supabase) {}

  async getBanks(): Promise<Bank[]> {
    const { data, error } = await this.client
      .from('Bancos')
      .select('id, codigoSudeban, nombre')
      .eq('activo', true)
      .order('nombre')

    if (error) throw error
    return (data ?? []).map((row) => PaymentMethodMapper.bankToEntity(row as BankSupabaseRow))
  }

  async getByBusiness(businessId: string): Promise<PaymentMethod[]> {
    const [methodsResult, banksResult] = await Promise.all([
      this.client
        .from('MetodosPagoNegocios')
        .select('id, negocioId, tipo, bancoId, tipoIdentificacion, identificacion, telefono, beneficiario, numeroCuenta, fechaRegistro')
        .eq('negocioId', businessId)
        .order('fechaRegistro'),
      this.client.from('Bancos').select('id, codigoSudeban, nombre').eq('activo', true),
    ])

    if (methodsResult.error) throw methodsResult.error
    if (banksResult.error) throw banksResult.error

    const banks = (banksResult.data ?? []) as BankSupabaseRow[]
    return (methodsResult.data ?? [])
      .map((row) => {
        const method = row as PaymentMethodSupabaseRow
        const bank = banks.find((item) => item.id === method.bancoId)
        return method.tipo === 'PUNTO_VENTA' || bank ? PaymentMethodMapper.toEntity(method, bank ?? null) : null
      })
      .filter((method): method is PaymentMethod => method !== null)
  }

  async create(input: CreatePaymentMethodInput): Promise<PaymentMethod> {
    const payload = { negocioId: input.businessId, ...PaymentMethodMapper.toPayload(input) }
    const { data, error } = await this.client
      .from('MetodosPagoNegocios')
      .insert(payload)
      .select('id, negocioId, tipo, bancoId, tipoIdentificacion, identificacion, telefono, beneficiario, numeroCuenta, fechaRegistro')
      .single()

    if (error) {
      if (input.type === 'PUNTO_VENTA' && error.code === '23505') throw new Error('Este negocio ya tiene punto de venta agregado.')
      throw error
    }
    if (input.type === 'PUNTO_VENTA') return PaymentMethodMapper.toEntity(data as PaymentMethodSupabaseRow)
    const { data: bank, error: bankError } = await this.client
      .from('Bancos')
      .select('id, codigoSudeban, nombre')
      .eq('id', input.bankId)
      .single()
    if (bankError) throw bankError
    return PaymentMethodMapper.toEntity(data as PaymentMethodSupabaseRow, bank as BankSupabaseRow)
  }

  async delete(businessId: string, paymentMethodId: string): Promise<void> {
    const { error } = await this.client
      .from('MetodosPagoNegocios')
      .delete()
      .eq('negocioId', businessId)
      .eq('id', paymentMethodId)

    if (error) throw error
  }

  async update(businessId: string, paymentMethodId: string, input: Omit<CreatePaymentMethodInput, 'businessId'>): Promise<PaymentMethod> {
    const payload = PaymentMethodMapper.toPayload(input)
    const { data, error } = await this.client
      .from('MetodosPagoNegocios')
      .update(payload)
      .eq('negocioId', businessId)
      .eq('id', paymentMethodId)
      .select('id, negocioId, tipo, bancoId, tipoIdentificacion, identificacion, telefono, beneficiario, numeroCuenta, fechaRegistro')
      .single()

    if (error) {
      if (input.type === 'PUNTO_VENTA' && error.code === '23505') throw new Error('Este negocio ya tiene punto de venta agregado.')
      throw error
    }
    if (input.type === 'PUNTO_VENTA') return PaymentMethodMapper.toEntity(data as PaymentMethodSupabaseRow)
    const { data: bank, error: bankError } = await this.client
      .from('Bancos')
      .select('id, codigoSudeban, nombre')
      .eq('id', input.bankId)
      .single()
    if (bankError) throw bankError
    return PaymentMethodMapper.toEntity(data as PaymentMethodSupabaseRow, bank as BankSupabaseRow)
  }
}
