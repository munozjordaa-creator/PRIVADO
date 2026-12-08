# Calanieve: El último faro

Juego de rol y acción en pixel art para móvil, con vista isométrica. Esta carpeta guarda el prototipo jugable de la fase 1 y el arte del manual de creación.

## Jugar al prototipo

- **En Claude:** https://claude.ai/artifact/8BGjCf8y53Uqo55W9FoSwU (es privado: solo lo ves tú hasta que lo compartas).
- **En el ordenador:** abre `prototipo/index.html` con el navegador. Funciona sin instalar nada.

Se juega con el móvil en horizontal. Al empezar una partida escribes el nombre del nieto de Miguel. La partida se guarda sola en el navegador.

| Acción | Móvil | Teclado |
|---|---|---|
| Caminar | Arrastrar el pulgar por la mitad izquierda | WASD o flechas |
| Atacar | Mantener pulsada la espada | J o espacio |
| Remolino, Rayo de Luz, Escudo de Luz, Gancho | Los cuatro botones de colores alrededor de la espada | 1, 2, 3, 4 |
| Esquivar | Botón azul | K o Mayús |
| Poción | Botón rojo | Q |
| Repartir atributos | Tocar el nivel, arriba a la izquierda | C |
| Bolsa | Icono de arriba a la derecha | B |
| Pausa | Icono de pausa | P o Esc |

## Qué tiene la fase 1

- La playa de la Costa con el muelle, el barco varado y el camino a Calanieve.
- Cangrejos de bruma que salen de la arena, con élites que tienen nombre y poderes (rápido, escudo, explosivo). Al caer no sangran: se deshacen en bruma.
- Cuatro habilidades que gastan Luz: Remolino, Rayo de Luz, Escudo de Luz (absorbe daño unos segundos) y Gancho.
- Chispa, el perro de agua de Miguel: te sigue, trae los doblones que caen cerca y ladra cuando huele un nido escondido (dos veces si hay un élite). No lucha ni recibe daño.
- Botín: doblones, pociones y cinco familias de armas, comunes y mágicas, con su comparación de daño.
- Niveles y experiencia con las cuentas del capítulo 15 del manual. Cada nivel da 5 puntos de atributo: los repartes tú o con «Repartir solo», y puedes recolocarlos pagando doblones (en el juego completo se hará en el taller de la abuela).
- Tres balizas: se encienden quedándose a su lado, curan y son el punto al que vuelves si caes (pierdes el 10 % de los doblones). La tercera hace retroceder la Bruma.
- Tres misiones encadenadas y consejos la primera vez que hacen falta.

## Cómo está hecho

Código JavaScript sin librerías, dibujado en un lienzo de unos 270 píxeles de alto que se amplía por números enteros.

| Archivo | Qué hace |
|---|---|
| `prototipo/js/arte.js` | Fuente de letras e iconos exportados del arte del manual (se genera, no se edita a mano) |
| `prototipo/js/datos.js` | Dibujos de los personajes y de Chispa, colores, armas, rarezas, misiones, habilidades, atributos y las cuentas del juego |
| `prototipo/js/pixel.js` | Herramientas para pintar píxeles, contornos y textos |
| `prototipo/js/sonido.js` | Sonidos sintetizados en el momento |
| `prototipo/js/mundo.js` | El mapa: arena, mar, hierba, decorado, nidos, balizas y la Bruma |
| `prototipo/js/juego.js` | Las reglas: personaje, Chispa, cangrejos, combate, botín, niveles, atributos, misiones y guardado |
| `prototipo/js/dibujo.js` | Dibuja el mundo, los personajes y los efectos |
| `prototipo/js/interfaz.js` | Controles táctiles y de teclado, pantalla de juego, bolsa, atributos y pausa |
| `prototipo/js/principal.js` | Arranque, nombre del personaje, tamaño de pantalla, cámara y bucle del juego |

## Arte del manual

`arte/scripts/` tiene los programas en Python que dibujan las imágenes del manual, y `arte/imagenes/` las imágenes que generan. Para volver a crearlas hace falta Python 3 con Pillow y NumPy:

```
cd calanieve/arte/scripts
python3 map.py
python3 export_js.py
```

`export_js.py` también vuelve a crear `prototipo/js/arte.js`.
