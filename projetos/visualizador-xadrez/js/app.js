const board = document.getElementById("board");
const firstMoveButton = document.getElementById("first-move");
const previousMoveButton = document.getElementById("previous-move");
const nextMoveButton = document.getElementById("next-move");
const lastMoveButton = document.getElementById("last-move");
const moveCounter = document.getElementById("move-counter");
const moveList = document.getElementById("move-list");
const commentText = document.getElementById("comment-text");
const gameFileInput = document.getElementById("game-file");
const fileStatus = document.getElementById("file-status");
const playbackToggle = document.getElementById("playback-toggle");
const playbackSpeed = document.getElementById("playback-speed");
const textForm = document.getElementById("text-form");
const textImportOverlay = document.getElementById("text-import-overlay");
const openTextImport = document.getElementById("open-text-import");
const cancelTextImport = document.getElementById("cancel-text-import");
const gameText = document.getElementById("game-text");
const textStatus = document.getElementById("text-status");

const BOARD_SIZE = 8;
let game = new Chess();
let gameMoves = [];
let currentMoveIndex = 0;
let startMoveNumber = 1;
let moveButtons = [];
let selectedMoveButton = null;
let gameComments = {};
let playbackTimer = null;
let activeAnimationCleanup = null;
let fileRequest = 0;

const MOVE_ANIMATION_DURATION = 280;

const PIECE_NAMES = {
    bR: "Torre preta",
    bN: "Cavalo preto",
    bB: "Bispo preto",
    bQ: "Dama preta",
    bK: "Rei preto",
    bP: "Peão preto",
    wR: "Torre branca",
    wN: "Cavalo branco",
    wB: "Bispo branco",
    wQ: "Dama branca",
    wK: "Rei branco",
    wP: "Peão branco"
};

function createBoardSquares() {
    const squares = document.createDocumentFragment();
    for (let row = 0; row < BOARD_SIZE; row++) {
        for (let column = 0; column < BOARD_SIZE; column++) {
            const square = document.createElement("div");
            const isLightSquare = (row + column) % 2 === 0;
            const squareName = String.fromCharCode(97 + column) + (8 - row);

            square.classList.add(
                "square",
                isLightSquare ? "light" : "dark"
            );
            square.id = squareName;
            square.dataset.square = squareName;
            squares.appendChild(square);
        }
    }
    board.appendChild(squares);
}

function renderBoard(position) {
    for (let row = 0; row < BOARD_SIZE; row++) {
        for (let column = 0; column < BOARD_SIZE; column++) {
            const square = board.children[row * BOARD_SIZE + column];
            const piece = position[row][column];
            const image = square.firstElementChild;
            if (!piece) {
                if (image) {
                    square.removeChild(image);
                }
                continue;
            }

            const pieceCode = piece.color + piece.type.toUpperCase();
            const source = `assets/pieces/cburnett/${pieceCode}.svg`;
            if (image && image.getAttribute("src") === source) {
                continue;
            }

            const pieceImage = image || document.createElement("img");
            pieceImage.className = "piece";
            pieceImage.src = source;
            pieceImage.alt = PIECE_NAMES[pieceCode];
            pieceImage.draggable = false;
            if (!image) {
                square.appendChild(pieceImage);
            }
        }
    }
}

function finishActiveAnimation() {
    if (activeAnimationCleanup) {
        activeAnimationCleanup();
    }
}

function getMoveTransitions(move, isForward) {
    const transitions = [{
        from: isForward ? move.from : move.to,
        to: isForward ? move.to : move.from
    }];

    if (move.flags.indexOf("k") !== -1) {
        transitions.push(isForward
            ? { from: `h${move.from[1]}`, to: `f${move.from[1]}` }
            : { from: `f${move.from[1]}`, to: `h${move.from[1]}` });
    } else if (move.flags.indexOf("q") !== -1) {
        transitions.push(isForward
            ? { from: `a${move.from[1]}`, to: `d${move.from[1]}` }
            : { from: `d${move.from[1]}`, to: `a${move.from[1]}` });
    }

    return transitions;
}

function renderAnimatedBoard(position, transitions) {
    const boardBounds = board.getBoundingClientRect();
    const animatedPieces = [];

    finishActiveAnimation();

    for (let index = 0; index < transitions.length; index++) {
        const sourceSquare = document.getElementById(transitions[index].from);
        const sourcePiece = sourceSquare && sourceSquare.querySelector
            ? sourceSquare.querySelector(".piece")
            : null;

        if (sourcePiece) {
            const sourceBounds = sourcePiece.getBoundingClientRect();
            const animatedPiece = sourcePiece.cloneNode(true);

            animatedPiece.classList.add("animated-piece");
            animatedPiece.style.left = `${sourceBounds.left - boardBounds.left}px`;
            animatedPiece.style.top = `${sourceBounds.top - boardBounds.top}px`;
            animatedPiece.style.width = `${sourceBounds.width}px`;
            animatedPiece.style.height = `${sourceBounds.height}px`;
            animatedPiece.dataset.destination = transitions[index].to;
            animatedPieces.push(animatedPiece);
        }
    }

    renderBoard(position);

    if (animatedPieces.length === 0) {
        return;
    }

    for (let index = 0; index < animatedPieces.length; index++) {
        const animatedPiece = animatedPieces[index];
        const destinationSquare = document.getElementById(animatedPiece.dataset.destination);
        const destinationPiece = destinationSquare.querySelector(".piece");
        const destinationBounds = destinationPiece.getBoundingClientRect();

        destinationPiece.classList.add("animation-target");
        board.appendChild(animatedPiece);
        animatedPiece.dataset.translateX = String(
            destinationBounds.left - boardBounds.left - parseFloat(animatedPiece.style.left)
        );
        animatedPiece.dataset.translateY = String(
            destinationBounds.top - boardBounds.top - parseFloat(animatedPiece.style.top)
        );
    }

    let animationTimer = null;
    const cleanup = function () {
        if (animationTimer !== null) {
            window.clearTimeout(animationTimer);
        }

        for (let index = 0; index < animatedPieces.length; index++) {
            const animatedPiece = animatedPieces[index];
            const destinationSquare = document.getElementById(animatedPiece.dataset.destination);
            const destinationPiece = destinationSquare
                ? destinationSquare.querySelector(".piece")
                : null;

            if (destinationPiece) {
                destinationPiece.classList.remove("animation-target");
            }
            if (animatedPiece.parentNode) {
                animatedPiece.parentNode.removeChild(animatedPiece);
            }
        }

        activeAnimationCleanup = null;
    };

    activeAnimationCleanup = cleanup;
    const requestFrame = window.requestAnimationFrame || function (callback) {
        window.setTimeout(callback, 16);
    };

    requestFrame(function () {
        if (activeAnimationCleanup !== cleanup) {
            return;
        }

        for (let index = 0; index < animatedPieces.length; index++) {
            const animatedPiece = animatedPieces[index];

            animatedPiece.style.transform = `translate(${animatedPiece.dataset.translateX}px, ${animatedPiece.dataset.translateY}px)`;
        }
        animationTimer = window.setTimeout(cleanup, MOVE_ANIMATION_DURATION);
    });
}

function resizeBoard() {
    board.style.height = board.offsetWidth + "px";
}

function updateNavigation() {
    const isAtStart = currentMoveIndex === 0;
    const isAtEnd = currentMoveIndex === gameMoves.length;

    firstMoveButton.disabled = isAtStart;
    previousMoveButton.disabled = isAtStart;
    nextMoveButton.disabled = isAtEnd;
    lastMoveButton.disabled = isAtEnd;
    playbackToggle.disabled = gameMoves.length === 0;
    moveCounter.textContent = `${currentMoveIndex} / ${gameMoves.length}`;

    updateMoveSelection();
    commentText.textContent = gameComments[game.fen()] || "";
    commentText.scrollTop = 0;
}

function updatePlaybackButton() {
    const isPlaying = playbackTimer !== null;

    playbackToggle.innerHTML = isPlaying
        ? '<span aria-hidden="true">&#x23F8;</span> Pausar'
        : '<span aria-hidden="true">&#x25B6;</span> Reproduzir';
    playbackToggle.setAttribute("aria-label", isPlaying
        ? "Pausar reprodução automática"
        : "Iniciar reprodução automática");
}

function stopPlayback() {
    if (playbackTimer !== null) {
        window.clearInterval(playbackTimer);
        playbackTimer = null;
    }

    updatePlaybackButton();
}

function startPlayback() {
    if (gameMoves.length === 0) {
        return;
    }

    if (currentMoveIndex === gameMoves.length) {
        goToMove(0);
    }

    stopPlayback();
    playbackTimer = window.setInterval(function () {
        if (currentMoveIndex >= gameMoves.length) {
            stopPlayback();
            return;
        }

        goToMove(currentMoveIndex + 1);

        if (currentMoveIndex === gameMoves.length) {
            stopPlayback();
        }
    }, Number(playbackSpeed.value));
    updatePlaybackButton();
}

function updateMoveSelection() {
    const button = moveButtons[currentMoveIndex - 1] || null;
    if (button !== selectedMoveButton) {
        if (selectedMoveButton) {
            selectedMoveButton.classList.remove("current");
            selectedMoveButton.setAttribute("aria-current", "false");
        }
        if (button) {
            button.classList.add("current");
            button.setAttribute("aria-current", "step");
        }
        selectedMoveButton = button;
    }
    if (button) {
        keepMoveVisible(button);
    }
}

function keepMoveVisible(moveButton) {
    const listBounds = moveList.getBoundingClientRect();
    const buttonBounds = moveButton.getBoundingClientRect();

    if (buttonBounds.top < listBounds.top) {
        moveList.scrollTop -= listBounds.top - buttonBounds.top;
    } else if (buttonBounds.bottom > listBounds.bottom) {
        moveList.scrollTop += buttonBounds.bottom - listBounds.bottom;
    }
}

function goToMove(targetIndex) {
    const nextIndex = Math.max(0, Math.min(targetIndex, gameMoves.length));
    const isSingleStep = Math.abs(currentMoveIndex - nextIndex) === 1;
    let animatedMove = null;
    let isForward = false;

    if (isSingleStep) {
        isForward = nextIndex > currentMoveIndex;
        animatedMove = gameMoves[isForward ? currentMoveIndex : currentMoveIndex - 1];
    } else {
        finishActiveAnimation();
    }

    while (currentMoveIndex > nextIndex) {
        game.undo();
        currentMoveIndex--;
    }

    while (currentMoveIndex < nextIndex) {
        game.move(gameMoves[currentMoveIndex]);
        currentMoveIndex++;
    }

    if (animatedMove && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
        renderAnimatedBoard(game.board(), getMoveTransitions(animatedMove, isForward));
    } else {
        finishActiveAnimation();
        renderBoard(game.board());
    }
    updateNavigation();
}

function renderMoveList() {
    moveList.textContent = "";
    moveButtons = [];

    let row;
    let fullMoveNumber = startMoveNumber;
    for (let index = 0; index < gameMoves.length; index++) {
        const move = gameMoves[index];
        if (index === 0 || move.color === "w") {
            row = document.createElement("div");
            const moveNumber = document.createElement("span");
            row.className = "move-row";
            moveNumber.className = "move-number";
            moveNumber.textContent = fullMoveNumber + ".";
            row.appendChild(moveNumber);
            if (move.color === "b") {
                row.appendChild(document.createElement("span"));
            }
            moveList.appendChild(row);
        }

        const button = document.createElement("button");
        const colorName = move.color === "w" ? "brancas" : "pretas";
        button.className = "move-button";
        button.type = "button";
        button.textContent = move.san;
        button.setAttribute("aria-current", "false");
        button.setAttribute("aria-label",
            "Lance " + fullMoveNumber + " das " + colorName + ": " + move.san);
        button.addEventListener("click", function () {
            stopPlayback();
            goToMove(index + 1);
        });
        row.appendChild(button);
        moveButtons.push(button);

        if (move.color === "b") {
            fullMoveNumber++;
        }
    }

    updateMoveSelection();
}

function loadGame(pgnText) {
    stopPlayback();

    pgnText = pgnText.trim();
    const headers = (pgnText.match(/^(?:\[[^\r\n]+\][ \t]*(?:\r?\n|$))+/) || [""])[0];
    if (/^\[FEN\s+"/m.test(headers)) {
        const tags = headers.replace(/^\[SetUp\s+"[^"]*"\][ \t]*(?:\r?\n|$)/gm, "");
        pgnText = '[SetUp "1"]\n' + tags + "\n" + pgnText.slice(headers.length).trim();
    }
    const loadedGame = new Chess();
    const loaded = pgnText.trim() && countGames(pgnText) <= 1 && loadedGame.load_pgn(pgnText);

    if (!loaded) {
        return false;
    }

    finishActiveAnimation();
    const comments = loadedGame.get_comments();

    gameComments = {};
    for (let index = 0; index < comments.length; index++) {
        gameComments[comments[index].fen] = comments[index].comment;
    }

    gameMoves = loadedGame.history({ verbose: true });
    while (loadedGame.undo()) {
        // Return to the initial position defined by the PGN, including custom FENs.
    }

    startMoveNumber = Number(loadedGame.fen().split(" ")[5]);
    game = loadedGame;
    currentMoveIndex = 0;
    renderMoveList();
    renderBoard(game.board());
    updateNavigation();

    return true;
}

function showFileStatus(message, isError) {
    fileStatus.textContent = message;
    fileStatus.removeAttribute("title");
    fileStatus.classList.toggle("error", isError);
}

function showLoadedFile(fileName) {
    showFileStatus("", false);
    const endingLength = Math.min(8, fileName.length);
    const start = document.createElement("span");
    const end = document.createElement("span");
    start.className = "file-status-start";
    end.className = "file-status-end";
    start.textContent = "Arquivo " + fileName.slice(0, -endingLength);
    end.textContent = fileName.slice(-endingLength) + " carregado.";
    fileStatus.appendChild(start);
    fileStatus.appendChild(end);
    fileStatus.title = fileStatus.textContent;
}

function showFileError(message, statusMessage) {
    showFileStatus(statusMessage || message, true);
    window.alert(message);
}

function countGames(pgnText) {
    const eventHeaders = pgnText.match(/^\s*\[Event\s+"/gm);

    return eventHeaders ? eventHeaders.length : 0;
}

function loadExampleGame() {
    loadGame(document.getElementById("example-pgn").textContent.trim());
    textStatus.textContent = "";
    showFileStatus("Partida de exemplo carregada.", false);
}

function closeTextImport() {
    textImportOverlay.hidden = true;
    document.body.classList.remove("text-import-open");
    openTextImport.focus();
}

openTextImport.addEventListener("click", function () {
    textImportOverlay.hidden = false;
    document.body.classList.add("text-import-open");
    gameText.focus();
});

cancelTextImport.addEventListener("click", closeTextImport);

textImportOverlay.addEventListener("keydown", function (event) {
    if (event.key === "Escape" || event.keyCode === 27) {
        event.preventDefault();
        closeTextImport();
    } else if (event.key === "Tab" || event.keyCode === 9) {
        const firstButton = textForm.querySelector("button");
        if (event.shiftKey && document.activeElement === firstButton) {
            event.preventDefault();
            cancelTextImport.focus();
        } else if (!event.shiftKey && document.activeElement === cancelTextImport) {
            event.preventDefault();
            firstButton.focus();
        }
    }
});

document.querySelector(".text-examples").addEventListener("click", function (event) {
    const key = event.target.getAttribute("data-example");
    if (key && Object.prototype.hasOwnProperty.call(textExamples, key)) {
        gameText.value = textExamples[key];
        textStatus.textContent = "";
        gameText.focus();
    }
});

textForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const pgn = gameText.value.trim();
    if (!pgn) {
        textStatus.textContent = "Cole os lances da partida.";
        return;
    }
    if (countGames(pgn) > 1) {
        textStatus.textContent = "Cole apenas uma partida.";
        return;
    }

    if (!loadGame(pgn)) {
        textStatus.textContent = "O texto não contém uma partida PGN válida.";
        return;
    }

    fileRequest++;
    gameFileInput.value = "";
    textStatus.textContent = "";
    showFileStatus("Partida de texto carregada.", false);
    closeTextImport();
});

document.getElementById("load-example").addEventListener("click", function () {
    fileRequest++;
    gameFileInput.value = "";
    loadExampleGame();
});

gameFileInput.addEventListener("change", function () {
    const file = gameFileInput.files[0];

    if (!file) {
        return;
    }

    stopPlayback();
    const request = ++fileRequest;
    textStatus.textContent = "";
    showFileStatus("Lendo arquivo…", false);

    const reader = new FileReader();

    reader.onload = function () {
        if (request !== fileRequest) {
            return;
        }
        if (countGames(reader.result) > 1) {
            showFileError(
                `${file.name}: o arquivo contém várias partidas. Selecione um arquivo com apenas uma partida.`,
                "O arquivo contém várias partidas."
            );
            gameFileInput.value = "";
        } else if (loadGame(reader.result)) {
            showLoadedFile(file.name);
        } else {
            showFileError(
                `${file.name}: o arquivo não contém uma partida PGN válida. Verifique o conteúdo e tente novamente.`,
                "O arquivo não contém uma partida PGN válida."
            );
            gameFileInput.value = "";
        }
    };
    reader.onerror = function () {
        if (request !== fileRequest) {
            return;
        }
        showFileError(
            `${file.name}: não foi possível ler este arquivo.`,
            "Não foi possível ler este arquivo."
        );
        gameFileInput.value = "";
    };
    reader.readAsText(file);
});

firstMoveButton.addEventListener("click", function () {
    stopPlayback();
    goToMove(0);
});

previousMoveButton.addEventListener("click", function () {
    stopPlayback();
    goToMove(currentMoveIndex - 1);
});

nextMoveButton.addEventListener("click", function () {
    stopPlayback();
    goToMove(currentMoveIndex + 1);
});

lastMoveButton.addEventListener("click", function () {
    stopPlayback();
    goToMove(gameMoves.length);
});

playbackToggle.addEventListener("click", function () {
    if (playbackTimer === null) {
        startPlayback();
    } else {
        stopPlayback();
    }
});

playbackSpeed.addEventListener("change", function () {
    if (playbackTimer !== null) {
        startPlayback();
    }
});

window.addEventListener("resize", resizeBoard);

createBoardSquares();
resizeBoard();
updatePlaybackButton();
loadExampleGame();
