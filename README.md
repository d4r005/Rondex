# Rondex

App Android de recorridos de seguridad para una planta industrial.
*Cada ronda bajo control.*

Verifica que el guardia realmente pasó por cada punto, captura evidencia y entrega
el reporte del turno listo para el jefe de planta.

## Qué incluye

| Módulo | Estado |
|---|---|
| Verificación de puntos por QR / NFC / GPS con sello de hora del servidor | ✅ |
| Modo offline con cola local y sincronización automática | ✅ |
| Checklist por punto (críticos marcados) y foto obligatoria donde aplica | ✅ |
| Detección de escaneo fuera de sitio (alerta automática al supervisor) | ✅ |
| Incidentes con foto, severidad y seguimiento hasta cierre | ✅ |
| Bitácora: novedades, consignas y entrega de turno | ✅ |
| Caseta: visitantes, placas, gafetes y control de llaves | ✅ |
| Botón SOS con cuenta regresiva de 10 s y ubicación | ✅ |
| Reporte de turno en PDF con evidencia | ✅ |
| Panel del supervisor con mapa del sitio y cumplimiento por guardia | ✅ |

## Capturas

Render de la app corriendo a tamaño de teléfono (build web del mismo código React Native).

| Turno | Ronda con plano | Verificación de punto |
|---|---|---|
| ![Turno](docs/capturas/02-turno.png) | ![Ronda](docs/capturas/03-ronda.png) | ![Punto](docs/capturas/04-punto.png) |

| Escaneo QR | Incidente | Seguimiento |
|---|---|---|
| ![Escanear](docs/capturas/05-escanear.png) | ![Incidente](docs/capturas/06-incidente-nuevo.png) | ![Detalle](docs/capturas/07-incidente-detalle.png) |

| SOS | Bitácora | Caseta |
|---|---|---|
| ![SOS](docs/capturas/08-sos.png) | ![Bitácora](docs/capturas/09-bitacora.png) | ![Caseta](docs/capturas/10-caseta.png) |

| Reporte de turno | Panel supervisor | Login |
|---|---|---|
| ![Reporte](docs/capturas/11-reporte.png) | ![Panel](docs/capturas/12-panel.png) | ![Login](docs/capturas/01-login.png) |

## Reporte de turno (PDF)

El reporte sigue el formato de inspección de instalaciones **NAF-GL-EHS-031**:
matriz de los 15 puntos del formato por recorrido, con bloques separados de
buen estado y mal estado, observaciones, más incidentes, hallazgos, evidencia
fotográfica y las firmas de vigilancia y del coordinador de EHS.

- La matriz son los 15 renglones del formato en sus 5 áreas (Perímetro, Oficinas
  Generales, Laboratorio, Comedor y Planta), con una columna de Buen estado y otra
  de Mal estado por cada uno de los 6 recorridos (04:00 a 24:00).
- En la computadora el botón **Imprimir o guardar en PDF** abre el diálogo de
  impresión con el reporte ya formado (de ahí se imprime o se elige *Guardar como
  PDF*). El documento se arma en un iframe aparte: antes se imprimía la pantalla
  de la app, no el reporte.
- En el teléfono el mismo botón genera el PDF y abre el menú para compartirlo o
  guardarlo.
- Una celda vacía significa que el punto no se verificó en ese recorrido; no se
  rellena nada.

## Stack

- Expo SDK 58 / React Native 0.88 / TypeScript
- expo-router (rutas por archivo)
- react-native-svg para el plano de la planta y los anillos de avance
- Supabase (Postgres + RLS + Storage) opcional
- AsyncStorage para estado y cola offline

## Correr la app

```bash
npm install
npx expo start          # QR para Expo Go en el teléfono
npx expo start --android
npx expo start --web    # vista rápida en navegador
```

### Acceso

El personal entra con **número de empleado + PIN**; la app lo traduce a
`empleado.<número>@naf.mx` y valida contra **Supabase Auth**
(`signInWithPassword`). El administrador y el supervisor pueden entrar con su correo
real.

No hay contraseñas ni usuarios escritos en el código: la única fuente de cuentas es
Supabase Auth y la única fuente de roles es `profiles`. Si un usuario no existe en la
base, no puede entrar, y si `profiles.active = false` la app le cierra la sesión.

La app abre en la pantalla de login y recuerda la sesión hasta cerrarla, así que un
guardia ya autenticado sigue capturando sin señal. El rol decide la pantalla inicial:
el administrador y el supervisor entran al panel de la planta, el guardia entra a su
turno.

### Usuarios del sitio (administrador)

En **Usuarios del sitio** (menú lateral en PC, o *Más → Usuarios del sitio* en el
teléfono) el administrador puede:

- dar de alta a una persona con nombre, número de empleado, PIN (mínimo 6 caracteres,
  lo que exige Supabase Auth) y rol;
- reiniciar el PIN de cualquiera;
- desactivar y reactivar el acceso;
- eliminar. Si la persona ya tiene rondas, escaneos o incidentes, la baja es una
  desactivación: borrar el usuario rompería el historial y los reportes.

### Puntos de la ronda (administrador)

En **Puntos de la ronda** se define qué revisa el guardia y en qué orden. Los 15
puntos del formato ya vienen con su nombre bilingüe (español / chino) y su área
bilingüe, igual que el documento, así que el chino se ve en la app y en el
reporte, no solo en los encabezados del PDF.

El plano del sitio son dos dibujos reales de la planta, empaquetados en `assets/`
(se ven igual sin señal) y descritos en `src/lib/plano.ts`:

- **Planta completa** (`plano-general.png`): perímetro, nave, andenes y
  estacionamiento. Es donde viven los 15 puntos de la ruta.
- **Acercamiento** (`plano-detalle-areas.png`): oficinas, laboratorio y comedor,
  las tres áreas interiores donde están 7 de los 15 puntos. Como es otro dibujo y
  no un recorte del general, cada uno de esos 7 puntos lleva su posición propia en
  `DETALLE_POS` (0-100 sobre esa imagen), no la del plano general.

El mapa se dibuja como fondo y encima van los puntos, numerados en el orden de la
ruta y con el color del estado. En el panel y en la ronda el chip **Acercamiento**
cambia de un dibujo al otro. La posición de cada punto en el plano general se
guarda en `map_x` / `map_y` (0-100 sobre la imagen), así que se puede mover sin
tocar el código: al editar un punto, **toca el plano** y el punto se queda donde
tocaste.

Desde ahí se puede:

- agregar un punto con código (`CP-16`), nombre, zona, método (QR, NFC o GPS),
  riesgo, radio GPS, checklist y coordenadas opcionales;
- editar cualquiera de sus datos;
- subirlo o bajarlo en la ruta con las flechas: ese es el orden en que se recorre;
- quitarlo. Si ya tiene verificaciones se desactiva en vez de borrarse, y se
  puede reactivar.

Los cambios se guardan en `checkpoints` y en `route_checkpoints`, así que lo que se
edita aquí es exactamente lo que aparece en la ronda del guardia. Para agregar los
puntos de reunión 1, 2 y 3 basta darlos de alta con su nombre y su checklist.

### QRs de los puntos (administrador)

En **QRs de los puntos** se genera una hoja imprimible con un QR por punto. Se
imprime, se recorta y se pega en el punto físico; el guardia lo escanea con la
cámara desde *Escanear punto*. El QR lleva el código con prefijo `RONDEXX:`
(`RONDEXX:CP-01`), de modo que un QR genérico que solo diga `CP-01` no sirve como
evidencia. Si el punto es NFC o GPS, el QR se puede pegar igual como respaldo
porque el escáner acepta el código escrito a mano.

Estas acciones las ejecuta la función `admin-usuarios` de Supabase, porque crear
cuentas en Auth necesita la llave de servicio y esa llave nunca va en la app. Para
tenerlo funcionando hay que desplegarla una vez:

```bash
supabase functions deploy admin-usuarios
```

La función comprueba que quien la llama sea `admin` en `profiles`, y las políticas de
`supabase/admin.sql` dejan que el administrador mantenga la tabla.

Para capturas o pruebas se puede saltar el login:

```bash
EXPO_PUBLIC_AUTOLOGIN=admin EXPO_PUBLIC_ADMIN_PASS=... npx expo start
```

## Generar el APK

```bash
npm i -g eas-cli
eas login
eas build -p android --profile preview
```

El perfil `preview` de `eas.json` genera un APK instalable (no AAB) con el paquete
`com.naf.rondex`.

## Conectar Supabase

Si el proyecto ya tenía los puntos anteriores de vigilancia, corre una vez
`supabase/migracion-puntos-formato.sql`: borra esos puntos, deja la ruta en 6
recorridos de 4 h y carga los 15 del formato.

1. Crea el proyecto y ejecuta `supabase/schema.sql` en el SQL Editor.
   Crea las tablas, políticas RLS, el seed de los 15 puntos del formato y el trigger
   antifraude.
2. Copia `.env.example` a `.env` y llena:

```
EXPO_PUBLIC_SUPABASE_URL=https://tuproyecto.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

3. Crea los usuarios del personal con `supabase/usuarios.sql` en el mismo SQL
   Editor. Es idempotente y deja a Laura y a los dos guardias en Auth y en
   `profiles` (la app necesita esa fila para el uuid de `scans.guard_id`).

Sin esas variables la app funciona en **modo local**: todo se guarda en el
dispositivo y la cola queda pendiente.

### Qué se lee y qué se escribe

- **Al arrancar y al iniciar sesión** la app trae de Supabase el sitio, los puntos,
  la ruta y el perfil (`src/lib/remote.ts`). Si mañana editas un punto o agregas uno
  en la base, aparece en la app al refrescar. Si no hay red, se queda el catálogo
  guardado en el dispositivo y la pantalla *Más* muestra `local` en vez de `Supabase`.
- **Al capturar** todo entra a la cola local (`src/lib/queue.ts`) con ids locales.
  Al vaciarla, `src/lib/ids.ts` traduce guardia, ronda y sitio a sus uuid y manda
  `client_id` para que un reintento no duplique el registro.
- La ventana de la ronda se calcula con `frequency_min` de la ruta: con 120 min
  salen 6 recorridos de 4 h (04:00, 08:00, 12:00, 16:00, 20:00 y 24:00), y la ronda
  se crea sola en Supabase la primera vez que
  se envía un escaneo de esa ventana.

## Estructura

```
app/
  (tabs)/index.tsx      Turno: ronda en curso, siguiente punto, acciones rápidas
  (tabs)/ronda.tsx      Ruta completa con plano de la planta
  (tabs)/bitacora.tsx   Libro de novedades y entrega de turno
  (tabs)/caseta.tsx     Visitantes, placas y llaves
  (tabs)/mas.tsx        Cuenta, estado del dispositivo, sincronización
  punto/[id].tsx        Verificación: checklist, foto, GPS, nota
  escanear.tsx          Cámara QR + validación manual
  incidente/nuevo.tsx   Reporte de incidente
  incidente/[id].tsx    Seguimiento del incidente
  sos.tsx               Alerta de auxilio
  reporte.tsx           Reporte de turno y PDF
  panel.tsx             Vista supervisor
src/
  lib/store.tsx         Estado, sesión y acciones
  lib/queue.ts          Cola offline
  lib/seed.ts           Catálogo de respaldo (15 puntos del formato)
  lib/admin.ts          Altas y bajas de usuarios (función admin-usuarios)
  lib/plano.ts          Planos (general y acercamiento) y posición de los puntos en cada uno
  app/admin/usuarios.tsx  Pantalla de usuarios del administrador
  components/PlantMap.tsx  Plano de la planta con los puntos encima (general o acercamiento)
supabase/schema.sql
supabase/usuarios.sql
```

## Sitio de PC (web)

El mismo código corre en el navegador y se publica en **https://rondex-8ud.pages.dev**.

En ventana ancha (≥ 1024 px) la app cambia de armazón: la navegación pasa a una
barra lateral fija, el contenido se centra a 1180 px, el panel del supervisor se
arma en dos columnas y el login se abre en dos paneles. En teléfono o ventana
angosta se queda el diseño móvil con pestañas abajo, así que un solo despliegue
sirve para PC y para celular.

```bash
npm run export          # genera dist/ (SPA con index.html único)
```

`public/_redirects` viaja al build y le dice a Cloudflare Pages que devuelva
`index.html` en cualquier ruta (`/* /index.html 200`), necesario porque el sitio
es una SPA con rutas como `/panel` o `/ronda`.

### Cloudflare Pages

| Ajuste | Valor |
|---|---|
| Repositorio | `d4r005/Rondex` · rama `main` |
| Build command | `npm run export` |
| Output directory | `dist` |
| Variable (opcional) | `NODE_VERSION=22` |

Cada push a `main` republica el sitio. Para probar el build en local:

```bash
npm run export && npx serve dist
```

### Supabase del sitio de PC

Proyecto `ucncwndczujthcooamxl` (`https://ucncwndczujthcooamxl.supabase.co`).
La llave `sb_publishable_…` va en el cliente. Ya están ejecutados en el SQL Editor
`supabase/schema.sql` (tablas, RLS y seed de los 15 puntos) y `supabase/usuarios.sql`
(Laura y los dos guardias en Auth + `profiles`), así que la app lee el catálogo real
y escribe la operación contra Supabase.

## Antifraude

- La hora que cuenta es la del servidor (`scans.server_time`), no la del teléfono.
- Cada verificación guarda distancia al punto y precisión del GPS.
- Si la distancia supera el doble del radio permitido, el trigger crea un incidente
  de severidad alta automáticamente.
- Los puntos con `requires_photo` no dejan registrar sin evidencia.
- Sugerencia siguiente: QR firmado por servidor (token rotativo) para evitar códigos
  impresos clonados.

## Reporte de turno en PDF

El PDF se arma en el dispositivo (`expo-print`) con la ronda que está en pantalla:

- puntos verificados, zona y método, con la **hora del servidor** (`scans.server_time`)
  cuando el escaneo ya se sincronizó; si no, se marca con `*` que la hora es del equipo;
- **distancia real al punto** cuando hay GPS y coordenadas del punto, o `sin GPS`;
- incidentes del turno e hallazgos abiertos, leídos de la base;
- evidencia fotográfica de los puntos que tienen foto.

Las fotos se adjuntan cuando su `photo_url` es una URL de Storage. Mientras la
evidencia viva solo en el teléfono, el PDF la incluye en ese dispositivo pero no en
otro equipo: subirla a Storage sigue pendiente.

## Pendientes para producción

- Push de incidentes críticos al supervisor (expo-notifications + trigger en Postgres).
  Hoy el incidente entra a la base y se ve en el panel, pero nadie recibe aviso.
- NFC nativo con `react-native-nfc-manager` (requiere build propio, no Expo Go).
- Firma del guardia en el cierre de turno y exportación a Excel para el corporativo.
- Subir la foto de evidencia a Storage: hoy viaja la ruta local del archivo en
  `photo_url`, que no sirve fuera del teléfono.
- Coordenadas (`checkpoints.lat/lng`) y `radius_m` de los 15 puntos: sin ellas la app
  no puede comprobar que el guardia estuvo en sitio; hoy la columna GPS dice
  "sin coordenadas".
- `routes.random_offset` está en la base pero la app todavía no lo usa: las ventanas de
  ronda son fijas cada `frequency_min` minutos.
- La función `admin-usuarios` ya está desplegada en el proyecto; si se cambia el
  código hay que volver a desplegarla.
