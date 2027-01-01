# RC2 verification

The public release is **Triumph Paint 1.0 RC2**, build `421b4e8a82038de4`. The application runs in JavaScript. No Amiga ROMs, disks or emulator runtime are supplied. Some inherited DPaint.js features refer to external services or resources, such as remote image imports and legacy emulator previews. They are outside the standalone editor checks.

## What was tested

The [measurement data](docs/IV-results.json) records the Windows Chromium audit of build `f1e7ba3f84ccae89`. The release adds credit lines in THIRD-PARTY.txt and consequently has a new service worker integrity list and build ID. All other 49 files were compared byte for byte. The offline and server checks were repeated with the updated package.

| Scope | Result |
|---|---|
| Registered browser actions | 382 passed out of 382. 26 share a measurement with another ID |
| Supplementary checks | 104 passed |
| Interface | 532 elements found and 12 checks passed |
| Direct interface comparisons | Seven [submenu orders](docs/IV-video.md) and one screen geometry comparison |
| Modern editor | 11 Playwright tests passed |

The production scripts ran in separate groups to avoid overlapping local server ports. The public SHAM fixtures use synthetic scanline palettes. Startup through Amiga Workbench and Shell is outside the browser target. The [menu inventory](docs/DPaint-IV-Coverage.md) describes the menu structure.

## Limits

No registered drawing action has a direct Amiga result for comparison. The eleven outstanding reference checks are listed in the [README](README.md#files-and-compatibility). Test coverage measures the listed outcomes only. It does not establish identical drawing algorithms, physical printer output, or compatibility with every historic file. Verify a copy of your own files before replacing originals.

## Reproduce the audit

Follow the [build instructions](README.md#build-from-source) in a separate checkout. Run the production suite and the strict audit sequentially. The audit keeps historical identifiers, statuses and internal test descriptions in Norwegian for continuity. Its generated local reports are development tools. The published release guide and results summary are in English.
