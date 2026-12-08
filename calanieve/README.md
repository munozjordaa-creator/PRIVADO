# Calanieve: El último faro

Juego de rol y acción en pixel art para móvil, con vista isométrica. Esta carpeta guarda el prototipo jugable de la fase 1 y el arte del manual de creación.

## Jugar al prototipo

- **En Claude:** https://claude.ai/artifact/8BGjCf8y53Uqo55W9FoSwU (es privado: solo lo ves tú hasta que lo compartas).
- **En el ordenador:** abre `prototipo/index.html` con el navegador. Funciona sin instalar nada.

Se juega con el móvil en horizontal. La partida se guarda sola en el navegador.

| Acción | Móvil | Teclado |
|---|---|---|
| Caminar | Arrastrar el pulgar por la mitad izquierda | WASD o flechas |
| Atacar | Mantener pulsada la espada | J o espacio |
| Remolino, Rayo de Luz, Gancho | Botones de colores | 1, 2, 3 |
| Esquivar | Botón azul | K o Mayús |
| Poción | Botón rojo | Q |
| Bolsa | Icono de arriba a la derecha | B |
| Pausa | Icono de pausa | P o Esc |

## Qué tiene la fase 1

- La playa de la Costa con el muelle, el barco varado y el camino a Calanieve.
- Cangrejos de bruma que salen de la arena, con élites que tienen nombre y poderes (rápido, escudo, explosivo).
- Tres habilidades que gastan Luz: Remolino, Rayo de Luz y Gancho.
- Botín: doblones, pociones y cinco familias de armas, comunes y mágicas, con su comparación de daño.
- Niveles y experiencia con las cuentas del capítulo 15 del manual.
- Tres balizas: se encienden quedándose a su lado, curan y son el punto al que vuelves si caes (pierdes el 10 % de los doblones). La tercera hace retroceder la Bruma.
- Tres misiones encadenadas y consejos la primera vez que hacen falta.

## Cómo está hecho

Código JavaScript sin librerías, dibujado en un lienzo de unos 270 píxeles de alto que se amplía por números enteros.

| Archivo | Qué hace |
|---|---|
| `prototipo/js/arte.js` | Fuente de letras e iconos exportados del arte del manual (se genera, no se edita a mano) |
| `prototipo/js/datos.js` | Dibujos de los personajes, colores, armas, rarezas, misiones y las cuentas del juego |
| `prototipo/js/pixel.js` | Herramientas para pintar píxeles, contornos y textos |
| `prototipo/js/sonido.js` | Sonidos sintetizados en el momento |
| `prototipo/js/mundo.js` | El mapa: arena, mar, hierba, decorado, nidos, balizas y la Bruma |
| `prototipo/js/juego.js` | Las reglas: personaje, cangrejos, combate, botín, niveles, misiones y guardado |
| `prototipo/js/dibujo.js` | Dibuja el mundo, los personajes y los efectos |
| `prototipo/js/interfaz.js` | Controles táctiles y de teclado, pantalla de juego, bolsa y pausa |
| `prototipo/js/principal.js` | Arranque, tamaño de pantalla, cámara y bucle del juego |

## Arte del manual

`arte/scripts/` tiene los programas en Python que dibujan las imágenes del manual, y `arte/imagenes/` las imágenes que generan. Para volver a crearlas hace falta Python 3 con Pillow y NumPy:

```
cd calanieve/arte/scripts
python3 map.py
python3 export_js.py
```

`export_js.py` también vuelve a crear `prototipo/js/arte.js`.
