import type { Design } from '../data/entities/Design.ts'

/** A physical face never receives the responsive menu's automatic enlargement. */
export function usesReferenceArtwork(design: Pick<Design, 'modality' | 'previewDocument' | 'publishedTemplateExportConfiguration'>) {
  return design.modality === 'PHYSICAL' || Boolean(design.publishedTemplateExportConfiguration?.print?.tableTent
    ?? design.previewDocument?.configuration?.exportConfiguration?.print?.tableTent)
}
