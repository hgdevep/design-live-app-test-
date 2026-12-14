import type { CustomerLookup, CustomerOrderSummary, Order, OrderReceipt, RequestOrderInput } from '@/data/entities/Order'

export interface OrderRepository {
  customerExists(publicCode: string, identification: string): Promise<boolean>
  lookupCustomer(publicCode: string, identification: string): Promise<CustomerLookup>
  request(input: RequestOrderInput): Promise<OrderReceipt>
  getCustomerOrders(publicCode: string, identification: string): Promise<CustomerOrderSummary[]>
  getPage(businessId: string, page: number, pageSize: number): Promise<Order[]>
  getById(businessId: string, orderId: string): Promise<Order | null>
}
