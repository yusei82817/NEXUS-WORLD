# NEXUS WORLD — Yaizu City Prototype

NEXUS WORLD is the open-world foundation for the NESA EXAS project.

## Current build: Yaizu City

The first detailed area is a browser-based, stylized prototype of Yaizu City, Shizuoka, Japan.

- A broad Suruga Bay coastline and sandy shore
- A simplified Yaizu Port with quays, piers, warehouses and small fishing vessels
- A station district, rail corridor, road grid and low-rise urban blocks
- Gentle northern terrain and a tree belt
- Third-person and first-person camera modes
- WASD movement, mouse camera control, jumping and sprinting
- Region, coordinates, compass and in-world clock HUD

**Geographic accuracy note:** this build uses a hand-authored first-pass layout for gameplay prototyping. It is not yet an exact reproduction of surveyed coastlines, road alignments, parcels or individual buildings. The next data pass can use the Yaizu City open-data catalog and official Geospatial Information Authority of Japan (GSI) base-map/elevation data.

## Controls

| Input | Action |
|---|---|
| W / A / S / D | Move |
| Mouse | Look around |
| Space | Jump |
| Shift | Sprint |
| V | Switch first-/third-person view |
| Esc | Pause / release mouse |

## Run

Open the repository through GitHub Pages or another static web host. Three.js is loaded from jsDelivr, so an internet connection is required. No build step or Node.js is required.

## Data references for future accurate mapping

- Yaizu City open data: https://www.city.yaizu.lg.jp/life/digital-cityoffice/open-data.html
- Yaizu City topographic map downloads: https://www.city.yaizu.lg.jp/life/sumai-kenchiku/tochi/tikeizukoukai.html
- GSI Fundamental Geospatial Data: https://service.gsi.go.jp/kiban/
- GSI base-map data description: https://service.gsi.go.jp/kiban/app/help/

Check each dataset's terms and attribution requirements before redistribution or commercial use.

## Performance

The terrain mesh uses a moderate grid and city buildings use instancing to reduce draw calls. Performance still depends on the browser and graphics hardware.


## Yaizu DM map import

The Yaizu scene now accepts the user-provided fixed-record DM map from the title screen.
Choose `level_15000.dm` in the DM import control before entering the world. The importer reads the 84-byte DM records, converts the map's local coordinate offsets to a station-centred scene in metres, and renders building footprints, road-edge lines, railway lines, and water-edge lines.

This first import pass is a 5.6 km × 5.6 km playable window centred approximately on Yaizu Station. Building heights are visual estimates because this 2D DM source does not provide building height attributes. Terrain elevation and exact walkable-road surfaces are not reconstructed yet. The file must be selected locally in the browser each time; it is not uploaded to the repository.
