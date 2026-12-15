# design-app-liveapp

Visor público independiente de diseños digitales, migrado de `/v/:code` en
`design-app-pwaapp`. Conserva arte responsive, identidad, inventario, pagos,
solicitud/historial de pedidos, perfil del negocio, referencia cambiaria y métricas.
No incluye login, editor ni rutas de administración.

```sh
npm install
npm run dev
```

Puerto fijo: **5174**. Abrir `http://localhost:5174/{slug}/{code}`.
El código del diseño no cambia. La pareja debe pertenecer al mismo negocio;
solo se muestran diseños `ACTIVE` de modalidad `DIGITAL`/`BOTH`.

## Entorno y despliegue

Copiar `.env.example` a `.env` y configurar la URL y publishable key de Supabase.
Nunca añadir un access token, service role ni secretos al frontend.

- Local: `VITE_ENVIRONMENT=development`, `VITE_PUBLIC_APP_URL=http://localhost:5174`.
- Producción: `VITE_ENVIRONMENT=production`,
  `VITE_PUBLIC_APP_URL=https://live.luceloo.com`.
- El servidor debe servir `index.html` para rutas SPA `/{slug}/{code}` y `/q/{code}`.
- La PWA configura `VITE_LIVE_PUBLIC_APP_URL=https://live.luceloo.com` para
  preview, compartir y QR. Para probar ambos proyectos localmente, cambiar solo
  esa variable a `http://localhost:5174` y reiniciar Vite.
- Los enlaces antiguos `/v/:code` ya no tienen pantalla en la PWA.
  Los QR ya impresos con ese destino requieren una redirección externa si se
  desea mantenerlos operativos; no se ha creado una ruta de compatibilidad.

## Arquitectura

Se mantiene `UI → use case → repository → mapper → entity`. `src/App.tsx` es
el composition root; `Router` valida la ruta y `GetPublicDesign` consulta el
repositorio. No hay consultas Supabase en los componentes de pantalla.

Solo existe un cliente Supabase anónimo, sin persistencia de sesión, refresco
ni detección de credenciales en URL. Todas las fuentes públicas lo comparten.
Las políticas RLS existentes siguen siendo la autoridad; no se amplían permisos.
Los pedidos conservan su POST atómico e idempotente y el contexto por petición,
no headers globales.

El renderer y sus helpers son copias locales migradas, sin imports de runtime
hacia la PWA. Al cambiar su contrato, sincronizar ambos proyectos;
`npm test` comprueba paridad de los archivos esenciales.
Los valores `documento.brandOverrides.textValues` resuelven contenido `text.*`
personalizado por el negocio (incluidos vacíos), sin modificar el snapshot
publicado. El contrato de validación y resolución se mantiene con la PWA.

## Base de datos

### Orden del inventario

El orden se configura en Inventario del BasicEditor de la PWA, exclusivamente para
documentos con listados (con/sin categorías), y se guarda por diseño en
`DisenosInventario.orden` mediante la RPC autenticada `guardarInventarioDiseno`.
La migración `20261215130000_atomic_design_inventory.sql` pertenece a la PWA;
Live no incorpora rutas de edición ni permisos de escritura de inventario.
Sus consultas ya ordenan por `orden`; el renderer respeta también listas mixtas,
sin anteponer automáticamente productos a servicios. Se comparten los alias
`service.serviceWithCategories` / `inventory.inventoryWithCategories` con
categorías en orden de aparición e hijos `item.products`, igual que productos.
Prueba funcional: `tests/inventoryOrder.test.mjs`.

### Precios opcionales

La migración `20261215120000_nullable_inventory_prices.sql` de la PWA permite
precios `null`, convierte ceros del catálogo a `null` y rechaza nuevos ceros.
El visor conserva el artículo y deja vacíos precio/equivalente en Bs., sin
inventar importes. En pedidos no se pueden seleccionar artículos sin precio;
PostgreSQL valida también esa regla. No cambian precios ni totales históricos.
Prueba de navegador sin escrituras remotas:
`/tests/browser/nullablePrices.html` (arte vacío, controles de pedido y carrito).

### Redirección QR con historial

`20261215100000_qr_redirect_history.sql` añade `Negocios.codigoNegocio` y versiona
`DisenosCodigosQR` con códigos únicos, enlace de redirección y estado
`ACTIVE`/`DELETED`. Conserva el destino del hablador existente y le genera código.
Formato: fecha UTC `YYMMDDHHmmss` + dos dígitos de centésimas + serial del negocio
(mínimo dos dígitos; 100 y siguientes crecen). Secuencia, bloqueo y unicidad
evitan duplicados; no se usa COUNT+1 concurrente ni se reciclan seriales.

`/q/{code}` está reservado para QR. El flujo es UI → `ResolveQrRedirect` →
`QrRedirectRepository` → `SupabaseQrRedirectRepository` → RPC `resolverCodigoQR`,
con el cliente anónimo. Devuelve solamente la URL activa; admite origen físico
sin publicar su documento. Valida destino digital público o enlace HTTP(S)
externo; no expone historial. La UI vuelve a validar antes de redirigir.
Destino digital conserva `shared=qr`; el externo conserva su URL.
Cambiar destino genera otro código y marca el anterior DELETED: hay que
regenerar/reimprimir. El destino inicial de kit ya no está bloqueado.
Pruebas unitarias: `tests/qrRedirect.test.mjs`; flujo real de UI sin acceso remoto:
`/tests/browser/qrRedirect.html` (código inválido, eliminado, error, reintento y redirección).

Las migraciones continúan versionadas en
`../design-app-pwaapp/supabase/migrations/`.
`20261214200000_business_live_slugs.sql` añade `Negocios.slug`, rellena existentes
y asigna nuevos valores desde un trigger con exclusión mutua y unicidad.
Ejemplo: `Cris-papas → crispapas`, siguiente duplicado `crispapas02`.
Solo ASCII minúscula y dígitos, sin espacios, guiones ni símbolos; base hasta
48 caracteres. Si el nombre no contiene caracteres compatibles, usa `negocio`.
El slug permanece estable al renombrar el negocio y no se acepta un slug del
cliente para evitar romper enlaces y QR.

### Origen de visitas

- Copiar/compartir desde la PWA: `?shared=app` → `APP`.
- QR en pantalla o exportado/impreso: `?shared=qr` → `QR`.
- Sin marcador reconocido: `DIRECT`. Vista previa sigue usando el enlace directo.
- `shared=true` se sigue leyendo como `APP` por compatibilidad, sin generar ya
  enlaces con ese valor. Los QR antiguos deben regenerarse para distinguirlos.

La migración `20261214210000_public_design_visit_sources.sql`, aplicada en Supabase,
añade `EstadisticasDisenos.visualizacionesApp`, `visualizacionesQR` y
`visualizacionesDirectas`, y `EventosDisenos.origen`.
El desglose comienza al activar el cambio: los totales históricos se conservan,
los eventos antiguos quedan `UNKNOWN` y no se inventa su origen.

Una visita se registra al abrir el enlace, no al copiarlo, compartirlo o generar
el QR. `APP` conserva también el evento `SHARE`/contador Compartidos existente;
`QR` no cuenta como compartido. Los contadores de origen solo aumentan en `VIEW`,
no al abrir pagos. Son visitas, no personas únicas ni escaneos físicos verificados:
abrir manualmente un enlace marcado `shared=qr` también cuenta en QR.

El cliente inserta eventos; un trigger actualiza los agregados atómicamente en
la misma transacción. Ya no hay lectura/sobrescritura de contadores desde JS,
ni permiso UPDATE de estadísticas para anon/authenticated. Las RLS de eventos
públicos siguen vigentes. IDs estables por evento evitan duplicados en reintentos;
StrictMode/re-renders no duplican una visita durante la apertura.

## Verificación

```sh
npm test
npm run lint
npm run build
```

Pruebas SQL del trigger: `npm run test:db` desde la PWA (PostgreSQL descartable,
sin usar `.env`). Pruebas de integración UI local: `/tests/browser/live.html`
y `../design-app-pwaapp/tests/browser/preview.html` con el Vite de la PWA.

### Resultado de la migración

Ambos builds pasan. Pasan las 9 pruebas de esta app, las suites de pedidos,
BasicEditor y habladores de la PWA y las dos regresiones nuevas de navegador.
La consulta anónima real de diseños con `Negocios.slug` fue verificada sin
registrar métricas ni crear pedidos de prueba.

Fallos preexistentes observados y no modificados:

- Paridad de renderer con PWA: los cambios previos de piezas planas/stickers
  todavía no están sincronizados en el visor. La edición `textValues` sí se
  valida y resuelve en ambos; tiene una prueba funcional independiente.
- `initialBaseline.integration.sql`: checksum esperado de la plantilla preservada
  distinto al actual; las otras 15 pruebas SQL pasan, incluidas slugs y origen de visitas.
- `tests/browser/orders.html`: sus comprobaciones públicas pasan, pero después
  expira la espera de Dashboard. Su pedido fixture está fechado
  `2026-12-12T12:00:00Z` y Dashboard solo muestra pedidos de las últimas 48 horas.

Lint no informa errores; conserva avisos de efectos React en el código migrado.
