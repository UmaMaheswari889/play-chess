
document.addEventListener('DOMContentLoaded', function () {
    const chessBoard = document.getElementById('chessBoard');
    const movesList = document.getElementById('movesList');
    const newGameBtn = document.getElementById('newGameBtn');
    const undoMoveBtn = document.getElementById('undoMoveBtn');
    const soundToggle = document.getElementById('soundToggle');
    const gameStatus = document.getElementById('gameStatus');
    const whiteTime = document.getElementById('whiteTime');
    const blackTime = document.getElementById('blackTime');
    const movesCount = document.getElementById('movesCount');
    const gameTime = document.getElementById('gameTime');
    const capturesCount = document.getElementById('capturesCount');

    // Game state variables
    let gameState = {
        board: [],
        currentPlayer: 'white',
        moveHistory: [],
        capturedPieces: [],
        whiteTimeRemaining: 225,
        blackTimeRemaining: 225,
        gameStarted: false,
        gameTimer: null,
        whiteTimer: null,
        blackTimer: null,
        soundEnabled: true,
        // Track special move states
        whiteKingMoved: false,
        blackKingMoved: false,
        whiteRooksMoved: { left: false, right: false },
        blackRooksMoved: { left: false, right: false },
        enPassantTarget: null // Square where en passant capture is possible
    };

    // Piece definitions
    const PIECES = {
        WHITE: {
            PAWN: '♙',
            ROOK: '♖',
            KNIGHT: '♘',
            BISHOP: '♗',
            QUEEN: '♕',
            KING: '♔'
        },
        BLACK: {
            PAWN: '♟',
            ROOK: '♜',
            KNIGHT: '♞',
            BISHOP: '♝',
            QUEEN: '♛',
            KING: '♚'
        }
    };

    // Initial chess board setup
    const initialBoard = [
        [PIECES.BLACK.ROOK, PIECES.BLACK.KNIGHT, PIECES.BLACK.BISHOP, PIECES.BLACK.QUEEN, PIECES.BLACK.KING, PIECES.BLACK.BISHOP, PIECES.BLACK.KNIGHT, PIECES.BLACK.ROOK],
        [PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN, PIECES.BLACK.PAWN],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        [PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN, PIECES.WHITE.PAWN],
        [PIECES.WHITE.ROOK, PIECES.WHITE.KNIGHT, PIECES.WHITE.BISHOP, PIECES.WHITE.QUEEN, PIECES.WHITE.KING, PIECES.WHITE.BISHOP, PIECES.WHITE.KNIGHT, PIECES.WHITE.ROOK]
    ];

    // Create chess board
    function createBoard() {
        chessBoard.innerHTML = '';
        gameState.board = JSON.parse(JSON.stringify(initialBoard));

        // Reset special move states
        gameState.whiteKingMoved = false;
        gameState.blackKingMoved = false;
        gameState.whiteRooksMoved = { left: false, right: false };
        gameState.blackRooksMoved = { left: false, right: false };
        gameState.enPassantTarget = null;

        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const square = document.createElement('div');
                square.classList.add('square');
                square.classList.add((row + col) % 2 === 0 ? 'light' : 'dark');
                square.dataset.row = row;
                square.dataset.col = col;

                if (gameState.board[row][col]) {
                    square.textContent = gameState.board[row][col];
                }

                square.addEventListener('click', handleSquareClick);
                chessBoard.appendChild(square);
            }
        }

        // Reset game state
        gameState.currentPlayer = 'white';
        gameState.moveHistory = [];
        gameState.capturedPieces = [];
        gameState.whiteTimeRemaining = 225;
        gameState.blackTimeRemaining = 225;
        gameState.gameStarted = false;

        // Update UI
        updateGameStatus();
        updateTimers();
        movesList.innerHTML = '';
        movesCount.textContent = '0';
        capturesCount.textContent = '0';
        gameTime.textContent = '0:00';
        undoMoveBtn.disabled = true;

        // Clear any existing timers
        clearInterval(gameState.gameTimer);
        clearInterval(gameState.whiteTimer);
        clearInterval(gameState.blackTimer);
    }

    // Handle square click
    let selectedSquare = null;

    function handleSquareClick(event) {
        if (!gameState.gameStarted) {
            startGame();
        }

        const square = event.currentTarget;
        const row = parseInt(square.dataset.row);
        const col = parseInt(square.dataset.col);

        // If no square is selected, select this one
        if (!selectedSquare) {
            // Only select squares with pieces of the current player
            if (square.textContent && isCurrentPlayerPiece(square.textContent)) {
                selectedSquare = square;
                square.classList.add('selected');
                highlightValidMoves(row, col);
            }
        } else {
            // If the same square is clicked again, deselect it
            if (selectedSquare === square) {
                clearHighlights();
                selectedSquare.classList.remove('selected');
                selectedSquare = null;
            } else {
                // Try to move the piece
                const fromRow = parseInt(selectedSquare.dataset.row);
                const fromCol = parseInt(selectedSquare.dataset.col);

                if (isValidMove(fromRow, fromCol, row, col)) {
                    movePiece(fromRow, fromCol, row, col);

                    // Switch player
                    gameState.currentPlayer = gameState.currentPlayer === 'white' ? 'black' : 'white';
                    updateGameStatus();

                    // Enable undo button
                    undoMoveBtn.disabled = false;
                }

                // Clear selection and highlights
                clearHighlights();
                selectedSquare.classList.remove('selected');
                selectedSquare = null;
            }
        }
    }

    // Check if piece belongs to current player
    function isCurrentPlayerPiece(piece) {
        const whitePieces = Object.values(PIECES.WHITE);
        const blackPieces = Object.values(PIECES.BLACK);

        if (gameState.currentPlayer === 'white') {
            return whitePieces.includes(piece);
        } else {
            return blackPieces.includes(piece);
        }
    }

    // Check if move is valid with proper chess rules
    function isValidMove(fromRow, fromCol, toRow, toCol) {
        const piece = gameState.board[fromRow][fromCol];

        // Can't move to square with your own piece
        if (gameState.board[toRow][toCol] && isCurrentPlayerPiece(gameState.board[toRow][toCol])) {
            return false;
        }

        // Check piece-specific movement rules
        switch (piece) {
            case PIECES.WHITE.PAWN:
            case PIECES.BLACK.PAWN:
                return isValidPawnMove(fromRow, fromCol, toRow, toCol);
            case PIECES.WHITE.ROOK:
            case PIECES.BLACK.ROOK:
                return isValidRookMove(fromRow, fromCol, toRow, toCol);
            case PIECES.WHITE.KNIGHT:
            case PIECES.BLACK.KNIGHT:
                return isValidKnightMove(fromRow, fromCol, toRow, toCol);
            case PIECES.WHITE.BISHOP:
            case PIECES.BLACK.BISHOP:
                return isValidBishopMove(fromRow, fromCol, toRow, toCol);
            case PIECES.WHITE.QUEEN:
            case PIECES.BLACK.QUEEN:
                return isValidQueenMove(fromRow, fromCol, toRow, toCol);
            case PIECES.WHITE.KING:
            case PIECES.BLACK.KING:
                return isValidKingMove(fromRow, fromCol, toRow, toCol);
            default:
                return false;
        }
    }

    // Pawn movement rules
    function isValidPawnMove(fromRow, fromCol, toRow, toCol) {
        const piece = gameState.board[fromRow][fromCol];
        const isWhite = piece === PIECES.WHITE.PAWN;
        const direction = isWhite ? -1 : 1;
        const startRow = isWhite ? 6 : 1;

        // Forward move
        if (fromCol === toCol) {
            // Single move forward
            if (toRow === fromRow + direction && !gameState.board[toRow][toCol]) {
                return true;
            }
            // Double move from starting position
            if (fromRow === startRow && toRow === fromRow + 2 * direction &&
                !gameState.board[fromRow + direction][fromCol] &&
                !gameState.board[toRow][toCol]) {
                return true;
            }
        }

        // Capture diagonally
        if (Math.abs(fromCol - toCol) === 1 && toRow === fromRow + direction) {
            // Normal capture
            if (gameState.board[toRow][toCol] && !isCurrentPlayerPiece(gameState.board[toRow][toCol])) {
                return true;
            }
            // En passant capture
            if (gameState.enPassantTarget &&
                gameState.enPassantTarget.row === toRow &&
                gameState.enPassantTarget.col === toCol) {
                return true;
            }
        }

        return false;
    }

    // Rook movement rules
    function isValidRookMove(fromRow, fromCol, toRow, toCol) {
        // Must move in straight line
        if (fromRow !== toRow && fromCol !== toCol) return false;

        // Check if path is clear
        if (fromRow === toRow) {
            // Horizontal movement
            const start = Math.min(fromCol, toCol) + 1;
            const end = Math.max(fromCol, toCol);
            for (let col = start; col < end; col++) {
                if (gameState.board[fromRow][col]) return false;
            }
        } else {
            // Vertical movement
            const start = Math.min(fromRow, toRow) + 1;
            const end = Math.max(fromRow, toRow);
            for (let row = start; row < end; row++) {
                if (gameState.board[row][fromCol]) return false;
            }
        }

        return true;
    }

    // Knight movement rules
    function isValidKnightMove(fromRow, fromCol, toRow, toCol) {
        const rowDiff = Math.abs(fromRow - toRow);
        const colDiff = Math.abs(fromCol - toCol);

        // Knight moves in L-shape: 2 squares in one direction, 1 square perpendicular
        return (rowDiff === 2 && colDiff === 1) || (rowDiff === 1 && colDiff === 2);
    }

    // Bishop movement rules
    function isValidBishopMove(fromRow, fromCol, toRow, toCol) {
        // Must move diagonally
        if (Math.abs(fromRow - toRow) !== Math.abs(fromCol - toCol)) return false;

        // Check if path is clear
        const rowDirection = fromRow < toRow ? 1 : -1;
        const colDirection = fromCol < toCol ? 1 : -1;

        let currentRow = fromRow + rowDirection;
        let currentCol = fromCol + colDirection;

        while (currentRow !== toRow && currentCol !== toCol) {
            if (gameState.board[currentRow][currentCol]) return false;
            currentRow += rowDirection;
            currentCol += colDirection;
        }

        return true;
    }

    // Queen movement rules (combines rook and bishop)
    function isValidQueenMove(fromRow, fromCol, toRow, toCol) {
        return isValidRookMove(fromRow, fromCol, toRow, toCol) ||
            isValidBishopMove(fromRow, fromCol, toRow, toCol);
    }

    // King movement rules
    function isValidKingMove(fromRow, fromCol, toRow, toCol) {
        const rowDiff = Math.abs(fromRow - toRow);
        const colDiff = Math.abs(fromCol - toCol);

        // Normal king move (one square in any direction)
        if (rowDiff <= 1 && colDiff <= 1) {
            return true;
        }

        // Castling
        if (rowDiff === 0 && colDiff === 2) {
            return isValidCastling(fromRow, fromCol, toRow, toCol);
        }

        return false;
    }

    // Castling rules
    function isValidCastling(fromRow, fromCol, toRow, toCol) {
        const isWhite = gameState.currentPlayer === 'white';
        const kingRow = isWhite ? 7 : 0;

        // Must be on king's row and king hasn't moved
        if (fromRow !== kingRow || (isWhite ? gameState.whiteKingMoved : gameState.blackKingMoved)) {
            return false;
        }

        // Kingside castling (toCol = 6)
        if (toCol === 6) {
            const rookCol = 7;
            // Check if rook is present and hasn't moved
            if ((isWhite ? gameState.whiteRooksMoved.right : gameState.blackRooksMoved.right) ||
                gameState.board[kingRow][rookCol] !== (isWhite ? PIECES.WHITE.ROOK : PIECES.BLACK.ROOK)) {
                return false;
            }
            // Check if squares between are empty
            if (gameState.board[kingRow][5] || gameState.board[kingRow][6]) {
                return false;
            }
            // TODO: Check if king is in check or moves through check
            return true;
        }

        // Queenside castling (toCol = 2)
        if (toCol === 2) {
            const rookCol = 0;
            // Check if rook is present and hasn't moved
            if ((isWhite ? gameState.whiteRooksMoved.left : gameState.blackRooksMoved.left) ||
                gameState.board[kingRow][rookCol] !== (isWhite ? PIECES.WHITE.ROOK : PIECES.BLACK.ROOK)) {
                return false;
            }
            // Check if squares between are empty
            if (gameState.board[kingRow][1] || gameState.board[kingRow][2] || gameState.board[kingRow][3]) {
                return false;
            }
            // TODO: Check if king is in check or moves through check
            return true;
        }

        return false;
    }

    // Highlight valid moves
    function highlightValidMoves(row, col) {
        const piece = gameState.board[row][col];
        const moves = [];

        // Check all squares for valid moves
        for (let toRow = 0; toRow < 8; toRow++) {
            for (let toCol = 0; toCol < 8; toCol++) {
                if (isValidMove(row, col, toRow, toCol)) {
                    moves.push([toRow, toCol]);
                }
            }
        }

        // Apply highlights
        moves.forEach(move => {
            const [r, c] = move;
            const square = document.querySelector(`.square[data-row="${r}"][data-col="${c}"]`);

            if (square) {
                if (gameState.board[r][c]) {
                    square.classList.add('valid-capture');
                } else {
                    square.classList.add('valid-move');
                }
            }
        });
    }

    // Clear all highlighted squares
    function clearHighlights() {
        document.querySelectorAll('.square.valid-move, .square.valid-capture').forEach(square => {
            square.classList.remove('valid-move');
            square.classList.remove('valid-capture');
        });
    }

    // Move a piece
    function movePiece(fromRow, fromCol, toRow, toCol) {
        const fromSquare = document.querySelector(`.square[data-row="${fromRow}"][data-col="${fromCol}"]`);
        const toSquare = document.querySelector(`.square[data-row="${toRow}"][data-col="${toCol}"]`);

        const piece = fromSquare.textContent;
        const capturedPiece = toSquare.textContent;

        // Handle special moves
        handleSpecialMoves(fromRow, fromCol, toRow, toCol, piece);

        // Record the move
        const move = {
            from: { row: fromRow, col: fromCol },
            to: { row: toRow, col: toCol },
            piece: piece,
            captured: capturedPiece
        };

        gameState.moveHistory.push(move);

        // Update the board state
        gameState.board[toRow][toCol] = piece;
        gameState.board[fromRow][fromCol] = '';

        // Update the UI
        toSquare.textContent = piece;
        fromSquare.textContent = '';

        // Update captures count if a piece was captured
        if (capturedPiece) {
            gameState.capturedPieces.push(capturedPiece);
            capturesCount.textContent = gameState.capturedPieces.length;
        }

        // Add move to history
        addMoveToHistory(move);

        // Update moves count
        movesCount.textContent = gameState.moveHistory.length;
    }

    // Handle special chess moves
    function handleSpecialMoves(fromRow, fromCol, toRow, toCol, piece) {
        // Track king and rook movements for castling
        if (piece === PIECES.WHITE.KING) {
            gameState.whiteKingMoved = true;
        } else if (piece === PIECES.BLACK.KING) {
            gameState.blackKingMoved = true;
        } else if (piece === PIECES.WHITE.ROOK) {
            if (fromRow === 7 && fromCol === 0) gameState.whiteRooksMoved.left = true;
            if (fromRow === 7 && fromCol === 7) gameState.whiteRooksMoved.right = true;
        } else if (piece === PIECES.BLACK.ROOK) {
            if (fromRow === 0 && fromCol === 0) gameState.blackRooksMoved.left = true;
            if (fromRow === 0 && fromCol === 7) gameState.blackRooksMoved.right = true;
        }

        // Handle castling
        if ((piece === PIECES.WHITE.KING || piece === PIECES.BLACK.KING) && Math.abs(fromCol - toCol) === 2) {
            handleCastling(fromRow, fromCol, toRow, toCol);
        }

        // Handle en passant
        if ((piece === PIECES.WHITE.PAWN || piece === PIECES.BLACK.PAWN) &&
            fromCol !== toCol && !gameState.board[toRow][toCol]) {
            handleEnPassant(fromRow, fromCol, toRow, toCol);
        }

        // Set en passant target for double pawn moves
        if ((piece === PIECES.WHITE.PAWN || piece === PIECES.BLACK.PAWN) &&
            Math.abs(fromRow - toRow) === 2) {
            gameState.enPassantTarget = {
                row: (fromRow + toRow) / 2,
                col: fromCol
            };
        } else {
            gameState.enPassantTarget = null;
        }
    }

    // Handle castling move
    function handleCastling(fromRow, fromCol, toRow, toCol) {
        const isWhite = gameState.currentPlayer === 'white';
        const kingRow = isWhite ? 7 : 0;

        // Kingside castling
        if (toCol === 6) {
            // Move rook from h-file to f-file
            gameState.board[kingRow][5] = isWhite ? PIECES.WHITE.ROOK : PIECES.BLACK.ROOK;
            gameState.board[kingRow][7] = '';

            const rookSquare = document.querySelector(`.square[data-row="${kingRow}"][data-col="7"]`);
            const newRookSquare = document.querySelector(`.square[data-row="${kingRow}"][data-col="5"]`);

            rookSquare.textContent = '';
            newRookSquare.textContent = isWhite ? PIECES.WHITE.ROOK : PIECES.BLACK.ROOK;
        }
        // Queenside castling
        else if (toCol === 2) {
            // Move rook from a-file to d-file
            gameState.board[kingRow][3] = isWhite ? PIECES.WHITE.ROOK : PIECES.BLACK.ROOK;
            gameState.board[kingRow][0] = '';

            const rookSquare = document.querySelector(`.square[data-row="${kingRow}"][data-col="0"]`);
            const newRookSquare = document.querySelector(`.square[data-row="${kingRow}"][data-col="3"]`);

            rookSquare.textContent = '';
            newRookSquare.textContent = isWhite ? PIECES.WHITE.ROOK : PIECES.BLACK.ROOK;
        }
    }

    // Handle en passant capture
    function handleEnPassant(fromRow, fromCol, toRow, toCol) {
        const capturedPawnRow = fromRow; // The captured pawn is on the same row
        const capturedPawnCol = toCol;   // But different column

        if (gameState.board[capturedPawnRow][capturedPawnCol] ===
            (gameState.currentPlayer === 'white' ? PIECES.BLACK.PAWN : PIECES.WHITE.PAWN)) {

            // Remove the captured pawn
            gameState.board[capturedPawnRow][capturedPawnCol] = '';
            const capturedSquare = document.querySelector(`.square[data-row="${capturedPawnRow}"][data-col="${capturedPawnCol}"]`);
            capturedSquare.textContent = '';

            // Add to captured pieces
            gameState.capturedPieces.push(gameState.currentPlayer === 'white' ? PIECES.BLACK.PAWN : PIECES.WHITE.PAWN);
            capturesCount.textContent = gameState.capturedPieces.length;
        }
    }

    // Add move to history
    function addMoveToHistory(move) {
        const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

        const fromNotation = files[move.from.col] + ranks[move.from.row];
        const toNotation = files[move.to.col] + ranks[move.to.row];

        const moveElement = document.createElement('div');
        moveElement.classList.add('move');

        const moveNumber = Math.floor(movesList.children.length / 2) + 1;

        if (movesList.children.length % 2 === 0) {
            moveElement.innerHTML = `<span>${moveNumber}. ${getPieceSymbol(move.piece)} ${fromNotation} → ${toNotation} ${move.captured ? 'x' + getPieceSymbol(move.captured) : ''}</span>`;
        } else {
            moveElement.innerHTML = `<span>${getPieceSymbol(move.piece)} ${fromNotation} → ${toNotation} ${move.captured ? 'x' + getPieceSymbol(move.captured) : ''}</span>`;
        }

        movesList.appendChild(moveElement);
        movesList.scrollTop = movesList.scrollHeight;
    }

    // Get standard chess notation symbols
    function getPieceSymbol(piece) {
        const symbolMap = {
            [PIECES.WHITE.KING]: 'K',
            [PIECES.WHITE.QUEEN]: 'Q',
            [PIECES.WHITE.ROOK]: 'R',
            [PIECES.WHITE.BISHOP]: 'B',
            [PIECES.WHITE.KNIGHT]: 'N',
            [PIECES.WHITE.PAWN]: '',
            [PIECES.BLACK.KING]: 'K',
            [PIECES.BLACK.QUEEN]: 'Q',
            [PIECES.BLACK.ROOK]: 'R',
            [PIECES.BLACK.BISHOP]: 'B',
            [PIECES.BLACK.KNIGHT]: 'N',
            [PIECES.BLACK.PAWN]: ''
        };
        return symbolMap[piece] || '';
    }

    // Undo the last move
    function undoMove() {
        if (gameState.moveHistory.length === 0) return;

        const lastMove = gameState.moveHistory.pop();

        // Restore the board state
        gameState.board[lastMove.from.row][lastMove.from.col] = lastMove.piece;
        gameState.board[lastMove.to.row][lastMove.to.col] = lastMove.captured || '';

        // Update the UI
        const fromSquare = document.querySelector(`.square[data-row="${lastMove.from.row}"][data-col="${lastMove.from.col}"]`);
        const toSquare = document.querySelector(`.square[data-row="${lastMove.to.row}"][data-col="${lastMove.to.col}"]`);

        fromSquare.textContent = lastMove.piece;
        toSquare.textContent = lastMove.captured || '';

        // Switch back to the previous player
        gameState.currentPlayer = gameState.currentPlayer === 'white' ? 'black' : 'white';
        updateGameStatus();

        // Update captures count if a piece was captured
        if (lastMove.captured) {
            gameState.capturedPieces.pop();
            capturesCount.textContent = gameState.capturedPieces.length;
        }

        // Update moves count
        movesCount.textContent = gameState.moveHistory.length;

        // Remove the last move from history
        movesList.removeChild(movesList.lastChild);

        // Disable undo button if no moves left
        if (gameState.moveHistory.length === 0) {
            undoMoveBtn.disabled = true;
        }
    }

    // Start the game
    function startGame() {
        if (gameState.gameStarted) return;

        gameState.gameStarted = true;

        // Start the game timer
        let totalSeconds = 0;
        gameState.gameTimer = setInterval(() => {
            totalSeconds++;
            const minutes = Math.floor(totalSeconds / 60);
            const seconds = totalSeconds % 60;
            gameTime.textContent = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
        }, 1000);

        // Start player timers
        startPlayerTimer();
    }

    // Start the current player's timer
    function startPlayerTimer() {
        // Clear any existing player timers
        clearInterval(gameState.whiteTimer);
        clearInterval(gameState.blackTimer);

        if (gameState.currentPlayer === 'white') {
            gameState.whiteTimer = setInterval(() => {
                gameState.whiteTimeRemaining--;
                updateTimers();

                if (gameState.whiteTimeRemaining <= 0) {
                    clearInterval(gameState.whiteTimer);
                    alert("Black wins on time!");
                    resetGame();
                }
            }, 1000);
        } else {
            gameState.blackTimer = setInterval(() => {
                gameState.blackTimeRemaining--;
                updateTimers();

                if (gameState.blackTimeRemaining <= 0) {
                    clearInterval(gameState.blackTimer);
                    alert("White wins on time!");
                    resetGame();
                }
            }, 1000);
        }
    }

    // Update the game status display
    function updateGameStatus() {
        if (gameState.currentPlayer === 'white') {
            gameStatus.textContent = "White's Turn";
            gameStatus.className = "game-status white-turn";
        } else {
            gameStatus.textContent = "Black's Turn";
            gameStatus.className = "game-status black-turn";
        }

        // Update player timers
        if (gameState.gameStarted) {
            startPlayerTimer();
        }
    }

    // Update the timer displays
    function updateTimers() {
        const whiteMinutes = Math.floor(gameState.whiteTimeRemaining / 60);
        const whiteSeconds = gameState.whiteTimeRemaining % 60;
        whiteTime.textContent = `${whiteMinutes}:${whiteSeconds < 10 ? '0' : ''}${whiteSeconds}`;

        const blackMinutes = Math.floor(gameState.blackTimeRemaining / 60);
        const blackSeconds = gameState.blackTimeRemaining % 60;
        blackTime.textContent = `${blackMinutes}:${blackSeconds < 10 ? '0' : ''}${blackSeconds}`;
    }

    // Reset the game
    function resetGame() {
        // Clear all timers
        clearInterval(gameState.gameTimer);
        clearInterval(gameState.whiteTimer);
        clearInterval(gameState.blackTimer);

        // Reset the board
        createBoard();
    }

    // Initialize the board
    createBoard();

    // Event listeners
    newGameBtn.addEventListener('click', resetGame);
    undoMoveBtn.addEventListener('click', undoMove);
    soundToggle.addEventListener('click', function () {
        gameState.soundEnabled = !gameState.soundEnabled;
        soundToggle.innerHTML = gameState.soundEnabled ?
            '<i class="fas fa-volume-up"></i> Sound' :
            '<i class="fas fa-volume-mute"></i> Sound';
    });
});
