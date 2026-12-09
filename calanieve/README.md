# Calanieve: El último faro

Juego de rol y acción en pixel art para móvil, con vista isométrica. Esta carpeta guarda el prototipo jugable (la fase 1 y el primer paso de la fase 2) y el arte del manual de creación.

## Jugar al prototipo

- **En Claude:** https://claude.ai/artifact/8BGjCf8y53Uqo55W9FoSwU (es privado: solo lo ves tú hasta que lo compartas).
- **En el ordenador:** abre `prototipo/index.html` con el navegador. Funciona sin instalar nada.

Se juega con el móvil en horizontal. Al empezar una partida escribes el nombre del nieto de Miguel y despiertas en Calanieve, junto al faro. La partida se guarda sola en el navegador.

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
| Hablar, abrir el baúl, viajar desde una baliza, acariciar a Chispa | Botón grande (en el pueblo) o el letrero de abajo | E (en el pueblo, también J o espacio) |
| Pasar la charla y elegir respuesta | Tocar la pantalla y tocar la respuesta | Enter, espacio o E, y 1 a 4 |

En el pueblo no se lucha: el botón de la espada se convierte en el botón para hablar con los vecinos.

## Qué tiene la fase 1

- La playa de la Costa con el muelle, el barco varado y el camino a Calanieve.
- Cangrejos de bruma que salen de la arena, con élites que tienen nombre y poderes (rápido, escudo, explosivo). Al caer no sangran: se deshacen en bruma.
- Cuatro habilidades que gastan Luz: Remolino, Rayo de Luz, Escudo de Luz (absorbe daño unos segundos) y Gancho.
- Chispa, el perro de agua de Miguel: te sigue, trae los doblones que caen cerca y ladra cuando huele un nido escondido (dos veces si hay un élite). No lucha ni recibe daño.
- Botín: doblones, pociones y cinco familias de armas, comunes y mágicas, con su comparación de daño.
- Niveles y experiencia con las cuentas del capítulo 15 del manual. Cada nivel da 5 puntos de atributo: los repartes tú o con «Repartir solo». Desde la fase 2a se recolocan pagando doblones en el taller de la abuela.
- Tres balizas: se encienden quedándose a su lado, curan y son el punto al que vuelves si caes (pierdes el 10 % de los doblones). La tercera hace retroceder la Bruma.
- Tres misiones encadenadas y consejos la primera vez que hacen falta.

## Qué añade la fase 2a: Calanieve

- **El pueblo de Calanieve**, nevado y a salvo de la Bruma: el faro con su haz girando, la plaza con la baliza, la herrería, el taller de la abuela, la taberna, el mercado, el pantalán y casas con chimeneas que echan humo. Las farolas y las ventanas alumbran la nieve.
- **Cinco vecinos con los que hablar**, cada uno con su voz y sus frases: la abuela (recoloca los puntos de atributo), Baldomero el herrero (compra y vende armas), Remedios la tendera (vende pociones), Anselmo el tabernero (cuenta rumores) y Ramón el pescador (cuenta historias). Las charlas salen letra a letra, con un retrato del vecino.
- **La herrería**: seis armas a la venta cerca de tu nivel, algunas mágicas, y la venta de lo que llevas en la bolsa por una cuarta parte de su precio.
- **El baúl del abuelo Miguel**, junto al faro: 24 huecos para guardar armas. Chispa te espera sentada a su lado mientras estás en el pueblo y se deja acariciar.
- **Viajes**: se sale a la Costa por el camino del este y se vuelve por el mismo camino. Desde cualquier baliza encendida se puede viajar a otra (no con cangrejos despiertos cerca).
- **Misiones nuevas**: hablar con la abuela, salir a la Costa, las tres de la fase 1 (cangrejos, balizas y élites) y contárselo a Anselmo en la taberna. Una flecha señala adónde ir.
- **Si caes en la Costa** vuelves a la última baliza que tocaste, también si es la del pueblo.
- **Las partidas de la fase 1 se conservan**: al continuar, apareces en la Costa con tus balizas y tu misión.

## Cómo está hecho

Código JavaScript sin librerías, dibujado en un lienzo de unos 270 píxeles de alto que se amplía por números enteros.

| Archivo | Qué hace |
|---|---|
| `prototipo/js/arte.js` | Fuente de letras e iconos exportados del arte del manual (se genera, no se edita a mano) |
| `prototipo/js/datos.js` | Dibujos de los personajes y de Chispa, colores, armas, rarezas, misiones, habilidades, atributos y las cuentas del juego |
| `prototipo/js/pixel.js` | Herramientas para pintar píxeles, contornos y textos |
| `prototipo/js/sonido.js` | Sonidos sintetizados en el momento |
| `prototipo/js/mundo.js` | Motor de mapas: suelo, decorado, nidos, balizas, la Bruma y el paso de un mapa a otro |
| `prototipo/js/mapa_costa.js` | Genera la Costa: arena, mar, hierba, muelle, barco varado, nidos y balizas |
| `prototipo/js/mapa_pueblo.js` | Genera Calanieve: casas, tiendas, faro, plaza, pantalán, farolas y humo |
| `prototipo/js/vecinos.js` | Los vecinos: dibujos, voces, frases, charlas de las misiones y lo que ofrece cada uno |
| `prototipo/js/juego.js` | Las reglas: personaje, Chispa, cangrejos, combate, botín, niveles, atributos, tiendas, viajes, misiones y guardado |
| `prototipo/js/dibujo.js` | Dibuja el mundo, los personajes y los efectos |
| `prototipo/js/interfaz.js` | Controles táctiles y de teclado, pantalla de juego, bolsa, atributos y pausa |
| `prototipo/js/paneles.js` | Charlas con los vecinos, herrería, baúl y viajes entre balizas |
| `prototipo/js/principal.js` | Arranque, nombre del personaje, tamaño de pantalla, cámara y bucle del juego |

## Capturas

| | |
|---|---|
| ![Calanieve al empezar, junto al faro](prototipo/capturas/pueblo.png) | ![Charla con la abuela](prototipo/capturas/dialogo.png) |
| ![La herrería de Baldomero](prototipo/capturas/herreria.png) | ![Viajar entre balizas](prototipo/capturas/viaje.png) |
| ![Combate en la Costa](prototipo/capturas/combate.png) | ![La bolsa](prototipo/capturas/bolsa.png) |

## Arte del manual

`arte/scripts/` tiene los programas en Python que dibujan las imágenes del manual, y `arte/imagenes/` las imágenes que generan. Para volver a crearlas hace falta Python 3 con Pillow y NumPy:

```
cd calanieve/arte/scripts
python3 map.py
python3 export_js.py
```

`export_js.py` también vuelve a crear `prototipo/js/arte.js`.
