import type { PaymentMethod } from '@/data/entities/PaymentMethod'
import type { PaymentMethodRepository } from '@/data/repositories/PaymentMethodRepository'

export class GetPaymentMethods {
  constructor(private readonly repository: PaymentMethodRepository) {}

  execute(businessId: string): Promise<PaymentMethod[]> {
    return this.repository.getByBusiness(businessId)
  }
}
