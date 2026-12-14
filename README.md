# MDP-Smart-Grid

[Open the latest published 3D simulation](https://lsohaml.github.io/MDP-Smart-Grid/)

A browser-based 3D smart-grid city simulation built with React, Three.js, and React Three Fiber.

The local application simulates building demand, solar and wind generation, battery response, EV charging, and a small four-EV scheduling comparison between exhaustive classical search and depth-one QAOA on a local statevector simulator.

See [the simulation and QAOA method](docs/grid-simulation-and-qaoa.md) for the assumptions, equations, and limits of the model.

All energy and vehicle values are simulated. The QAOA example runs on a classical statevector simulator, not a quantum processor; no quantum advantage is claimed. The project does not connect to or control a real electricity grid.

GitHub Pages publishes the latest version after a push to `main` completes successfully. The link above stays the same as the city is updated.
