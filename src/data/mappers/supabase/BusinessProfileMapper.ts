import type {
  BusinessProfile,
  BusinessColor,
  BusinessSchedule,
  BusinessVisualResource,
} from '@/data/entities/BusinessProfile'
import type { BusinessFont, BusinessFontStyle, BusinessFontProvider, BusinessTypography } from '@/data/entities/BusinessFont'
import { BusinessMode, databaseToBusinessMode } from '@/data/enums/BusinessMode'

export type BusinessSupabaseRow = {
  id: string
  slug: string
  nombre: string
  actividadComercial: string
  eslogan: string | null
  descripcion: string | null
  modoComercial: 'PHYSICAL' | 'VIRTUAL' | 'PHYSICAL_AND_VIRTUAL'
  whatsapp: string | null
  instagram: string | null
  facebook: string | null
  tiktok: string | null
  telefono: string | null
  correo: string | null
  sitioWeb: string | null
  direccionComercial: string | null
  fechaRegistro: string
}

export type ScheduleSupabaseRow = {
  diaSemana: number
  abierto: boolean
  horaApertura: string | null
  horaCierre: string | null
}

export type VisualSupabaseRow = {
  colorPrincipal: string | null
  colorSecundario: string | null
  colorAdicional: string | null
  fuenteTitulosId: string | null
  fuenteSubtitulosId: string | null
  fuenteTextosId: string | null
}

export type BusinessFontVariantSupabaseRow = {
  id: string
  peso: number
  estilo: BusinessFontStyle
  formato: 'WOFF2' | 'WOFF' | null
  rutaStorage: string | null
}

export type BusinessFontSupabaseRow = {
  id: string
  proveedor: BusinessFontProvider
  claveProveedor: string
  nombre: string
  familiaCss: string
  variantes: BusinessFontVariantSupabaseRow[] | null
}

export type ColorSupabaseRow = {
  id: string
  color: string
  esPrincipal: boolean
  orden: number
}

export type ResourceSupabaseRow = {
  id: string
  tipo: 'LOGO' | 'FOTOGRAFIA'
  estado: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | 'DELETED'
  nombre: string | null
  url: string
  ubicacionRecurso: string | null
  esPrincipal: boolean
  orden: number
}

function optionalValue(value: string | null): string {
  return value ?? ''
}

export class BusinessProfileMapper {
  static toFonts(rows: BusinessFontSupabaseRow[]): BusinessFont[] {
    return rows.map((font) => ({
      id: font.id,
      provider: font.proveedor,
      providerKey: font.claveProveedor,
      name: font.nombre,
      cssFamily: font.familiaCss,
      variants: (font.variantes ?? []).map((variant) => ({
        id: variant.id,
        weight: variant.peso,
        style: variant.estilo,
        format: variant.formato,
        storagePath: variant.rutaStorage,
      })),
    }))
  }

  static toEntity(
    business: BusinessSupabaseRow,
    schedules: ScheduleSupabaseRow[],
    visual: VisualSupabaseRow | null,
    colors: ColorSupabaseRow[],
    resources: ResourceSupabaseRow[],
    fonts: BusinessFontSupabaseRow[],
  ): BusinessProfile {
    const normalizedSchedules: BusinessSchedule[] = Array.from({ length: 7 }, (_, index) => {
      const row = schedules.find((schedule) => schedule.diaSemana === index + 1)
      return {
        dayOfWeek: (index + 1) as BusinessSchedule['dayOfWeek'],
        open: row?.abierto ?? false,
        openTime: row?.horaApertura?.slice(0, 5) ?? '08:00',
        closeTime: row?.horaCierre?.slice(0, 5) ?? '19:00',
      }
    })

    const mappedResources: BusinessVisualResource[] = resources.map((resource) => ({
      id: resource.id,
      type: resource.tipo,
      status: resource.estado,
      name: resource.nombre,
      url: resource.url,
      resourceLocation: resource.ubicacionRecurso,
      isPrimary: resource.esPrincipal,
      order: resource.orden,
    }))

    const visualColors: BusinessColor[] = colors.length > 0
      ? colors.map((color) => ({ id: color.id, value: color.color, isPrimary: color.esPrincipal, order: color.orden }))
      : [visual?.colorPrincipal, visual?.colorSecundario, visual?.colorAdicional]
        .filter((color): color is string => Boolean(color?.trim()))
        .map((value, index) => ({ id: `legacy-${index}`, value, isPrimary: index === 0, order: index }))

    if (visualColors.length > 0 && !visualColors.some((color) => color.isPrimary)) {
      visualColors[0].isPrimary = true
    }

    const mappedFonts = BusinessProfileMapper.toFonts(fonts)
    const findFontId = (providerKey: string): string | null => mappedFonts.find((font) => font.providerKey === providerKey)?.id ?? null
    const typography: BusinessTypography = {
      titleFontId: visual?.fuenteTitulosId ?? findFontId('Space Grotesk'),
      subtitleFontId: visual?.fuenteSubtitulosId ?? findFontId('Space Grotesk'),
      bodyFontId: visual?.fuenteTextosId ?? findFontId('Inter'),
    }

    return {
      id: business.id,
      slug: business.slug,
      name: business.nombre,
      activity: business.actividadComercial,
      slogan: optionalValue(business.eslogan),
      description: optionalValue(business.descripcion),
      businessMode: databaseToBusinessMode[business.modoComercial] ?? BusinessMode.PHYSICAL,
      whatsapp: optionalValue(business.whatsapp),
      instagram: optionalValue(business.instagram),
      facebook: optionalValue(business.facebook),
      tiktok: optionalValue(business.tiktok),
      phone: optionalValue(business.telefono),
      email: optionalValue(business.correo),
      website: optionalValue(business.sitioWeb),
      address: optionalValue(business.direccionComercial),
      schedules: normalizedSchedules,
      visualIdentity: {
        colors: visualColors,
        logoUrl: mappedResources.find((resource) => resource.type === 'LOGO' && resource.status === 'ACTIVE' && resource.isPrimary)?.url
          ?? mappedResources.filter((resource) => resource.type === 'LOGO' && resource.status === 'ACTIVE')
            .sort((a, b) => a.order - b.order)[0]?.url ?? null,
        typography,
      },
      resources: mappedResources,
      availableFonts: mappedFonts,
      registeredAt: business.fechaRegistro,
    }
  }
}
