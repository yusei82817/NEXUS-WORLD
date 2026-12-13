# NEXUS WORLD — Open World Prototype

NEXUS WORLD is being rebuilt from a browser-based music guide into a 3D open-world exploration prototype for the NESA EXAS project.

## Current prototype

- Procedurally generated rolling terrain, hills, coastline and sea
- Forests, rocks, a small village and floating islands
- Third-person and first-person camera modes
- WASD movement, mouse camera control, jumping and sprinting
- Region, coordinates, compass and in-world clock HUD
- Browser-native delivery with HTML, CSS, JavaScript and Three.js

## Controls

| Input | Action |
|---|---|
| W / A / S / D | Move |
| Mouse | Look around |
| Space | Jump |
| Shift | Sprint |
| V | Switch first-/third-person view |
| Esc | Pause / release mouse |

Click **ENTER WORLD** to begin. The game uses pointer lock, so the mouse is captured while exploring.

## Run

Open the repository through GitHub Pages or another static web host. The Three.js module is loaded from jsDelivr, so an internet connection is required.

No build step, Node.js, or local server setup is required for the published static site.

## Project direction

This is an initial playable foundation, not the completed NESA EXAS universe. Future systems can be layered onto the world: streamed regions, detailed real-world-inspired locations, editable interiors, player housing, NPCs, creatures, vehicles, creation tools and multiplayer.

The current terrain is procedural and stylized. It does not yet reproduce real-world geography or real buildings.

## Performance

The renderer caps device pixel ratio at 1.5 and uses instanced foliage to keep the prototype relatively lightweight. Performance will still depend on the browser and graphics hardware.
