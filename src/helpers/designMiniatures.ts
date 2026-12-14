import type { Design, DesignDocumentMiniatures } from '@/data/entities/Design'
import type { Item } from '@/data/entities/Item'
import type { TemplateDocument, TemplateLayer } from '@/data/entities/DesignTemplate'

type ThumbnailShape = keyof DesignDocumentMiniatures

const cropHeights: Record<ThumbnailShape, number> = {
  nineTen: 10 / 9,
  square: 1,
  small: 10 / 9,
  story: 16 / 9,
}

/** Creates compact, top-anchored JSON document previews for catalog surfaces. */
export function buildDesignMiniatures(design: Design, products: Item[] = []): DesignDocumentMiniatures {
  void products
  if (!design.document) return {}
  return Object.fromEntries((Object.keys(cropHeights) as ThumbnailShape[]).map((shape) => [shape, cropDocument(design.document!, cropHeights[shape])])) as DesignDocumentMiniatures
}

function cropDocument(source: TemplateDocument, heightRatio: number): TemplateDocument {
  const height = Math.min(source.height, source.width * heightRatio)
  const viewport: TemplateLayer = {
    id: 'thumbnail-viewport',
    type: 'group',
    x: 0,
    y: 0,
    width: source.width,
    height,
    overflow: 'clip',
    locked: true,
    children: structuredClone(source.layers),
  }
  return { ...structuredClone(source), width: source.width, height, layers: [viewport] }
}
