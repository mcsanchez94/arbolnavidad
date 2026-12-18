# Árbol de Navidad de los Grados

Árbol de Navidad 3D hecho con [three.js](https://threejs.org/). Cada bola es un grado (medio o superior): al hacer clic se abre por la mitad y sale la foto de grupo de la clase.

## Añadir un grado

1. Guarda la foto en `fotos/` con el nombre del grado, por ejemplo: `2 Desarrollo de Aplicaciones Web.jpeg`. Si empieza por un número, se muestra como curso («2º …»).
2. Ejecuta `actualizar-grados.bat` (doble clic). Genera `js/grados.js`.
3. Sube los cambios a GitHub: la web se actualiza sola en GitHub Pages.

## Probar en local

Las fotos 3D solo se ven a través de un servidor (por ejemplo `python -m http.server`) o en GitHub Pages. Abriendo `index.html` con doble clic funciona todo excepto las fotos que caen del cielo.
