# col-sim: motor de batalha (Claude of Legends, MIT)
Simulador autêntico de tick (20 Hz), determinístico: resultado, eventos e posições vêm da mesma simulação.
- `col-sim.js`: bundle (IIFE `ColSim.createDomSim`) gerado de `dom_sim_entry.ts` + o código do COL (killian01/claude-of-legends, licença MIT, ver `LICENSE-COL-MIT.txt`).
- `map/`: registros do mapa que o motor lê (manifest, gameplay, navigation). Sem modelo 3D.
- Medido em Node: partida 5v5 completa ~70 s de CPU, 33.334 ticks, mesma semente → mesmo checksum (determinístico).
- Substituição de campeões: o COL tem 13 kits; cada campeão do LoL aparece com o kit mais próximo, declarado antes da partida.
