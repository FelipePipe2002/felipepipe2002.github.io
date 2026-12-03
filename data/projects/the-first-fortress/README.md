# The First Fortress

A 3D isometric city-builder and tower-defense game set on a cold fantasy frontier: the player is the young Warden-Governor sent north to found a fort and hold the empire's border against monsters coming out of the wilderness. It began as a text-terminal game, Terminal Defense, and the terminal lives on as an in-game command console.

## Links

* Repository: private while the game is in development

## Where It Is Today

The defense half is a playable prototype, built on a rendering, UI and audio base meant to carry the whole game: an isometric map with a camera you pan, turn and zoom; towers with upgrades and gold costs; enemies that walk a path and are shot at; combat with damage types, status effects and targeting modes. City building, population, research, waves and a campaign are designed and planned.

## Key Features

* Towers and enemies defined in JSON: stats, damage types, effects, upgrades, models, textures and sounds
* Build towers with the mouse or with typed terminal commands (select, place, upgrade, spawn enemies, game speed, pause)
* HTML/CSS-style game UI with RmlUi: HUD, tower list, build menu, tower info and the terminal
* Developer panels with Dear ImGui: frame time, CPU and GPU milliseconds, draw calls, rendering toggles
* Sound effects and music driven by game events
* Hot reload of shaders, UI and sounds while the game runs
* Asset validation, import and packing into a single archive

## Rendering

* Custom Vulkan 1.3 renderer with dynamic rendering and synchronization2
* glTF models with textures, instancing and culling
* Shadow mapping, outlines, see-through and cut-out materials
* Particles and procedural animation
* GPU timing queries and named GPU objects for RenderDoc

## Architecture

The code is built around one rule: layers only look downward, and the game never knows how it is shown.

* **game** simulates towers, enemies, money and health, and includes nothing of the renderer, UI or audio.
* **command** turns a text line into a command and runs it on the game.
* **presentation** is the only layer that knows both sides: it copies the game's state into a per-frame snapshot and builds the UI model, the render scene, and the sounds and effects from it.
* **render**, **ui** and **audio** never include the game or each other.
* **app** owns the window, the renderer, the UI, the audio and the frame loop.

Because the game never depends on the screen, it also runs headless: a `--headless` mode runs the logic, the command route, the UI model builder and a silent audio engine with no window or GPU, and `--validate` checks every asset the data and the UI refer to. Both are used by CI.

## Technology Stack

`C++20` `Vulkan 1.3` `CMake` `GLFW` `vk-bootstrap` `VulkanMemoryAllocator` `GLM` `fastgltf` `RmlUi` `FreeType` `Dear ImGui` `miniaudio` `nlohmann/json` `GLSL` `Python`

## Result

A layered C++ game engine and a playable tower-defense prototype that the city-builder will grow on, with a documented architecture, tooling for assets and UI previews, and a renderer written from the ground up in Vulkan.
