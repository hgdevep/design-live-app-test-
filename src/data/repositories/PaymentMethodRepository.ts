import type { Bank, CreatePaymentMethodInput, PaymentMethod } from '@/data/entities/PaymentMethod'

export interface PaymentMethodRepository {
  getBanks(): Promise<Bank[]>
  getByBusiness(businessId: string): Promise<PaymentMethod[]>
  create(input: CreatePaymentMethodInput): Promise<PaymentMethod>
  update(businessId: string, paymentMethodId: string, input: Omit<CreatePaymentMethodInput, 'businessId'>): Promise<PaymentMethod>
  delete(businessId: string, paymentMethodId: string): Promise<void>
}
