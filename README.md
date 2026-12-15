# KidsGo — demo

App móvil de **transporte escolar compartido** para familias de la Sierra de Madrid (Collado Villalba, Torrelodones, Galapagar, Las Rozas). Conecta a familias del mismo colegio y de la misma zona para que se turnen al llevar a los niños al colegio.

Es una **demo para presentar**: datos ficticios, guardados en un servidor sencillo (Supabase) y compartidos entre dispositivos; sin servicios de pago.

> Las secciones 1 a 7 son la especificación que siguen los agentes `programador` y `revisor` (`.claude/agents/`). Antes de ellas están las instrucciones de uso, las cuentas de la demo, el guion de 3 minutos y las limitaciones.

---

## Cómo usar la demo

Hecha con Next 16 (App Router), React 19, TypeScript, Tailwind 4 y Zustand; las pruebas, con Vitest.

**Requisitos:** Node 20 o superior.

```bash
npm install
npm run dev            # http://localhost:3000
npm run build && npm start   # versión de producción, también en http://localhost:3000
npm test               # pruebas
```

- **Los datos están en Supabase y se comparten entre dispositivos**: lo que haces en un móvil o pestaña aparece en los demás. El navegador guarda el token de sesión de cada pestaña (sessionStorage) y, en localStorage, solo la preferencia de notificaciones de cada usuario; nunca datos de la demo. La demo se actualiza cada ~3 s con la pestaña visible y cada ~15 s con la pestaña oculta (así siguen llegando avisos y notificaciones).
- **Variables de entorno** (solo los nombres; los valores no van al repositorio): `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DEMO_DB_SECRET`, `SESSION_SECRET`, `RESET_CODE` y, opcional, `DEMO_DOC` (con valor `2` en desarrollo, un documento separado del de producción).
- **Cómo obtenerlas:** `vercel env pull .env.local`.
- **Migraciones:** están en `supabase/migrations`.
- **Reiniciar demo** (en Perfil) pide el código de reinicio y **afecta a todos** los que estén probando: vuelve a los datos iniciales y cierra las sesiones de las cuentas creadas.
- **Cada pestaña o dispositivo tiene su propia sesión**, pero comparten los datos. Así puedes tener a una familia en un dispositivo y a la administración en otro, y ver cómo lo que haces en uno aparece en el otro.

## Probar en el móvil

La cámara solo funciona en un contexto seguro (https o localhost); la firma de los QR la hace el servidor y no depende del navegador. Para probar desde el móvil en tu red local: arranca con `npm run dev:https` y abre `https://<IP>:3000`, aceptando el certificado.

## Cuentas de la demo

Salen del selector **"Entrar como…"** de la bienvenida (o se escriben en "Entrar"). **Contraseña de todas: `demo1234`.**

| Nombre | Colegio | Papel en la demo | Email |
| --- | --- | --- | --- |
| Dirección CEIP Los Pinos | CEIP Los Pinos | Administración: aprueba solicitudes, regenera el QR y revisa documentos | direccion.lospinos@ejemplo.com |
| Sergio Ortega Blanco | CEIP Los Pinos | Familia validada y verificada; conductor del grupo "Los Valles - mañanas" (hoy conduce, si es laborable); recibe 2 solicitudes y tiene viajes por valorar | sergio.ortega1@ejemplo.com |
| Hugo Díaz Blanco | CEIP Los Pinos | Familia validada y verificada; del mismo grupo que Sergio (la que recibe los avisos del modo presentación) | hugo.diaz2@ejemplo.com |
| Beatriz Gómez López | CEIP Los Pinos | Familia validada y verificada; del mismo grupo que Sergio | beatriz.gomez3@ejemplo.com |
| Diego Torres Moreno | CEIP Los Pinos | Familia validada, sin grupo, con los 3 documentos en revisión (la administración los verifica) | diego.torres10@ejemplo.com |
| Natalia Gómez Molina | CEIP Los Pinos | Pendiente de validar: no ve a otras familias hasta que la aprueben | natalia.gomez14@ejemplo.com |
| Iván Ramos Navarro | CEIP Los Pinos | Sin solicitud: aún no ha escaneado el QR de su colegio | ivan.ramos16@ejemplo.com |
| Dirección Colegio Sierra Azul | Colegio Sierra Azul | Administración | direccion.sierraazul@ejemplo.com |
| Óscar Pérez Sánchez | Colegio Sierra Azul | Familia validada y verificada; grupo "Peñascales juntos" | oscar.perez1@ejemplo.com |
| Dirección Colegio El Mirlo Azul | Colegio El Mirlo Azul | Administración | direccion.elmirloazul@ejemplo.com |
| Mónica Domínguez Ramos | Colegio El Mirlo Azul | Familia validada, sin coche, identidad en revisión | monica.dominguez1@ejemplo.com |
| Dirección Colegio Monte del Fresno | Colegio Monte del Fresno | Administración | direccion.montedelfresno@ejemplo.com |
| Rubén Sánchez Ruiz | Colegio Monte del Fresno | Familia validada, sin coche, certificado en revisión | ruben.sanchez1@ejemplo.com |

En el selector aparecen además dos familias más por colegio (por ejemplo, Patricia Molina Domínguez y Andrés Molina Navarro en Sierra Azul). Para comprobar el aislamiento entre colegios, entra con una familia de otro colegio y escanea el QR del Colegio Los Pinos: da error.

## Guion de demo (3 minutos)

Prepara **dos pestañas, ventanas o dispositivos lado a lado**: la **A** para las familias y la **B** para la administración (y luego para la familia que recibe los avisos). Cada una tiene su propia sesión.

### Antes de presentar

1. **Reiniciar demo el mismo día** con el código (Perfil → Reiniciar demo): los datos se desplazan a la semana actual y los viajes de hoy salen "vivos". Afecta a todos los que estén probando.
2. Usa **dos pestañas o dos dispositivos** (por ejemplo, el portátil y el móvil). Abre ambos en http://localhost:3000 (o la URL publicada) y deja ambas en la bienvenida.
3. Si quieres avisos del sistema además de los de dentro de la app, actívalos en Perfil → Notificaciones → "Activar avisos del navegador" (hazlo con la familia de la pestaña B, la de Hugo).
4. Comprueba la conexión: el mapa descarga las teselas de OpenStreetMap. Sin internet el mapa sale en gris, aunque todo lo demás funciona.
5. **Si presentas por la tarde:** la ida de hoy (08:30) ya se da por hecha y no se puede cambiar ni empezar. Usa la vuelta (16:00, mientras no haya pasado) o, mejor, el **modo presentación**, que funciona a cualquier hora y cualquier día.

### Pasos

| Tiempo | Pestaña y cuenta | Qué hacer | Qué decir |
| --- | --- | --- | --- |
| 0:00–0:20 | A, sin sesión | Mostrar la bienvenida y "Crear cuenta" (sin completarla) | "KidsGo junta a familias del mismo colegio y la misma zona para turnarse al llevar a los niños." |
| 0:20–0:40 | A: Iván Ramos Navarro (sin solicitud) | "Entrar como…" (o registro rápido con datos inventados) | "Se registra con datos inventados y ubicación solo aproximada. Para ahorrar tiempo entro con una familia que aún no ha pedido entrar." |
| 0:40–1:05 | A | Inicio → "Escanea el QR" → Modo presentación: elegir primero otro colegio (error claro) y luego CEIP Los Pinos | "El QR es propio de cada colegio: el de otro no vale. Con el suyo queda pendiente de validar y no ve a nadie." |
| 1:05–1:20 | B: Dirección CEIP Los Pinos | Colegio → Solicitudes → Aprobar a Iván | "El colegio es quien abre la puerta. Mientras no apruebe, la familia no ve datos de nadie." |
| 1:20–1:45 | A: Iván | Familias: abrir Filtros (distancia, coche, solo verificadas), pasar a Mapa y pulsar "Proponer trayecto" en una familia | "Solo veo familias validadas de mi colegio, con distancia y horarios que coinciden. Propongo y la otra familia acepta o rechaza." |
| 1:45–2:10 | A: Perfil → Cerrar sesión → Sergio Ortega Blanco | Trayectos → "Los Valles - mañanas": Semana (cambiar un conductor, "Repartir automáticamente"), Ruta (punto nuevo) | "Cada día tiene su conductor y el reparto es equilibrado. La línea une los puntos; no es la ruta exacta por calles." |
| 2:10–2:25 | B: Colegio → Verificaciones; A: Inicio de Sergio | B: marcar como verificado un documento de Diego. A: "Valorar" un viaje (estrellas y comentario) | "Solo conducen familias verificadas. Aquí es simulado: no se sube ningún documento real. Tras cada viaje se valora al conductor." |
| 2:25–2:35 | A: Sergio | Chat → conversación del grupo → escribir un mensaje | "Chat por grupo y entre familias; las respuestas son simuladas." |
| 2:35–3:00 | A: Sergio; B: Perfil → Cerrar sesión → Hugo Díaz Blanco | A: Inicio → Modo presentación → "Empezar simulación". Mirar la pestaña B | "En 30 segundos se simula un viaje: el coche recorre la ruta y a cada familia le salta el aviso 'ha subido al coche' y 'ha llegado al colegio'." |

Consejo: haz el cambio de B a Hugo mientras hablas del chat (2:25); los avisos solo saltan en las pestañas con familias del grupo.

## Limitaciones de la demo (atajos conscientes)

- **Sondeo cada 3 s:** no hay tiempo real; los cambios de otros dispositivos tardan hasta ~3 s en verse.
- **Cualquiera puede entrar como una cuenta de ejemplo** (selector "Entrar como…"): no hay autenticación real.
- **Máximo 200 familias registradas** por personas; después, el registro responde "La demo está llena" hasta reiniciar.
- **El proyecto gratuito de Supabase se pausa tras una semana sin uso:** hay que reactivarlo antes de presentar.
- **El QR lo firma el servidor** y el secreto no llega al navegador, pero el secreto QR del seed es una constante del repositorio, válida solo para la demo: no es seguridad de producción.
- **Si dos miembros del mismo grupo usan el modo presentación a la vez, se pisan:** cada simulación nueva borra la anterior del grupo.
- **Ubicaciones aproximadas** a unos 200 m: nunca se guarda ni se muestra la casa exacta.
- **La ruta es una línea recta** entre los puntos; no sigue las calles.
- **Verificación simulada:** no se sube ni se guarda ningún documento; solo cambia el estado.
- **Las respuestas del chat son simuladas** y salen solas unos segundos después.
- **Los datos del seed se desplazan a la semana actual** en el servidor cada vez que se lee la demo, para que siempre haya viajes hoy y en los próximos días. Lo que crean las personas no se desplaza.
- **Una dirección de chat mal codificada** (por ejemplo `/chat/%ZZ`) da error; se arreglaría con un middleware si se publicara.
- **Necesita conexión con el servidor:** sin red la app avisa ("Sin conexión con la demo, reintentando…") y se recupera sola; no hay service worker.

---

## 1. Stack técnico

- **Next.js (App Router) + TypeScript + Tailwind CSS**, como PWA instalable en el móvil.
- **Datos:** servidor en `src/server` + `src/app/api` con un documento en Supabase. El cliente (`src/lib/store.ts`, `zustand`) guarda solo la vista de su usuario y la refresca cada ~3 s. Tipos en `src/lib/types.ts` y datos ficticios en `src/data/seed.ts` (solo en el servidor). **"Reiniciar demo"** (con código) restaura los datos iniciales.
- **Mapas:** Leaflet + `react-leaflet` con teselas de OpenStreetMap (sin clave).
- **QR:** `qrcode` para generar y `html5-qrcode` para escanear con la cámara. Alternativas para la demo: **subir una imagen del QR** o elegir el colegio de una lista "modo presentación".
- **Calendario:** componente propio sencillo (vista semanal).
- **Notificaciones:** toasts dentro de la app + Notification API del navegador si el usuario da permiso.
- **Iconos:** `lucide-react`.

## 2. Datos ficticios (seed)

- 4 municipios: Collado Villalba, Torrelodones, Galapagar, Las Rozas.
- 4 colegios **inventados**, uno por municipio, con coordenadas aproximadas en su municipio y un código QR único cada uno.
- ~15 familias por colegio: nombre del progenitor, hijos (solo nombre y curso), dirección aproximada (punto en el mapa), horarios, si tiene coche y plazas libres, estado de verificación, valoración media.
- Algunos trayectos, turnos y mensajes de chat ya creados para que la demo se vea "viva".
- 1 usuario administrador por colegio.

## 3. Funcionalidades

### 3.1 Registro y acceso
- Pantalla de bienvenida con la marca KidsGo y botones "Crear cuenta" / "Entrar".
- Registro en pasos: datos del progenitor → municipio → colegio → hijos (nombre, curso) → horarios de entrada y salida por día → ¿tienes coche? (plazas libres) → ubicación aproximada de casa en el mapa.
- Acceso simulado (email + contraseña ficticia, sin autenticación real) y selector rápido **"Entrar como…"** para la presentación.

### 3.2 Códigos QR de los colegios
- Cada colegio tiene un **QR propio, único y cerrado** (contiene un token firmado del colegio, no solo su nombre).
- Al escanearlo, la familia **solicita entrar** en la red de ese colegio. Un QR no válido o de otro colegio muestra un error claro.
- La familia queda **"pendiente de validación"** hasta que el centro la aprueba; mientras tanto no ve a las demás familias.
- **Panel del colegio** (rol administrador): ver y descargar/imprimir el QR del centro, regenerarlo, aprobar o rechazar solicitudes y dar de baja familias.

### 3.3 Emparejamiento
- **Lista y mapa** de familias validadas del mismo colegio y la misma zona, con filtros: distancia, tiene coche / necesita plaza, coincidencia de horario, solo verificadas.
- Tarjeta de familia: nombre, insignia de verificación, valoración, distancia, horarios compatibles.
- La familia **elige con quién compartir**: enviar solicitud → la otra acepta o rechaza → se crea un **grupo de trayecto**.

### 3.4 Organización del trayecto
- **Calendario** semanal por grupo: días y horas de ida y vuelta.
- **Mapa** con la ruta, los puntos de recogida y el colegio; se pueden añadir o mover puntos de recogida.
- **Turnos**: conductor por día (manual o reparto automático equilibrado), con el recuento de viajes de cada familia.

### 3.5 Seguridad y confianza
- **Insignia de perfil verificado** con tres comprobaciones: identidad, documentación del vehículo y certificado de delitos de naturaleza sexual. **Flujo simulado**: "Subir documento" → estado "en revisión" → el administrador lo marca como verificado. **No se suben ni se guardan documentos reales**; aviso visible "Demo: verificación simulada".
- Solo las familias verificadas pueden ofrecerse como conductoras.
- **Valoraciones** entre familias (1–5 estrellas + comentario corto) tras cada trayecto completado.
- **Chat interno** por grupo de trayecto y uno a uno, con mensajes ficticios y respuestas simuladas.

### 3.6 Avisos
- El conductor del día tiene botones: "Niño/a recogido" → "Llegada al colegio" (y lo mismo para la vuelta a casa).
- Las otras familias reciben al momento: **"Tu hijo/a ha subido al coche"** y **"Ha llegado al colegio"**, con la hora.
- Historial de avisos por día.
- **Modo presentación:** botón que simula un trayecto completo en ~30 s (un coche se mueve por el mapa y saltan los avisos).

## 4. Diseño

- Mobile-first (ancho de referencia 390px), barra de navegación inferior: **Inicio · Familias · Trayectos · Chat · Perfil**.
- Estilo cercano y de confianza: colores suaves, esquinas redondeadas, iconos claros, tipografía legible.
- En escritorio, la app se muestra dentro de un **marco de móvil centrado**.
- Textos en español, sin tecnicismos.

## 5. Privacidad por diseño (reglas que el revisor comprueba)

- Solo las familias **validadas** de un colegio ven a otras familias de **ese** colegio.
- Un QR de un colegio no da acceso a otro; un QR manipulado o caducado (tras regenerarlo) se rechaza.
- Los menores solo aparecen con nombre y curso, y solo dentro de su grupo de trayecto / colegio.
- Ningún documento real se sube ni se guarda.

## 6. Fases de trabajo

Al final de cada fase: el **revisor** revisa → el **programador** corrige CRÍTICO e IMPORTANTE → resumen y cómo probarlo.

1. **Base:** proyecto, estructura, tipos, almacén, datos ficticios, navegación, marco de móvil.
2. **Registro, QR y panel del colegio.**
3. **Emparejamiento** (lista + mapa + solicitudes).
4. **Trayectos** (calendario, puntos de recogida, turnos).
5. **Confianza** (verificación simulada, valoraciones, chat).
6. **Avisos y modo presentación.**
7. **Pulido final:** revisión completa, accesibilidad, instrucciones de uso y guion de demo de 3 minutos.

## 7. Criterios de aceptación

- `npm install && npm run dev` arranca sin errores; `npm run build` compila sin errores.
- Flujo completo recorrible: registrarse → escanear el QR → ser aprobado por el colegio → encontrar familias → crear un grupo → planificar la semana → hacer un trayecto con avisos → valorar.
- Una familia no validada, o de otro colegio, no ve datos de ese colegio.
- Depende de Supabase (datos compartidos) y, para el mapa, de las teselas de OpenStreetMap; no hay otros servicios externos.
