import type { DesignQrCode, DesignQrTarget } from '../../entities/DesignQrCode.ts'

export type DesignQrTargetRow = { id: string; nombre: string; codigoPublico: string; modalidad: DesignQrTarget['modality']; estado: DesignQrTarget['status'] }
export type DesignQrRow = {
  id?: string; codigoQr?: string; enlaceRedireccion?: string; estado?: 'ACTIVE' | 'DELETED'
  destinoDisenoId: string | null; bloqueadoPorKit: boolean; kitId: string | null
  destino: DesignQrTargetRow | DesignQrTargetRow[] | null
}
export class DesignQrMapper {
  static active(rows: DesignQrRow | DesignQrRow[] | null): DesignQrCode | null {
    const row = (Array.isArray(rows) ? rows : rows ? [rows] : []).find((item) => item.estado !== 'DELETED')
    return row ? DesignQrMapper.toEntity(row) : null
  }
  static target(row: DesignQrTargetRow): DesignQrTarget {
    return { id: row.id, name: row.nombre, publicCode: row.codigoPublico, modality: row.modalidad, status: row.estado }
  }
  static toEntity(row: DesignQrRow): DesignQrCode {
    const target = Array.isArray(row.destino) ? row.destino[0] : row.destino
    return { id: row.id, code: row.codigoQr, redirectUrl: row.enlaceRedireccion, status: row.estado,
      targetId: row.destinoDisenoId, lockedByKit: false, kitId: row.kitId,
      target: target ? DesignQrMapper.target(target) : null }
  }
}
