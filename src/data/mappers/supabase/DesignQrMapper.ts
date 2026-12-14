import type { DesignQrCode, DesignQrTarget } from '../../entities/DesignQrCode.ts'

export type DesignQrTargetRow = { id: string; nombre: string; codigoPublico: string; modalidad: DesignQrTarget['modality']; estado: DesignQrTarget['status'] }
export type DesignQrRow = {
  destinoDisenoId: string; bloqueadoPorKit: boolean; kitId: string | null
  destino: DesignQrTargetRow | DesignQrTargetRow[] | null
}
export class DesignQrMapper {
  static target(row: DesignQrTargetRow): DesignQrTarget {
    return { id: row.id, name: row.nombre, publicCode: row.codigoPublico, modality: row.modalidad, status: row.estado }
  }
  static toEntity(row: DesignQrRow): DesignQrCode {
    const target = Array.isArray(row.destino) ? row.destino[0] : row.destino
    return { targetId: row.destinoDisenoId, lockedByKit: row.bloqueadoPorKit, kitId: row.kitId,
      target: target ? DesignQrMapper.target(target) : null }
  }
}
