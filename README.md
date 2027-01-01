# Triumph Paint 1.0 RC2

[**Open Triumph Paint in your browser**](https://pazuzu216.github.io/Triumph-Paint/) · [**Download the server ZIP**](https://github.com/pazuzu216/Triumph-Paint/releases/download/v1.0.0-rc.2/Triumph-Paint-1.0-RC2-server.zip) · [Release notes and checksums](https://github.com/pazuzu216/Triumph-Paint/releases/tag/v1.0.0-rc.2) · [Deployment guide](DEPLOYMENT.md)

![Triumph Paint icon](public/paint48.png) **Pixel art and animation in your browser.** Triumph Paint brings a Deluxe Paint IV-inspired workflow to modern computers. Start with a 320 × 256 PAL canvas, pick up a section of your drawing as a brush, and paint across frames. The JavaScript editor draws on HTML Canvas. No Amiga emulator, ROM or Workbench installation is required.

![Classic workspace with the toolbox on the right](docs/shots/main.png)

## Try Classic

Click the title to open the menus. Press **K** for keyboard shortcuts. Choose a foreground color with the left mouse button and a background color with the right. Press **B** and drag to pick up a brush. Press **U** to compare the last edit with the previous state. Use **Ctrl+Z** for multiple undo steps.

- Draw with freehand tools, shapes, gradients, patterns, symmetry, stencils and perspective.
- Edit indexed palettes, color ranges, color cycling, Extra Half-Brite and HAM6 images.
- Animate with AnimBrush, Move, LightTable and the timeline. Press **4** to play and **Space** to stop. Open **Extras → Animation Player** for playlists.
- Use **Extras → Fit** to see the entire page. Switch to Modern from Preferences for a different editing layout.
- Install the PWA from your browser. Once **Picture → About** says **Ready offline**, reopen the app without a connection. Save projects separately before clearing browser data or changing sites.

| Palette editing | Animation |
|---|---|
| ![Palette mixer](docs/shots/palette.png) | ![Animation controls](docs/shots/animation.png) |
| ![Keyboard shortcuts](docs/shots/keyboard.png) | ![Animation Player](docs/shots/player.png) |

## Files and compatibility

| Format | Open | Save | Notes |
|---|---|---|---|
| DPaint.js project | Yes | Yes | Best choice for editable work, layers and Classic state |
| PNG | Yes | Yes | Use for sharing a rendered picture |
| IFF ILBM | Yes | Yes | Indexed color, EHB and HAM6. Review color mapping before saving |
| IFF ANIM | Yes | Yes | Use the Anim menu. ANIM-5 is the main interchange target |
| AnimBrush | Yes | Yes | Test older variants before relying on a round trip |

Keep your original files. The RC2 register covers 382 browser actions. Some share measurements and the animation exercises use synthetic scenes. Passing those checks does not establish pixel-level equivalence with Deluxe Paint IV. Open reference checks include ILBM indices, EHB brightness, HAM6 components, ANIM timing, AnimBrush handles, SET, MSK, rotated DPPV matrices, binary Move presets, cycling speed and physical printing. See [compatibility notes](COMPATIBILITY.md).

## Quick installation

Download the **server ZIP** above. Extract its contents into the web root's `dpaint/` directory. Serve it over HTTPS and visit `https://yourdomain.com/dpaint/`. No backend, Node.js or database is required on the web server. The GitHub source archives need a build step. See [shared hosting, Apache and Nginx instructions](DEPLOYMENT.md).

## Build from source

Use Node.js 22.20 or later in the 22.x series with npm. Run these commands in the cloned repository.

```sh
npm ci
npm run build
npm run preview
```

Open [the local preview](http://127.0.0.1:4398/dpaint/). The production files are in `dist/`. The legacy npm deploy command only builds locally. For development use `npm start`.

To run the checks after building, stop the preview and use a separate checkout for the audit, which regenerates local reports and screenshots.

```sh
npx playwright install chromium
npm test -- --workers=1
npm run test:production
npm run iv:strict
```

## Credits and license

Derived from [DPaint.js by Steffest](https://github.com/steffest/DPaint-js/tree/d306e07f8ec558d54f8bf8ac3b0067ca4f3e9501). Triumph Paint adds a Classic interface, editing and animation workflows, offline installation and compatibility checks. It is an independent project unaffiliated with Electronic Arts. Deluxe Paint IV is the design reference.

[MIT license](license.txt) · [Third-party notices](THIRD-PARTY.txt) · [Amiga Topaz by Patrick H. Lauke, CC BY 3.0](_font/licence.txt)
