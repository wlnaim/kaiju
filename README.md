# Cuida tu Kaiju — prototipo jugable del Mundo 1 (PWA)

Pradera de la Granja con Bombo: 4 niveles, JS vanilla (ES modules), Canvas 2D isométrico y DOM para el HUD.
Sin dependencias y 100% en el cliente (funciona sin conexión e instalable como PWA).

🎮 **Jugar ahora en vivo:** [https://cuida-tu-kaiju.pages.dev](https://cuida-tu-kaiju.pages.dev)

## Capturas de pantalla

| Selección de cuidador | Mapa del Mundo 1 | Historia | Gameplay isométrico |
| :---: | :---: | :---: | :---: |
| ![Selección de cuidador](docs/screenshots/01-personaje.png) | ![Mapa del Mundo 1](docs/screenshots/02-mapa.png) | ![Escena introductoria](docs/screenshots/03-escena.png) | ![Gameplay en Nivel 1](docs/screenshots/04-gameplay.png) |

Diseño fuente: `..\GameDesign\CuidaTuKaiju_Storyboard_GDD.md`.

## Cómo correrlo

```powershell
cd C:\wrk\Personales\CuidaTuKaiju\prototype
python -m http.server 8765
# abrir http://localhost:8765/  (móvil vertical o ventana de escritorio)
```

Sirve cualquier puerto libre (en esta máquina el 8080 está ocupado por otro servicio).
El service worker solo se registra en `localhost`/`127.0.0.1` o HTTPS. Tras la primera carga el juego funciona sin conexión
y Chrome lo ofrece como instalable (`manifest.webmanifest`, iconos 192/512).

## Cómo probarlo

```powershell
cd C:\wrk\Personales\CuidaTuKaiju\prototype
node --test tests/
```

Las pruebas son headless (sin navegador): fórmulas del GDD, puntuación y fichas, banco de quiz, reglas de la grilla,
y un guion que gana (con 3 estrellas) y otro que pierde por cada nivel, más determinismo de la simulación.

## Estructura

| Ruta | Qué hay |
|---|---|
| `src/sim/` | Lógica pura y determinista (sin DOM): `sim.js` (estado, acciones, `step`), `levelLogic.js` (reglas por nivel), `levels.js` (datos), `physics.js`, `score.js`, `quiz.js`, `grid.js`, `world.js`, `config.js` |
| `src/ui/` | `render.js` (Canvas isométrico), `hud.js`, `play.js` (pantalla de juego), `screens.js`, `storage.js` |
| `src/data/` | Escenas (GDD 11) y personajes (GDD 3.1) |
| `assets/scenes/` | Escenas 1–8 recortadas y reducidas a WebP (`tools/prep_scenes.py`) |
| `tools/` | Scripts de un solo uso (`gen_icons.py`, `prep_scenes.py`) |
| `tests/` | `node --test` |

## Interpretaciones del GDD

- N1 ★★★ ("corral cerrado antes del 2.º estirón"): Bombo debe estar dentro del corral antes de los 60 s.

## Controles

Se toca una pieza del catálogo, luego una casilla (vista previa con huella y coste) y se confirma tocando de nuevo la casilla
o con **Construir**. **Deshacer** solo existe en la planificación. En escritorio: `Enter` confirma, `Esc` cancela, `U` deshace, `P` pausa.
El progreso (personaje, estrellas, mejores puntajes, fichas, nivel desbloqueado) se guarda en `localStorage` (`ctk.proto.v1`).
