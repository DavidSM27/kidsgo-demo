---
version: 1
slug: "src-app"
primary_target: "src/app"
related_targets: ["src/components"]
---

## Scope
Toda la app KidsGo (src/app y src/components). Modo: Operate. Público: familias con prisa en el móvil y presentaciones de 3 minutos (pesan igual). Tarea principal: saber quién lleva hoy a los niños y que llegaron; organizar turnos; hablar con el grupo.

## Direction contract
THESIS: Cada familia es un gomet de color; la semana se lee como el tablero de turnos de clase de Infantil («¿quién lleva hoy?»). Rechaza la app de movilidad genérica de tarjetas grises con un azul de acento.
OWN-WORLD: Fondo blanco cartulina (#fff) sobre un gris azulado muy claro de marco; tinta azul marino (#1d2a44) para texto y la barra; cuatro colores de gomet planos (rojo, amarillo, azul, verde, más dos de apoyo) que solo marcan familias y estados, nunca decoración. Tipografía Rubik (redondeada, una familia, escala 1.2). Gomets = círculos planos con iniciales; check de "hecho" como gomet verde con tic. Bordes de 2 px en marino a baja opacidad, radios de 16 px, sombras suaves con desplazamiento.
STORY: Al abrir, la familia ve en un vistazo el viaje de hoy (conductor como gomet grande, hora, estado), sabe qué toca hacer y llega a avisos, chat y turnos en dos toques.
FIRST VIEWPORT: Inicio: barra superior marino con KidsGo, colegio y campana de avisos; tarjeta «Hoy» a todo el ancho con el gomet del conductor (56 px), ida/vuelta con hora y estado; debajo la semana del grupo en fila de 5 días con un gomet por franja (hoy resaltado); acción principal según estado (pendiente, sin grupo, conduce hoy). Navegación inferior estándar de 4-5 pestañas.
SIGNATURE MOVE: El tablero de gomets: la semana del grupo como rejilla día × franja con un gomet por conductor; la ruta y el progreso del viaje como línea con paradas, cada parada con el gomet de su familia que se "pega" (escala con rebote corto) al recogerse.
FORM: candidata 7 de 7 de mi lista; seed:769d5b1f147543dd
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
