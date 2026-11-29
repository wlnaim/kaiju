// Punto de entrada para `node --test tests/` (Node 22+ trata el argumento como ruta de archivo, no como carpeta).
// Tambien funciona `node --test` sin argumentos: descubre cada *.test.js por separado.
import './physics.test.js';
import './score.test.js';
import './quiz.test.js';
import './grid.test.js';
import './levels.test.js';
