import type { Design } from '../entities/Design.ts'
import type { DesignRepository } from '../repositories/DesignRepository.ts'
import type { Item } from '../entities/Item.ts'

export class GetDesignInventory {
  private readonly repository: Pick<DesignRepository, 'getInventory'>

  constructor(repository: Pick<DesignRepository, 'getInventory'>) {
    this.repository = repository
  }

  execute(design: Design | null | undefined): Promise<Item[]> {
    // This guard also protects callers other than React: no inventory, no query.
    if (!design?.hasInventory) return Promise.resolve([])
    const itemType = design.uniqueProductService
      ? design.uniqueItemType ?? (design.inventoryType === 'SERVICES' ? 'SERVICE' : 'PRODUCT')
      : design.inventoryType === 'PRODUCTS' ? 'PRODUCT' : design.inventoryType === 'SERVICES' ? 'SERVICE' : null
    return this.repository.getInventory({
      businessId: design.businessId, designId: design.id, itemType,
      limit: design.uniqueProductService ? 1 : null,
    })
  }
}
