# MHU Work Map prototype

English | [Suomi](README.fi.md)

A browser-based map prototype for tracking observations and outstanding tasks in a Finnish road maintenance contract. It was inspired by the practical challenge of keeping track of work across a large contract area.

**[Open the public demo](https://veetinurminen8-pixel.github.io/mhu-tyokartta/?demo=1)** — no sign-in required. Use the language selector at the top to switch between Finnish and English.

> **Prototype only:** Do not enter real or confidential information. Tasks are stored in the current browser and are not shared or synchronised between users. The regular view's browser-side sign-in is not a security mechanism.

## Features

- View open tasks and contract roads on an interactive map.
- Add observations by selecting a location near a contract road; choose a task type, description, photo, road side and traffic sign where applicable.
- Edit tasks or mark them complete from the task list or map. Completed tasks are removed from the open list and map.
- Filter map markers by task type, switch map and road colour themes, and use full-screen mode.
- Show and follow the device's location, subject to browser permission and device accuracy.
- Print the map or open an individual task report for printing or saving as a PDF. Reports include task details, coordinates, a location map and any attached photo.
- Use the interface on a computer or phone. The interface supports Finnish and English; user-entered text is not translated automatically.

## Public demo and data

Demo data is stored separately from the regular view in the same browser. Tasks added to the demo expire 24 hours after creation. Changes to example tasks expire 24 hours after the first edit and the original examples are restored. Expiry is checked while the app is open and on startup; if the browser is closed, expired tasks are removed when the demo is opened again.

The **Clear my demo tasks** button restores the example tasks after confirmation. The prototype has no server, shared data storage or real user authentication. The language preference is stored in the browser.

## Running locally

Open `index.html` in a browser. The Leaflet library, map tiles and some traffic sign images are loaded over the internet. To use the public demo mode locally, open `index.html?demo=1`. Browser geolocation requires permission, enabled location services and a browser-supported secure context.

## Map and contract data

The prototype currently covers the **Jämsä 23–28** road maintenance contract (contract code **937**). Its 250 road-section geometries come from the Finnish Transport Infrastructure Agency's WFS layer `tiestotiedot:maanteiden_hoitourakat_011025`, updated in the source dataset on 2 February 2026. The road data is licensed under CC BY 4.0 and is bundled in `jamsa-roads.js`, so displaying contract roads does not depend on the WFS service responding at startup.

The map uses OpenStreetMap tiles, with an alternative muted background using OpenStreetMap.de tiles. Both require an internet connection and are subject to their providers' terms. The National Land Survey of Finland's background map is not included; its open WMTS service requires a personal API key.

Selecting a point on the map opens a new task and snaps its location to the nearest contract road when close enough. The location can be changed using **From map**. Dragging the map does not open the task form. Location tracking follows position updates until stopped; the result depends on the device and operating system.

The task types include traffic signs, guardrail and road surface damage, road subsidence, culvert observations, bus stops and rest areas, hazardous trees, roadworks, patching needs, invasive species and other tasks. The task type and location are required; a sign code is also required for traffic sign tasks. Description and road side are optional. Map filtering changes visible markers, not the task list or counts.

Traffic signs can be searched by code or name. Official sign images are loaded from the Finnish Transport Infrastructure Agency's CC0-licensed [traffic sign library](https://github.com/finnishtransportagency/liikennemerkit). The invasive-species icon is a local version of the text-free Vieraslajit.fi mark, with attribution in the app. Check the [image licence terms](https://vieraslajit.fi/info/i-7906) before commercial use.

## Sources

- [Finnish Transport Infrastructure Agency WFS service](https://avoinapi.vaylapilvi.fi/vaylatiedot/ows?service=WFS&request=GetCapabilities)
- [Road maintenance contract dataset](https://avoindata.suomi.fi/data/fi/dataset/maanteiden-hoitourakka)
- [Traffic sign catalogue](https://vayla.fi/vaylista/liikennemerkit/kaikki-merkit)
- [OpenStreetMap copyright and licence](https://www.openstreetmap.org/copyright)
- [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/)
- [OpenStreetMap.de tiles](https://tile.openstreetmap.de/)
- [National Land Survey API key instructions](https://www.maanmittauslaitos.fi/rajapinnat/api-avaimen-ohje)
