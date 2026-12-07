# Dirección de Arte: Estilo Low Poly de Alto Detalle

## 1. Visión General del Estilo

El estilo visual del juego se define por el uso de **geometría angular visible** (polígonos de baja resolución) combinada con una **altísima densidad de elementos en escena** para generar una sensación de "alto detalle". No se busca un suavizado de superficies, sino resaltar las facetas de los modelados para crear escenarios vivos, táctiles y estilizados con apariencia de diorama o maqueta en miniatura.

## 2. Pilares Visuales

### Geometría Visible

* Todos los modelos mantienen caras poligonales marcadas y aristas definidas (*flat shading* o suavizado mínimo).
* Aplica de manera uniforme al terreno (islas flotantes, montañas, acantilados), la vegetación y las estructuras arquitectónicas.

### Iluminación y Sombreado

* Se emplea una iluminación muy contrastada y direccional diseñada específicamente para resaltar las distintas facetas de los polígonos y dar volumen a la escena.
* Uso de oclusión ambiental (*Ambient Occlusion*) y sombras suaves proyectadas para anclar los micro-detalles al terreno.

### Densidad de Micro-detalles

* El alto nivel de detalle se logra mediante la acumulación de pequeños objetos dispersos y texturas simuladas por la propia geometría, en lugar de depender de texturas fotorrealistas.
* Incluye vegetación densa (arbustos, flores, hierba), partículas ambientales (luciérnagas, polvo, espuma), rocas pequeñas, vallas, puentes, faroles, puestos de mercado y detalles arquitectónicos en tejados y fachadas.

### Naturaleza y Agua Estilizada

* Los elementos orgánicos como árboles, copas, arbustos y nubes se simplifican en formas geométricas limpias y reconocibles.
* El agua se representa mediante sombreadores (*shaders*) vibrantes, estilizados y reflectantes que aportan dinamismo, brillo y contraste al entorno.

## 3. Propuestas de Paletas de Colores

Las siguientes paletas permiten definir distintos biomas, momentos del día o atmósferas narrativas manteniendo la coherencia del estilo artístico.

### 3.1. Paleta Aventurera / Fantasía

Ideal para mundos de exploración, aldeas vibrantes y fantasía clásica. Se caracteriza por un alto contraste entre una naturaleza viva y rocas/maderas cálidas.

* **Colores principales (Referencia HEX):**
  * **Verde hierba:** `#6CC437`
  * **Turquesa (agua):** `#20D3C2`
  * **Tierra / Rocas cálidas:** `#D98E32`
  * **Terracota (madera / tejados):** `#C25B3F`
  * **Azul cielo:** `#87CEFA`
  * **Gris piedra:** `#8E9297`
* **Aplicación en escena:** El terreno y las copas de los árboles dominan con verdes saturados y luminosos, mientras que las construcciones de madera y tejados resaltan en tonos cálidos de terracota y amarillo. Los ríos y cuerpos de agua destacan en turquesa brillante, creando un ambiente acogedor y energético.

### 3.2. Paleta Otoñal / Crepuscular

Evoca una atmósfera cálida, pausada o misteriosa. Es ideal para aldeas, bosques en el ocaso o zonas con un tono más melancólico.

* **Colores principales (Referencia HEX):**
  * **Terracota / Rojo apagado:** `#B84A39`
  * **Naranja óxido:** `#CC6324`
  * **Marrón oscuro / Madera:** `#543828`
  * **Verde pino oscuro:** `#2E4F32`
  * **Azul verdoso (agua apagada):** `#3F7373`
  * **Gris ceniza:** `#999999`
* **Aplicación en escena:** El follaje transita hacia rojos, naranjas óxido y amarillos ocres, reduciendo la presencia de verdes brillantes. Las edificaciones adoptan tonos de madera más oscuros y sombras profundas, mientras que el agua adquiere un azul verdoso sobrio y la iluminación general se tiñe de un resplandor cálido de atardecer.

### 3.3. Paleta Fantasía Helada / Costera

Perfecta para ambientes frescos, islas flotantes invernales, paisajes de alta montaña o zonas costeras de agua cristalina.

* **Colores principales (Referencia HEX):**
  * **Azul gélido:** `#A8D8F0`
  * **Turquesa profundo:** `#1B7A8C`
  * **Blanco / Nieve:** `#F4F7FA`
  * **Gris azulado:** `#586E7D`
  * **Verde pino:** `#2F5D46`
  * **Arena pálida:** `#DFCDA9`
* **Aplicación en escena:** La nieve blanca y el azul gélido cubren los terrenos, tejados y copas de los árboles. La arquitectura y las rocas se inclinan hacia grises azulados fríos, contrastando con el verde pino oscuro de la vegetación resistente y el turquesa profundo de los ríos y bloques de hielo.

## 4. Resumen Comparativo de Paletas

| Paleta | Atmósfera / Uso Ideal | Colores Dominantes | Tono de Iluminación |
| :--- | :--- | :--- | :--- |
| **Aventurera / Fantasía** | Exploración, aldeas vibrantes, mundos de fantasía | Verde hierba, turquesa, terracota, tierra/rocas | Brillante, cálida y de alto contraste |
| **Otoñal / Crepuscular** | Bosques al ocaso, entornos pausados o misteriosos | Rojo apagado, naranja óxido, marrón oscuro, azul verdoso | Cálida, tamizada y con sombras densas |
| **Fantasía Helada / Costera** | Paisajes invernales, alta montaña, islas frescas | Blanco/nieve, azul gélido, turquesa profundo, gris azulado | Fría, limpia y cristalina |

---

## 5. Diseño de Interfaz (UI) y Experiencia de Usuario (UX)

La interfaz adopta un enfoque **táctil y orgánico**, diseñado para sentirse como una extensión física del mundo Low Poly en lugar de una capa plana superpuesta. Se toma como referencia principal la línea visual del **Archipiélago de Fantasía (Opción 1B)**.

### 5.1. Lenguaje Visual y Materiales de UI

* **Geometría y Bordes:** Se evitan las esquinas completamente redondeadas. Los paneles y botones utilizan bordes biselados, cortes angulares (chaflanes) y siluetas irregulares que imitan tablones de madera tallada, bloques de piedra y hojas de pergamino.
* **Detalles Orgánicos:** Los marcos incorporan cuerdas en las esquinas, musgo, pequeñas enredaderas y gemas incrustadas (esmeralda o turquesa) que funcionan como indicadores visuales de estado o interacción.
* **Profundidad y Contraste:** Los contenedores de texto largo utilizan fondos de pergamino claro o madera/piedra con alta opacidad (85%-95%) para garantizar una lectura cómoda sobre la alta densidad de detalles del escenario 3D.

### 5.2. Arquitectura de Menús y Navegación Interna

#### A. Menú de Selección de Nivel / Mapa del Archipiélago
* **Diorama Interactivo:** El mapa es una vista abierta de múltiples islas flotantes en 3D que representan distintos biomas (ej. *El Templo de Antria*, *El Campamento del Bosque*, *El Valle del Molino*, *El Pico Helado*), conectadas entre sí mediante puentes colgantes, barcos voladores y globos aerostáticos.
* **Tarjeta de Zona Activa:** Al seleccionar una isla, se despliega un panel flotante de madera y pergamino que muestra una miniatura del bioma, el porcentaje de progreso, el contador de coleccionables (ej. `2/3`) y el nivel de dificultad representado con estrellas.

#### B. Ventana de Detalles del Personaje y Estadísticas RPG
* **Contenedor Principal:** Panel lateral derecho enmarcado en troncos de madera atados con cuerdas sobre un fondo de pergamino cálido, encabezado por un cartel de piedra con el título/clase (*Expedicionario*).
* **Retrato y Barras de Estado:** A la izquierda se ubica el retrato estilizado del personaje dentro de un marco de piedra; a la derecha, su nivel y barras segmentadas de fácil lectura para **Vida** (verde/corazón), **Energía** (azul/rayo) y **Experiencia** (amarillo).
* **Atributos y Equipamiento:** Lista clara de estadísticas acompañadas de iconos temáticos (Fuerza, Destreza, Sabiduría) y, en la base del panel, una bandeja de piedra biselada con ranuras cuadradas para el equipamiento rápido (espada, brújula, poción, mapa).

#### C. Barra de Navegación Inferior (Pestañas) y Acciones Globales
* **Pestañas de Navegación:** Ubicadas en la parte inferior central como grandes bloques de madera/piedra con iconos ilustrativos y etiquetas claras: **Menú**, **Mapa**, **Diario**, **Inventario**, **Habilidades** y **Opciones**.
* **Estado Activo (Feedback Visual):** La pestaña seleccionada se destaca con un resplandor verde vibrante en el borde y detalles de enredaderas, diferenciándola inmediatamente del resto.
* **Acciones de Salida y Retorno:** Situadas en la esquina inferior derecha con una jerarquía cromática clara: el botón de retorno (**Volver al juego**) utiliza piedra y verde hierba para invitar a continuar, mientras que la acción destructiva (**Salir de expedición**) emplea madera oscura y rojo terracota.

### 5.3. Tipografía e Iconografía

* **Tipografía:** Títulos con estilo aventurero, contornos gruesos y acabado en relieve (piedra/madera). Textos de estadísticas, botones y descripciones en una fuente *Sans-Serif* geométrica, limpia y ligeramente condensada para maximizar la legibilidad.
* **Iconografía:** Iconos ilustrados con facetas limpias y sombreado estilizado que mantienen la coherencia cromática con el mundo 3D (armas, brújulas, libros, mochilas, pergaminos y engranajes).