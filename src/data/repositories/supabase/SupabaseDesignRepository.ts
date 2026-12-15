import type { Design, DesignDocumentMiniatures } from '@/data/entities/Design'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Item } from '@/data/entities/Item'
import type { DesignInventoryQuery, DesignRepository } from '@/data/repositories/DesignRepository'
import { supabase } from '@/data/config/supabase/SupabaseConfig'
import { DesignMapper, type DesignSupabaseRow } from '@/data/mappers/supabase/DesignMapper'
import { BusinessProfileMapper, type BusinessFontSupabaseRow } from '@/data/mappers/supabase/BusinessProfileMapper'
import type { PublicDesignBranding } from '@/data/repositories/DesignRepository'
import { loadDesignInventory } from './designInventoryQuery'
import { buildDesignMiniatures } from '@/helpers/designMiniatures'
import { parseTemplateExportConfiguration } from '@/helpers/templateExportConfiguration'
import type { TemplateExportConfiguration } from '@/data/entities/TemplateExportConfiguration'
import { businessSocialUrl } from '@/helpers/businessSocialLinks'
import type { PublicDesignEventType, PublicDesignSource } from '@/data/entities/PublicDesignEvent'

const legacyDesignViewSelect = '*, negocio:Negocios(slug), categoria:CategoriasDisenos(id, slug, nombre), estadisticas:EstadisticasDisenos(*)'
const designViewSelect = `${legacyDesignViewSelect}, qr:DisenosCodigosQR!DisenosCodigosQR_disenoId_fkey(id, codigoQr, enlaceRedireccion, estado, destinoDisenoId, bloqueadoPorKit, kitId, destino:Disenos!DisenosCodigosQR_destinoDisenoId_fkey(id, nombre, codigoPublico, modalidad, estado))`
const inventorySelect = ', inventario:DisenosInventario(productoServicioId, orden, estado)'

/** Keep legacy artwork readable during rollout; never hide QR persistence failures. */
async function readWithQrFallback<T>(read: (selection: string) => PromiseLike<{ data: T; error: { code?: string; message: string } | null }>, inventory = false) {
  const suffix = inventory ? inventorySelect : ''
  const result = await read(designViewSelect + suffix)
  if (result.error && ['PGRST200', 'PGRST205', '42P01'].includes(result.error.code ?? '') && result.error.message.includes('DisenosCodigosQR')) {
    return read(legacyDesignViewSelect + suffix)
  }
  return result
}

export class SupabaseDesignRepository implements DesignRepository {
  constructor(private readonly client: SupabaseClient = supabase) {}

  async getPublishedTemplateExportConfiguration(templateId: string): Promise<TemplateExportConfiguration | null> {
    if (!templateId) return null
    const { data: configurationResult, error: configurationError } = await this.client
      .from('DisenosPlantillasExportacionConfiguracion')
      .select('configuracion')
      .eq('disenoPlantillaId', templateId)
      .limit(1)
    if (configurationError) throw new Error('No se pudo consultar la configuración de exportación de la plantilla.', { cause: configurationError })
    const configuration = configurationResult?.[0]
    if (!configuration) return null
    try { return parseTemplateExportConfiguration(configuration.configuracion) }
    catch (error) { throw new Error('La configuración publicada de la plantilla no es válida.', { cause: error }) }
  }
  async refreshExportConfiguration(businessId: string, designId: string): Promise<Design> {
    const { error } = await this.client.rpc('actualizarExportacionDisenoDesdePlantilla', {
      p_negocio_id: businessId, p_diseno_id: designId,
    })
    if (error) throw new Error('No se pudo actualizar. Publica primero la configuración de exportación en /admin/editor.', { cause: error })
    const design = await this.getById(businessId, designId)
    if (!design) throw new Error('El diseño ya no está disponible.')
    return design
  }
  async saveDocument(businessId: string, designId: string, document: NonNullable<Design['document']>, documentMiniatures?: DesignDocumentMiniatures): Promise<void> {
    const { error } = await this.client.from('Disenos')
      .update({ documento: document, ...(documentMiniatures ? { documentoMiniaturas: documentMiniatures } : {}), fechaActualizacion: new Date().toISOString() })
      .eq('negocioId', businessId).eq('id', designId).neq('estado', 'DELETED')
      .select('id').single()
    if (error) throw new Error('No se pudieron guardar los cambios del diseño.', { cause: error })
  }

  getInventory(input: DesignInventoryQuery): Promise<Item[]> {
    return loadDesignInventory(this.client, input)
  }

  async createFromTemplate(businessId: string, templateId: string, requestId?: string): Promise<Design> {
    const { data, error } = await this.client.rpc(requestId ? 'crearDisenoDesdePlantillaConSolicitud' : 'crearDisenoDesdePlantilla', {
      p_negocio_id: businessId, p_plantilla_id: templateId,
      ...(requestId ? { p_solicitud_id: requestId } : {}),
    }).single()
    if (error) throw new Error('No se pudo crear el diseño desde la plantilla publicada.', { cause: error })
    const design = await this.getById(businessId, (data as { id: string }).id)
    if (!design) throw new Error('No se pudo cargar el diseño creado.')
    if (design.document) {
      const documentMiniatures = buildDesignMiniatures(design)
      await this.saveDocument(businessId, design.id, design.document, documentMiniatures)
      return { ...design, documentMiniatures }
    }
    return design
  }

  async getAll(businessId: string): Promise<Design[]> {
    const { data, error } = await readWithQrFallback((selection) => this.client
      .from('Disenos')
      .select(selection)
      .eq('negocioId', businessId)
      .neq('estado', 'DELETED')
      .order('fechaActualizacion', { ascending: false }).returns<DesignSupabaseRow[]>(), true)

    if (error) throw error
    return this.withDesignFonts(((data ?? []) as DesignSupabaseRow[]).map(DesignMapper.toEntity))
  }

  async getRecent(businessId: string, limit: number): Promise<Design[]> {
    const { data, error } = await readWithQrFallback((selection) => this.client
      .from('Disenos')
      .select(selection)
      .eq('negocioId', businessId)
      .neq('estado', 'DELETED')
      .order('fechaActualizacion', { ascending: false })
      .limit(limit).returns<DesignSupabaseRow[]>(), true)

    if (error) throw error
    return this.withDesignFonts(((data ?? []) as DesignSupabaseRow[]).map(DesignMapper.toEntity))
  }

  async getById(businessId: string, id: string): Promise<Design | null> {
    const { data, error } = await readWithQrFallback((selection) => this.client
      .from('Disenos')
      .select(selection)
      .eq('negocioId', businessId)
      .eq('id', id)
      .neq('estado', 'DELETED')
      .returns<DesignSupabaseRow[]>()
      .maybeSingle())

    if (error) throw error
    return data ? (await this.withDesignFonts([DesignMapper.toEntity(data as DesignSupabaseRow)]))[0] : null
  }

  async getByPublicCode(code: string, businessId?: string): Promise<Design | null> {
    const { data, error } = await readWithQrFallback((selection) => {
      let query = this.client.from('Disenos').select(selection)
        .eq('codigoPublico', code).eq('estado', 'ACTIVE').in('modalidad', ['DIGITAL', 'BOTH'])
      if (businessId) query = query.eq('negocioId', businessId)
      return query.returns<DesignSupabaseRow[]>().maybeSingle()
    })

    if (error) throw error
    return data ? (await this.withDesignFonts([DesignMapper.toEntity(data as DesignSupabaseRow)]))[0] : null
  }

  /** Resolve only chosen families, with the same private/anonymous client as the design. */
  private async withDesignFonts(designs: Design[]): Promise<Design[]> {
    const idsFor = (design: Design) => Object.values(design.document?.brandOverrides?.typography ?? {})
      .filter((id): id is string => typeof id === 'string' && Boolean(id))
    const ids = [...new Set(designs.flatMap(idsFor))]
    if (!ids.length) return designs
    const { data, error } = await this.client.from('FuentesTipograficas')
      .select('id, proveedor, claveProveedor, nombre, familiaCss, variantes:VariantesFuentes(id, peso, estilo, formato, rutaStorage)')
      .eq('estado', 'ACTIVE').in('id', ids)
    if (error) throw new Error('No se pudieron cargar las fuentes del diseño.', { cause: error })
    const fonts = BusinessProfileMapper.toFonts((data ?? []) as BusinessFontSupabaseRow[])
    return designs.map((design) => ({ ...design, fonts: fonts.filter((font) => idsFor(design).includes(font.id)) }))
  }

  async getPublicBranding(businessId: string): Promise<PublicDesignBranding> {
    const { data: business, error: businessError } = await this.client
      .from('Negocios')
      .select('nombre, actividadComercial, eslogan, descripcion, whatsapp, instagram, facebook, tiktok')
      .eq('id', businessId)
      .maybeSingle()
    if (businessError) throw businessError
    const businessDetails = {
      activity: business?.actividadComercial ?? '',
      slogan: business?.eslogan ?? '',
      description: business?.descripcion ?? '',
      socialLinks: (['whatsapp', 'instagram', 'facebook', 'tiktok'] as const).flatMap((network) => {
        const url = businessSocialUrl(network, business?.[network] ?? null)
        return url ? [{ network, url }] : []
      }),
    }

    const { data: visual, error: visualError } = await this.client
      .from('IdentidadesVisualesNegocios')
      .select('colorPrincipal, colorSecundario, colorAdicional, fuenteTitulosId, fuenteSubtitulosId, fuenteTextosId')
      .eq('negocioId', businessId)
      .maybeSingle()

    if (visualError) throw visualError

    const { data: businessColors, error: colorsError } = await this.client
      .from('ColoresIdentidadVisualNegocios')
      .select('color, orden')
      .eq('negocioId', businessId)
      .order('orden')

    if (colorsError) throw colorsError

    const { data: logos, error: logoError } = await this.client
      .from('RecursosVisualesNegocios')
      .select('url, esPrincipal, orden')
      .eq('negocioId', businessId)
      .eq('tipo', 'LOGO')
      .eq('estado', 'ACTIVE')
      .order('esPrincipal', { ascending: false })
      .order('orden')
      .limit(1)
    if (logoError) throw logoError
    const logoUrl = logos?.[0]?.url ?? null

    const fontIds = [visual?.fuenteTitulosId, visual?.fuenteSubtitulosId, visual?.fuenteTextosId]
      .filter((fontId): fontId is string => Boolean(fontId))
    if (fontIds.length === 0) {
      return {
        fonts: [],
        typography: { titleFontId: null, subtitleFontId: null, bodyFontId: null },
        colors: (businessColors ?? []).map((color) => color.color).filter(Boolean).length > 0
          ? (businessColors ?? []).map((color) => color.color).filter(Boolean)
          : [visual?.colorPrincipal, visual?.colorSecundario, visual?.colorAdicional]
            .filter((color): color is string => Boolean(color?.trim())),
        businessName: business?.nombre ?? '',
        ...businessDetails,
        logoUrl,
      }
    }

    const { data: fonts, error: fontsError } = await this.client
      .from('FuentesTipograficas')
      .select('id, proveedor, claveProveedor, nombre, familiaCss, variantes:VariantesFuentes(id, peso, estilo, formato, rutaStorage)')
      .eq('estado', 'ACTIVE')
      .in('id', fontIds)

    if (fontsError) throw fontsError
    return {
      fonts: BusinessProfileMapper.toFonts((fonts ?? []) as BusinessFontSupabaseRow[]),
      typography: {
        titleFontId: visual?.fuenteTitulosId ?? null,
        subtitleFontId: visual?.fuenteSubtitulosId ?? null,
        bodyFontId: visual?.fuenteTextosId ?? null,
      },
      colors: (businessColors ?? []).map((color) => color.color).filter(Boolean).length > 0
        ? (businessColors ?? []).map((color) => color.color).filter(Boolean)
        : [visual?.colorPrincipal, visual?.colorSecundario, visual?.colorAdicional]
          .filter((color): color is string => Boolean(color?.trim())),
      businessName: business?.nombre ?? '',
      ...businessDetails,
      logoUrl,
    }
  }

  async recordPublicEvent(code: string, type: PublicDesignEventType, source: PublicDesignSource = 'DIRECT', eventId?: string): Promise<void> {
    const { data: design, error: designError } = await this.client
      .from('Disenos')
      .select('id')
      .eq('codigoPublico', code)
      .eq('estado', 'ACTIVE')
      .in('modalidad', ['DIGITAL', 'BOTH'])
      .maybeSingle()
    if (designError) throw designError
    if (!design) return

    // The INSERT and aggregate increments are one database transaction.
    const { error: eventError } = await this.client
      .from('EventosDisenos')
      .insert({ ...(eventId ? { id: eventId } : {}), disenoId: design.id, tipo: type, origen: source })
    if (eventId && eventError?.code === '23505') return
    if (eventError) throw eventError
  }

  async saveInventory(designId: string, businessId: string, items: Item[]): Promise<void> {
    const { error: updateError } = await this.client
      .from('DisenosInventario')
      .update({ estado: 'DELETED' })
      .eq('disenoId', designId)
    if (updateError) throw updateError

    if (items.length > 0) {
      const { error: upsertError } = await this.client
        .from('DisenosInventario')
        .upsert(items.map((item, index) => ({
          disenoId: designId,
          productoServicioId: item.id,
          orden: index,
          estado: 'ACTIVE',
        })), { onConflict: 'disenoId,productoServicioId' })
      if (upsertError) throw upsertError
    }

    const { error: designError } = await this.client
      .from('Disenos')
      .update({ tieneInventario: items.length > 0 })
      .eq('id', designId)
      .eq('negocioId', businessId)
    if (designError) throw designError
  }

  async savePaymentMethodsVisibility(designId: string, businessId: string, visible: boolean): Promise<void> {
    const { error } = await this.client.from('Disenos')
      .update({ mostrarMetodosPagos: visible })
      .eq('id', designId)
      .eq('negocioId', businessId)
    if (error) throw error
  }

  async saveOrderRequests(designId: string, businessId: string, enabled: boolean): Promise<void> {
    const { error } = await this.client.from('Disenos')
      .update({ solicitarPedidos: enabled, fechaActualizacion: new Date().toISOString() })
      .eq('id', designId).eq('negocioId', businessId).neq('estado', 'DELETED').select('id').single()
    if (error) throw new Error('No se pudo guardar la configuración de pedidos.', { cause: error })
  }

  async delete(designId: string, businessId: string): Promise<void> {
    const { error } = await this.client
      .from('Disenos')
      .update({ estado: 'DELETED' })
      .eq('id', designId)
      .eq('negocioId', businessId)
    if (error) throw error
  }
}
