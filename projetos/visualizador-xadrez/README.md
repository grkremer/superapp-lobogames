# Chess Viewer

A lightweight web-based chess game viewer developed as part of a university extension project.

## Features

- Load a local `.pgn` or `.txt` file containing PGN, or paste PGN
- Use the standard starting position or specify a custom position with FEN
- Navigate through moves
- Play moves automatically with adjustable speed
- Animate piece movement when moving forward or backward
- Display move comments
- Responsive interface
- Run offline in browsers that can open local HTML and its companion files

## Technologies

- HTML5
- CSS3
- JavaScript
- chess.js 0.12.0 (local copy)

## Run offline

Extract the entire ZIP and open `index.html` in a browser. Keep the folders
alongside it so the browser can load the scripts, styles and chess pieces.
The demo opens automatically. The viewer does not require installation, a
server or an internet connection. If a device's file manager opens a preview,
open the page in the browser itself. Some mobile browsers restrict local
HTML or access to its neighboring files. On a device that supports Python,
you can also serve the extracted folder with `python -m http.server 4173`
and open `http://localhost:4173` on that device.

## Load a match

Use **Escolher arquivo** for a `.pgn` or `.txt` file, or select **Colar partida**
to paste PGN or choose an annotated example. The editor closes when the game
loads successfully. Give each file one PGN game. Playback follows its main line.
Write comments in braces after the move they describe. Unannotated moves
have an empty comment area.

The viewer uses the starting position in the PGN's `FEN` tag when present.
Without a `FEN` tag, it uses the standard opening position. This works for
both pasted text and imported files. The example below starts with Black to
move on move 12.

```pgn
[SetUp "1"]
[FEN "4k3/4p3/8/8/8/8/4P3/4K3 b - - 0 12"]
[Result "*"]

12... e5 {As pretas avançam o peão.} 13. e4 *
```

Use **Reproduzir** and **Velocidade** to play the moves automatically at
0.5×, 1×, 1.5×, or 2× speed.
Manual navigation and changing matches stop playback. Use **Ver exemplo**
to return to the demo.

## Older devices

The viewer uses vanilla HTML, CSS, and JavaScript, with a bundled chess
parser and local artwork. It loads without a build step, CDN, or external
fonts. The browser needs ES2015 JavaScript and the File API for local file
imports. Offline playback is tested in desktop Chrome at desktop and phone
viewport widths. Compatibility and performance on older physical devices
still need device testing.

## Acknowledgements

Chess Viewer is inspired by the [LoBoGames project](https://www.inf.ufrgs.br/lobogames/).
We aim to integrate the viewer into LoBoGames in the future. The wood
texture comes from the project's website.

Chess piece SVGs are from the Cburnett chess piece set by Colin M. L. Burnett,
obtained from the Lichess project.

The Cburnett piece set is distributed under the GPLv2+ license.

Chess rules and PGN parsing are provided by
[chess.js](https://github.com/jhlywa/chess.js), distributed under the
BSD 2-Clause license. A local copy and its license are stored in
`vendor/chess.js/` so the viewer does not require a network connection.
