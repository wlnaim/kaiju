// Banco de mini-quiz del Mundo 1 (GDD 6.4 y 12). Solo hechos presentes en el GDD.
// Las 3 primeras con respuesta oficial del banco; las otras 5 usan hechos de las secciones 4.2, 6.3, 7 y 11.
// Cada pregunta tiene 3 opciones; `answer` es el indice de la correcta.

export const QUESTIONS = {
  peso: {
    q: 'Si Bombo crece 10 veces en todo, ¿cuánto más pesa?',
    options: ['10 veces', '100 veces', '1.000 veces'],
    answer: 2,
    why: 'El peso depende del volumen: 10 x 10 x 10 = 1.000.',
  },
  patas: {
    q: 'Bombo pesa 1.000 veces más. ¿Cuánto más fuertes son sus patas?',
    options: ['10 veces', '100 veces', '1.000 veces'],
    answer: 1,
    why: 'Los huesos crecen con la sección (10 x 10 = 100): pesa mil veces más y sus patas solo son cien veces más fuertes.',
  },
  losa: {
    q: '¿Qué aguja bajará al reforzar el suelo con una losa?',
    options: ['La de los huesos', 'La del terreno', 'Las dos por igual'],
    answer: 1,
    why: 'La losa sube la capacidad q del terreno: baja la carga del terreno, pero los huesos siguen igual.',
  },
  lago: {
    q: '¿Por qué el lago protege sus huesos?',
    options: [
      'El agua enfría sus huesos',
      'El empuje del agua sostiene gran parte de su peso',
      'El fondo del lago es más duro que el pasto',
    ],
    answer: 1,
    why: 'Como en las ballenas: el agua carga su peso (f = 0,93) y alivia terreno y huesos.',
  },
  piel: {
    q: '¿Por qué un gigante se enfría peor que un cachorro?',
    options: ['Tiene menos piel por cada kilo', 'Respira más despacio', 'Su sangre es más caliente'],
    answer: 0,
    why: 'Produce calor en todo su volumen, pero solo lo suelta por la piel: 10 veces menos piel por kilo.',
  },
  kcal: {
    q: '¿Cuántas kcal necesita Bombo al día?',
    options: ['~10 mil', '~10 millones', '~10 mil millones'],
    answer: 1,
    why: 'Come lo mismo que un pueblo de cinco mil personas: ~10 millones de kcal al día.',
  },
  cola: {
    q: 'Su cola, cuando la mueve contento, pesa más o menos como...',
    options: ['10 autos', '1.000 autos', '1 millón de autos'],
    answer: 1,
    why: 'La cola de Bombo pesa ≈ 1.000 autos: por eso el cariño destruye granero, cerca y casa.',
  },
  caos: {
    q: '¿Qué te muestra el medidor de Caos?',
    options: [
      'Cuánta hambre tiene Bombo',
      'Qué personas y edificios quedarían dentro del arco de la cola',
      'Qué tan caliente está el suelo',
    ],
    answer: 1,
    why: 'Es un pronóstico: personas, edificios y vehículos dentro del arco de la cola. Eliges desde dónde saludar y a quién evacuar.',
  },
};
