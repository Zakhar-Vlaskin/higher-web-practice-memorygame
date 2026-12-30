/**
 * Константы
 */
const DIFFICULTY_SETTINGS = {
  easy: { pairs: 6, attempts: 24, time: 120 },
  medium: { pairs: 8, attempts: 28, time: 180 },
  hard: { pairs: 12, attempts: 36, time: 180 },
};

const RESULT_LABELS = {
  plain: { time: 'Затраченное время', best: 'Время прохождения' },
  attempts: { time: 'Лимит времени', best: 'Использовано попыток' },
  time: { time: 'Оставшееся время', best: 'Оставшееся время' },
};

const CARD_IMAGES = [
  { id: '1', src: './assets/images/01-fuji.webp' },
  { id: '2', src: './assets/images/02-koi.webp' },
  { id: '3', src: './assets/images/03-pine.webp' },
  { id: '4', src: './assets/images/04-ginkgo.webp' },
  { id: '5', src: './assets/images/05-wave.webp' },
  { id: '6', src: './assets/images/06-crane.webp' },
  { id: '7', src: './assets/images/07-sakura.webp' },
  { id: '8', src: './assets/images/08-sailboat.webp' },
  { id: '9', src: './assets/images/09-torii.webp' },
  { id: '10', src: './assets/images/10-fox.webp' },
  { id: '11', src: './assets/images/11-butterfly.webp' },
  { id: '12', src: './assets/images/12-matcha.webp' },
];

function getRequiredElement(selector) {
  const element = document.querySelector(selector);

  if (element === null) {
    throw new Error(`Не найден обязательный элемент ${selector}`);
  }

  return element;
}

const SETTINGS = getRequiredElement('.settings');
const GAME = getRequiredElement('.game');
const MODE_SELECT = getRequiredElement('#mode');
const DIFFICULTY_SELECT = getRequiredElement('#difficulty');
const START_BUTTON = getRequiredElement('.button--start');
const RESTART_BUTTON = getRequiredElement('.button--restart');
const SETTINGS_BUTTON = getRequiredElement('.button--settings');
const GAME_BOARD = getRequiredElement('.game__board');
const CARD_TEMPLATE = getRequiredElement('#card');
const TIME_COUNTER = getRequiredElement('.counter__value--time');
const ATTEMPTS_COUNTER = getRequiredElement('.counter__value--attempts');
const PAIRS_COUNTER = getRequiredElement('.counter__value--pairs');
const RESULTS_DIALOG = getRequiredElement('.results');
const RESULTS_TITLE = getRequiredElement('.results__title');
const RESULTS_CLOSE_BUTTON = getRequiredElement('.results .button--close');
const RESULTS_TIME = getRequiredElement('.results__value--time');
const RESULTS_ATTEMPTS = getRequiredElement('.results__value--attempts');
const RESULTS_PAIRS = getRequiredElement('.results__value--pairs');
const RESULTS_TIME_LABEL = getRequiredElement('.results__label--time');
const RESULTS_ATTEMPTS_LABEL = getRequiredElement('.results__label--attempts');
const RESULTS_BEST_LABEL = getRequiredElement('.results__label--best');
const RESULTS_BEST_VALUE = getRequiredElement('.results__value--best');
const RECORDS_BUTTON = getRequiredElement('.button--results');
const RECORDS_DIALOG = getRequiredElement('.records');
const RECORDS_CLOSE_BUTTON = getRequiredElement('.records .button--close');
const RECORDS_CELLS = document.querySelectorAll('.records__cell');

/**
 * Переменные состояния игры
 */

let currentMode = null; // Режим текущей партии (plain, attempts или time).
let currentDifficulty = null; // Объект с настройками выбранной сложности.
let matchedPairs = 0; // Количество найденных пар.
let attemptsUsed = 0; // Число ходов, включая несовпадения. Одна попытка — две открытые карточки.

let timeLeft = 0; // Сколько секунд осталось в режиме на время.
let elapsedTime = 0; // Сколько секунд прошло с первого открытия карточки.
let timerId = null; // Идентификатор интервала для остановки таймера через clearInterval.
let timeoutId = null; // Позволяет отменить отложенное закрытие несовпавших карточек.

let firstCard = null; // Первая открытая карточка текущего хода.
let secondCard = null; // Вторая карточка для сравнения с первой.
let isBoardLocked = false; // Запрещает открывать новые карточки во время проверки пары.

function updateStartButton() {
  START_BUTTON.disabled = MODE_SELECT.value === '' || DIFFICULTY_SELECT.value === '';
}

/**
 * Подключение обработчиков при загрузке страницы
 */
function initializeGame() {
  // При подтверждении уже выбранного варианта событие change не возникает.
  for (const select of [MODE_SELECT, DIFFICULTY_SELECT]) {
    select.addEventListener('focus', updateStartButton);
    select.addEventListener('change', updateStartButton);
  }

  START_BUTTON.addEventListener('click', startGame);
  RESTART_BUTTON.addEventListener('click', startGame);
  SETTINGS_BUTTON.addEventListener('click', resetGame);
  GAME_BOARD.addEventListener('click', handleBoardClick);
  RECORDS_BUTTON.addEventListener('click', loadBestScores);

  for (const button of [RESULTS_CLOSE_BUTTON, RECORDS_CLOSE_BUTTON]) {
    button.addEventListener('click', () => button.closest('dialog').close());
  }
}

/**
 * Функция начала игры
 */
function startGame() {
  resetData();
  currentMode = MODE_SELECT.value;
  currentDifficulty = DIFFICULTY_SETTINGS[DIFFICULTY_SELECT.value];
  SETTINGS.hidden = true;
  GAME.hidden = false;
  timeLeft = currentDifficulty.time;

  updateTimeDisplay();
  updateAttemptsDisplay();
  updatePairsDisplay();
  createCards();
}

/**
 * Функция создания карточек
 */
function createCards() {
  GAME_BOARD.replaceChildren();
  const shuffledImages = [...CARD_IMAGES];
  shuffleArray(shuffledImages);
  const selectedImages = shuffledImages.slice(0, currentDifficulty.pairs);
  const cards = [...selectedImages, ...selectedImages];
  shuffleArray(cards);

  cards.forEach((image) => {
    const cardElement = CARD_TEMPLATE.content.cloneNode(true).querySelector('.card');
    cardElement.querySelector('.card__front').src = image.src;
    cardElement.dataset.id = image.id;
    GAME_BOARD.append(cardElement);
  });
}

/**
 * Перемешивание карточек
 */
function shuffleArray(items) {
  for (let index = items.length - 1; index > 0; index--) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[randomIndex]] = [items[randomIndex], items[index]];
  }
}

// Запускаем отсчёт только при первом открытии карточки.
function startTimer() {
  if (timerId !== null || currentMode === 'attempts') {
    return;
  }

  timerId = setInterval(() => {
    if (currentMode === 'time') {
      timeLeft--;
    } else {
      elapsedTime++;
    }

    updateTimeDisplay();
    if (currentMode === 'time' && timeLeft === 0) {
      endGame(false);
    }
  }, 1000);
}

function clearTimers() {
  clearInterval(timerId);
  clearTimeout(timeoutId);
  timerId = null;
  timeoutId = null;
}

function flipCard(card) {
  if (isBoardLocked || card.classList.contains('card--flipped')) {
    return;
  }

  startTimer();
  card.classList.add('card--flipped');

  if (firstCard === null) {
    firstCard = card;
    return;
  }

  secondCard = card;

  isBoardLocked = true;
  checkMatch();
}

/**
 * Проверка совпадения карточек
 */
function checkMatch() {
  attemptsUsed++;
  updateAttemptsDisplay();

  if (firstCard.dataset.id === secondCard.dataset.id) {
    firstCard.classList.add('card--matched');
    secondCard.classList.add('card--matched');
    matchedPairs++;
    updatePairsDisplay();
    finishTurn();
  } else {
    timeoutId = setTimeout(() => {
      closeUnmatchedCards();
      timeoutId = null;
      finishTurn();
    }, 1000);
  }
}

function closeUnmatchedCards() {
  for (const card of [firstCard, secondCard]) {
    if (card !== null && !card.classList.contains('card--matched')) {
      card.classList.remove('card--flipped');
    }
  }
}

function finishTurn() {
  if (matchedPairs === currentDifficulty.pairs) {
    endGame(true);
    return;
  }

  if (currentMode === 'attempts' && attemptsUsed === currentDifficulty.attempts) {
    endGame(false);
    return;
  }

  resetTurn();
}

function resetTurn() {
  firstCard = null;
  secondCard = null;
  isBoardLocked = false;
}

function getRemainingAttempts() {
  return currentDifficulty.attempts - attemptsUsed;
}

function updateAttemptsDisplay() {
  ATTEMPTS_COUNTER.textContent = currentMode === 'attempts' ? getRemainingAttempts() : '∞';
}

function getGameSeconds() {
  return currentMode === 'time' ? timeLeft : elapsedTime;
}

function updateTimeDisplay() {
  TIME_COUNTER.textContent = currentMode === 'attempts' ? '∞' : formatTime(getGameSeconds());
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const formattedMinutes = String(minutes).padStart(2, '0');
  const formattedSeconds = String(seconds).padStart(2, '0');

  return `${formattedMinutes}:${formattedSeconds}`;
}

function handleBoardClick(event) {
  const card = event.target.closest('.card');
  if (!card) {
    return;
  }
  flipCard(card);
}

function updatePairsDisplay() {
  PAIRS_COUNTER.textContent = `${matchedPairs}/${currentDifficulty.pairs}`;
}

// Завершение игры
function endGame(isWin) {
  clearTimers();
  closeUnmatchedCards();
  isBoardLocked = true;

  const difficulty = DIFFICULTY_SELECT.value;
  const score = currentMode === 'attempts' ? attemptsUsed : getGameSeconds();
  const bestScore = isWin
    ? saveBestScore(currentMode, difficulty, score)
    : getBestScore(currentMode, difficulty);

  showResults(isWin, bestScore);
}

// Сохранение лучшего результата
function saveBestScore(mode, difficulty, newScore) {
  const bestScore = getBestScore(mode, difficulty);
  if (!isBetterScore(mode, newScore, bestScore)) {
    return bestScore;
  }

  localStorage.setItem(createScoreKey(mode, difficulty), newScore);
  return newScore;
}

function formatBestScore(mode, bestScore) {
  if (bestScore === null) {
    return '—';
  }

  return mode === 'attempts' ? String(bestScore) : formatTime(bestScore);
}

// Загрузка лучших результатов в таблицу
function loadBestScores() {
  RECORDS_CELLS.forEach((cell) => {
    const { mode, difficulty } = cell.dataset;
    const bestScore = getBestScore(mode, difficulty);
    cell.textContent = formatBestScore(mode, bestScore);
  });

  RECORDS_DIALOG.showModal();
}

// Сброс игры
function resetGame() {
  resetData();
  GAME.hidden = true;
  SETTINGS.hidden = false;
  GAME_BOARD.replaceChildren();
}

// Сброс данных
function resetData() {
  clearTimers();
  elapsedTime = 0;
  timeLeft = 0;
  attemptsUsed = 0;
  matchedPairs = 0;
  resetTurn();
}

function showResults(isWin, bestScore) {
  const labels = RESULT_LABELS[currentMode];
  const hasAttemptLimit = currentMode === 'attempts';

  RESULTS_TITLE.textContent = isWin ? 'Победа' : 'Поражение';
  RESULTS_TITLE.classList.toggle('results__title--win', isWin);
  RESULTS_TIME_LABEL.textContent = labels.time;
  RESULTS_TIME.textContent = TIME_COUNTER.textContent;
  RESULTS_ATTEMPTS_LABEL.textContent = hasAttemptLimit
    ? 'Осталось попыток'
    : 'Использовано попыток';
  RESULTS_ATTEMPTS.textContent = hasAttemptLimit ? getRemainingAttempts() : attemptsUsed;
  RESULTS_PAIRS.textContent = PAIRS_COUNTER.textContent;
  RESULTS_BEST_LABEL.textContent = labels.best;
  RESULTS_BEST_VALUE.textContent = formatBestScore(currentMode, bestScore);
  RESULTS_DIALOG.showModal();
}

function createScoreKey(mode, difficulty) {
  return `${mode}:${difficulty}`;
}

function getBestScore(mode, difficulty) {
  const result = localStorage.getItem(createScoreKey(mode, difficulty));
  return result === null ? null : Number(result);
}

function isBetterScore(mode, newScore, bestScore) {
  if (bestScore === null) return true;

  if (mode === 'time') {
    return newScore > bestScore;
  }

  return newScore < bestScore;
}

document.addEventListener('DOMContentLoaded', initializeGame);
