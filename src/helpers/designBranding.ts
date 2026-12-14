import type { TemplateBrandOverrides, TemplateDocument } from '../data/entities/DesignTemplate.ts'
import { parseTemplateBrandOverrides } from './templateDocument.ts'

/** A design override never modifies the account identity or resolves its tags. */
export function updateDesignBranding(document: TemplateDocument, patch: TemplateBrandOverrides): TemplateDocument {
  const layers = patch.backgroundColor
    ? document.layers.map((layer) => layer.id === 'background' && layer.type === 'rect' ? { ...layer, fill: patch.backgroundColor } : layer)
    : document.layers
  return {
    ...document,
    layers,
    brandOverrides: parseTemplateBrandOverrides({ ...document.brandOverrides, ...patch }),
  }
}

export function resetDesignBranding(document: TemplateDocument): TemplateDocument {
  const { brandOverrides: _brandOverrides, ...rest } = document
  return rest
}

export function resetDesignLogo(document: TemplateDocument): TemplateDocument {
  return resetBrandOverride(resetBrandOverride(document, 'logoUrl'), 'logoScale')
}

export function resetDesignColors(document: TemplateDocument, template: TemplateDocument = document): TemplateDocument {
  const originalBackground = template.layers.find((layer) => layer.id === 'background' && layer.type === 'rect')
  const layers = originalBackground
    ? document.layers.map((layer) => layer.id === 'background' && layer.type === 'rect' ? { ...layer, ...originalBackground } : layer)
    : document.layers
  const withoutColors = resetBrandOverride({ ...document, layers }, 'colors')
  return resetBrandOverride(withoutColors, 'backgroundColor')
}

function resetBrandOverride(document: TemplateDocument, key: 'logoUrl' | 'logoScale' | 'colors' | 'backgroundColor'): TemplateDocument {
  if (!document.brandOverrides) return document
  const overrides = { ...document.brandOverrides }
  delete overrides[key]
  if (Object.keys(overrides).length === 0) return resetDesignBranding(document)
  return { ...document, brandOverrides: overrides }
}

export function resetDesignTypography(document: TemplateDocument): TemplateDocument {
  return resetNestedOverride(resetNestedOverride(resetNestedOverride(document, 'typography'), 'textWeights'), 'textVariants')
}

export function resetDesignTextLineHeights(document: TemplateDocument): TemplateDocument {
  return resetNestedOverride(document, 'textLineHeights')
}

export function resetDesignTextScales(document: TemplateDocument): TemplateDocument {
  return resetNestedOverride(document, 'textScales')
}

export function resetDesignTextColors(document: TemplateDocument): TemplateDocument {
  return resetNestedOverride(document, 'textColors')
}

export function resetDesignImage(document: TemplateDocument, layerId: string): TemplateDocument {
  const current = document.brandOverrides?.imageOverrides
  if (!current?.[layerId]) return document
  const imageOverrides = { ...current }
  delete imageOverrides[layerId]
  const brandOverrides: TemplateBrandOverrides = { ...document.brandOverrides, imageOverrides }
  if (Object.keys(imageOverrides).length === 0) delete brandOverrides.imageOverrides
  return Object.keys(brandOverrides).length ? { ...document, brandOverrides } : resetDesignBranding(document)
}

function resetNestedOverride(document: TemplateDocument, key: 'typography' | 'textScales' | 'textColors' | 'textWeights' | 'textLineHeights' | 'textVariants'): TemplateDocument {
  if (!document.brandOverrides?.[key]) return document
  const brandOverrides = { ...document.brandOverrides }
  delete brandOverrides[key]
  return Object.keys(brandOverrides).length ? { ...document, brandOverrides } : resetDesignBranding(document)
}
