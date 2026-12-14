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
- El servidor debe servir `index.html` para rutas SPA `/{slug}/{code}`.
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

## Base de datos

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

- `initialBaseline.integration.sql`: checksum esperado de la plantilla preservada
  distinto al actual; las otras 15 pruebas SQL pasan, incluidas slugs y origen de visitas.
- `tests/browser/orders.html`: sus comprobaciones públicas pasan, pero después
  expira la espera de Dashboard. Su pedido fixture está fechado
  `2026-12-12T12:00:00Z` y Dashboard solo muestra pedidos de las últimas 48 horas.

Lint no informa errores; conserva avisos de efectos React en el código migrado.
