# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Familias** (madres, padres, tutores) de colegios de la Sierra de Madrid (Collado Villalba, Torrelodones, Galapagar, Las Rozas). Usan la app en el móvil, a menudo con prisa: por la mañana antes de salir, en la puerta del colegio o al recoger. Su trabajo: encontrar familias cercanas del mismo colegio, organizar turnos de coche, saber quién conduce hoy, recibir avisos de recogida y llegada, y hablar con el grupo.
- **Administración del colegio** (dirección): aprueba solicitudes de familias, gestiona el QR del colegio y verifica documentos.
- **Público de presentación**: la app se enseña en demos de unos 3 minutos (colegios, posibles socios); debe entenderse e impresionar a la primera. Confirmado por el usuario: uso real y presentación pesan por igual.

## Product Purpose
Conectar a familias del mismo colegio y la misma zona para que compartan coche y se turnen al llevar a los niños al colegio. El éxito es que una familia, sin explicación previa, sepa en segundos quién lleva hoy a su hijo y que llegó bien.

## Positioning
Red cerrada por colegio: solo entran familias validadas por la dirección de su propio colegio (QR firmado del colegio + aprobación). La confianza viene del colegio, no de desconocidos.

## Operating Context
- PWA móvil (Next.js), usada sobre todo en vertical con una mano; en escritorio se muestra dentro de un marco de móvil.
- Flujo: registro en 7 pasos → escanear QR del colegio → pendiente → validada → ver familias, proponer trayecto → grupo con semana, conductor por franja y ruta → viaje con avisos en directo → valorar al conductor.
- Datos compartidos entre dispositivos (sondeo cada ~3 s).
- Modo presentación: simula un viaje completo en unos 30 s.

## Capabilities and Constraints
- Pantallas: bienvenida, entrar, registro, inicio, familias (lista y mapa), trayectos y detalle de grupo, viaje, chat, avisos, perfil, colegio (panel admin), unirse (QR), presentación.
- Mapas Leaflet/OpenStreetMap; QR con qrcode/html5-qrcode; iconos lucide-react.
- Reglas de privacidad en `src/lib`; las pantallas no leen datos directamente. El rediseño no cambia funcionalidad, reglas ni API.
- Datos ficticios; casas aproximadas a ~200 m; los hijos solo se ven dentro de su grupo.

## Brand Commitments
- Solo el nombre **KidsGo** es fijo. Colores, tipografía e iconografía se pueden replantear (decisión del usuario).
- Interfaz solo en español.

## Evidence on Hand
- No hay testimonios, logos de colegios reales, cifras ni fotos reales. No inventarlos. Los colegios del seed son ficticios.

## Product Principles
1. Lo de hoy primero: quién conduce, a qué hora y en qué estado está el viaje.
2. Confianza visible: validación del colegio y verificaciones siempre a la vista, sin alarmismo.
3. Dos toques para lo frecuente: avisos, chat y turno de hoy sin navegar.
4. Explicar con la propia interfaz: cada estado (pendiente, en revisión, sin grupo) dice qué pasa y cuál es el siguiente paso.

## Accessibility & Inclusion
WCAG 2.1 AA: contraste AA, objetivos táctiles ≥44 px, foco visible, estados no solo por color, lector de pantalla. Solo español.
