const suits = ["♠", "♥", "♦", "♣"];
const ranks = [
  { label: "A", value: 11 },
  { label: "2", value: 2 },
  { label: "3", value: 3 },
  { label: "4", value: 4 },
  { label: "5", value: 5 },
  { label: "6", value: 6 },
  { label: "7", value: 7 },
  { label: "8", value: 8 },
  { label: "9", value: 9 },
  { label: "10", value: 10 },
  { label: "J", value: 10 },
  { label: "Q", value: 10 },
  { label: "K", value: 10 },
];

const STORAGE_KEY = "blackjack_accounts_v1";
const SESSION_KEY = "blackjack_current_user_v1";

const state = {
  deck: [],
  playerHand: [],
  dealerHand: [],
  bankroll: 500,
  startingBankroll: 500,
  currentBet: 50,
  roundActive: false,
  hideDealerHole: true,
  resolvingRound: false,
  currentUser: null,
  handsPlayed: 0,
};

const messageEl = document.getElementById("message");
const bankrollEl = document.getElementById("bankroll");
const accountNameEl = document.getElementById("account-name");
const accountRoleEl = document.getElementById("account-role");
const logoutButton = document.getElementById("logout-button");
const topupButton = document.getElementById("topup-button");
const dealerHandEl = document.getElementById("dealer-hand");
const playerHandEl = document.getElementById("player-hand");
const dealerScoreEl = document.getElementById("dealer-score");
const playerScoreEl = document.getElementById("player-score");
const playerTotalDisplayEl = document.getElementById("player-total-display");
const sessionNetCardEl = document.getElementById("session-net-card");
const sessionNetEl = document.getElementById("session-net");
const handsPlayedEl = document.getElementById("hands-played");
const recoveryNoteEl = document.getElementById("recovery-note");
const betEl = document.getElementById("bet");
const dealButton = document.getElementById("deal-button");
const hitButton = document.getElementById("hit-button");
const standButton = document.getElementById("stand-button");
const infoOpenButton = document.getElementById("info-open-button");
const soundButton = document.getElementById("sound-button");
const overlayEl = document.getElementById("result-overlay");
const overlayLabelEl = document.getElementById("overlay-label");
const overlayTitleEl = document.getElementById("overlay-title");
const overlayRewardEl = document.getElementById("overlay-reward");
const overlayTextEl = document.getElementById("overlay-text");
const overlayButton = document.getElementById("overlay-button");
const authOverlayEl = document.getElementById("auth-overlay");
const authMessageEl = document.getElementById("auth-message");
const authUsernameEl = document.getElementById("auth-username");
const authPasswordEl = document.getElementById("auth-password");
const authAgeEl = document.getElementById("auth-age");
const signupButton = document.getElementById("signup-button");
const loginButton = document.getElementById("login-button");
const topupOverlayEl = document.getElementById("topup-overlay");
const topupMessageEl = document.getElementById("topup-message");
const topupCloseButton = document.getElementById("topup-close-button");
const shopOptionEls = Array.from(document.querySelectorAll(".shop-option"));
const betPresetEls = Array.from(document.querySelectorAll(".bet-preset"));
const infoOverlayEl = document.getElementById("info-overlay");
const infoCloseButton = document.getElementById("info-close-button");

let audioContext = null;
let soundEnabled = true;

const seededAdminAccount = {
  username: "m1000",
  password: "Blabla07!!",
  bankroll: 5000,
  adultConfirmed: true,
  role: "admin",
};

function loadAccounts() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveAccounts(accounts) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

function ensureSeededAccounts() {
  const accounts = loadAccounts();
  const existing = accounts[seededAdminAccount.username];

  accounts[seededAdminAccount.username] = {
    ...seededAdminAccount,
    bankroll: existing && typeof existing.bankroll === "number"
      ? existing.bankroll
      : seededAdminAccount.bankroll,
  };

  saveAccounts(accounts);
}

function getStoredSession() {
  return window.localStorage.getItem(SESSION_KEY);
}

function setStoredSession(username) {
  if (username) {
    window.localStorage.setItem(SESSION_KEY, username);
  } else {
    window.localStorage.removeItem(SESSION_KEY);
  }
}

function persistCurrentUser() {
  if (!state.currentUser) {
    return;
  }

  const accounts = loadAccounts();
  const account = accounts[state.currentUser];

  if (!account) {
    return;
  }

  account.bankroll = state.bankroll;
  saveAccounts(accounts);
}

function ensureAudioContext() {
  if (!soundEnabled) {
    return null;
  }

  if (!audioContext) {
    const Context = window.AudioContext || window.webkitAudioContext;

    if (!Context) {
      soundEnabled = false;
      soundButton.textContent = "Sound: Off";
      return null;
    }

    audioContext = new Context();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }

  return audioContext;
}

function playTone({ frequency, duration, type = "sine", volume = 0.05, delay = 0 }) {
  const ctx = ensureAudioContext();

  if (!ctx) {
    return;
  }

  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playDealSound() {
  playTone({ frequency: 320, duration: 0.06, type: "square", volume: 0.03 });
  playTone({ frequency: 440, duration: 0.05, type: "square", volume: 0.025, delay: 0.045 });
}

function playWinSound() {
  playTone({ frequency: 523.25, duration: 0.12, type: "triangle", volume: 0.05 });
  playTone({ frequency: 659.25, duration: 0.12, type: "triangle", volume: 0.05, delay: 0.1 });
  playTone({ frequency: 783.99, duration: 0.18, type: "triangle", volume: 0.06, delay: 0.2 });
}

function playBlackjackSound() {
  playTone({ frequency: 523.25, duration: 0.1, type: "triangle", volume: 0.05 });
  playTone({ frequency: 659.25, duration: 0.1, type: "triangle", volume: 0.05, delay: 0.08 });
  playTone({ frequency: 783.99, duration: 0.12, type: "triangle", volume: 0.06, delay: 0.16 });
  playTone({ frequency: 1046.5, duration: 0.24, type: "sine", volume: 0.07, delay: 0.28 });
}

function playGoldSound() {
  playTone({ frequency: 587.33, duration: 0.08, type: "triangle", volume: 0.045 });
  playTone({ frequency: 783.99, duration: 0.12, type: "triangle", volume: 0.055, delay: 0.08 });
  playTone({ frequency: 987.77, duration: 0.18, type: "sine", volume: 0.06, delay: 0.18 });
}

function playPushSound() {
  playTone({ frequency: 392, duration: 0.1, type: "sine", volume: 0.035 });
  playTone({ frequency: 392, duration: 0.1, type: "sine", volume: 0.03, delay: 0.12 });
}

function playLossSound() {
  playTone({ frequency: 261.63, duration: 0.16, type: "sawtooth", volume: 0.035 });
  playTone({ frequency: 196, duration: 0.22, type: "sawtooth", volume: 0.03, delay: 0.12 });
}

function createDeck() {
  const deck = [];

  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ ...rank, suit, justDealt: false, justRevealed: false, dealOrder: 0 });
    }
  }

  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}

function drawCard(dealOrder = 0) {
  if (state.deck.length === 0) {
    state.deck = createDeck();
  }

  const card = state.deck.pop();
  card.dealOrder = dealOrder;
  card.justDealt = true;
  card.justRevealed = false;
  return card;
}

function handValue(hand) {
  let total = hand.reduce((sum, card) => sum + card.value, 0);
  let aceCount = hand.filter((card) => card.label === "A").length;

  while (total > 21 && aceCount > 0) {
    total -= 10;
    aceCount -= 1;
  }

  return total;
}

function isBlackjack(hand) {
  return hand.length === 2 && handValue(hand) === 21;
}

function isAuthenticated() {
  return Boolean(state.currentUser);
}

function updateControls() {
  const locked = state.roundActive || state.resolvingRound || !isAuthenticated();
  dealButton.disabled = locked || state.bankroll <= 0;
  hitButton.disabled = !state.roundActive || state.resolvingRound || !isAuthenticated();
  standButton.disabled = !state.roundActive || state.resolvingRound || !isAuthenticated();
  betEl.disabled = locked;
  logoutButton.disabled = !isAuthenticated();
  topupButton.disabled = !isAuthenticated();
}

function renderHand(container, hand, hideSecondCard = false) {
  container.innerHTML = "";

  hand.forEach((card, index) => {
    const cardEl = document.createElement("div");
    const hideCard = hideSecondCard && index === 1;
    const isRed = card.suit === "♥" || card.suit === "♦";
    const classes = ["card"];

    if (hideCard) {
      classes.push("back");
    }

    if (isRed && !hideCard) {
      classes.push("red");
    }

    if (card.justDealt) {
      classes.push(container === playerHandEl ? "dealt-player" : "dealt-dealer");
      cardEl.style.animationDelay = `${card.dealOrder * 120}ms`;
    }

    if (card.justRevealed) {
      classes.push("reveal");
    }

    cardEl.className = classes.join(" ");

    if (!hideCard) {
      cardEl.innerHTML = `
        <span class="card-value">${card.label}${card.suit}</span>
        <span class="card-suit">${card.suit}</span>
        <span class="card-value">${card.label}${card.suit}</span>
      `;
    }

    container.appendChild(cardEl);
  });
}

function renderScores() {
  const playerTotal = handValue(state.playerHand);
  playerScoreEl.textContent = playerTotal;
  playerTotalDisplayEl.textContent = playerTotal;

  if (state.hideDealerHole && state.dealerHand.length > 1) {
    dealerScoreEl.textContent = state.dealerHand[0].value;
  } else {
    dealerScoreEl.textContent = handValue(state.dealerHand);
  }
}

function render() {
  bankrollEl.textContent = `$${state.bankroll}`;
  accountNameEl.textContent = state.currentUser || "Guest";
  const accounts = loadAccounts();
  const role = state.currentUser && accounts[state.currentUser] ? accounts[state.currentUser].role : "";
  accountRoleEl.classList.toggle("hidden", role !== "admin");
  const sessionNet = state.bankroll - state.startingBankroll;
  sessionNetEl.textContent = `${sessionNet < 0 ? "-" : "+"}$${Math.abs(sessionNet)}`;
  sessionNetCardEl.classList.toggle("positive", sessionNet > 0);
  sessionNetCardEl.classList.toggle("negative", sessionNet < 0);
  handsPlayedEl.textContent = String(state.handsPlayed);
  recoveryNoteEl.textContent = sessionNet < 0
    ? "Past losses do not improve the next hand. Each hand is independent."
    : "Winning streaks do not improve the next hand either. Each hand is independent.";
  renderHand(dealerHandEl, state.dealerHand, state.hideDealerHole);
  renderHand(playerHandEl, state.playerHand);
  renderScores();
  updateControls();
}

function clearCardAnimations(hand) {
  hand.forEach((card) => {
    card.justDealt = false;
    card.justRevealed = false;
  });
}

function setMessage(text) {
  messageEl.textContent = text;
}

function setAuthMessage(text) {
  authMessageEl.textContent = text;
}

function showAuthOverlay() {
  authOverlayEl.classList.remove("hidden");
}

function hideAuthOverlay() {
  authOverlayEl.classList.add("hidden");
}

function showTopupOverlay() {
  topupOverlayEl.classList.remove("hidden");
}

function hideTopupOverlay() {
  topupOverlayEl.classList.add("hidden");
}

function showInfoOverlay() {
  playGoldSound();
  infoOverlayEl.classList.remove("hidden");
}

function hideInfoOverlay() {
  infoOverlayEl.classList.add("hidden");
}

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function showOverlay(variant, label, title, reward, text) {
  overlayEl.className = `overlay ${variant}`;
  overlayLabelEl.textContent = label;
  overlayTitleEl.textContent = title;
  overlayRewardEl.textContent = reward;
  overlayTextEl.textContent = text;
}

function hideOverlay() {
  overlayEl.className = "overlay hidden";
}

function resetBoard() {
  state.playerHand = [];
  state.dealerHand = [];
  state.roundActive = false;
  state.resolvingRound = false;
  state.hideDealerHole = true;
  betEl.value = 50;
  hideOverlay();
  render();
}

function applyLoggedInUser(username, bankroll) {
  state.currentUser = username;
  state.bankroll = bankroll;
  state.startingBankroll = bankroll;
  state.handsPlayed = 0;
  resetBoard();
  setStoredSession(username);
  hideAuthOverlay();
  setMessage(`Welcome back, ${username}. Place your bet and deal.`);
  render();
}

function settleRound(outcome) {
  const dealerTotal = handValue(state.dealerHand);
  const playerTotal = handValue(state.playerHand);
  const blackjack = isBlackjack(state.playerHand) && !isBlackjack(state.dealerHand);

  state.roundActive = false;
  state.resolvingRound = false;
  state.hideDealerHole = false;
  state.handsPlayed += 1;

  if (outcome === "player") {
    const payout = blackjack ? Math.floor(state.currentBet * 2.5) : state.currentBet * 2;
    const winnings = payout - state.currentBet;
    state.bankroll += payout;
    setMessage(blackjack ? `Blackjack. You win $${winnings}.` : `You win $${state.currentBet}.`);
    blackjack ? playBlackjackSound() : playWinSound();
    showOverlay(
      blackjack ? "blackjack" : "win",
      blackjack ? "Blackjack" : "Big win",
      blackjack ? "BLACKJACK" : "YOU WON",
      `+${winnings} chips`,
      blackjack
        ? `Perfect 21 on the deal. Your bankroll is now $${state.bankroll}.`
        : `You beat the dealer with ${playerTotal}. Your bankroll is now $${state.bankroll}.`
    );
  } else if (outcome === "push") {
    state.bankroll += state.currentBet;
    setMessage(`Push at ${playerTotal}. Your $${state.currentBet} bet is returned.`);
    playPushSound();
    showOverlay("push", "Round over", "PUSH", "+0 chips", `Both hands landed on ${playerTotal}. Bet returned.`);
  } else {
    if (playerTotal > 21) {
      setMessage("Bust. Dealer wins.");
      showOverlay("bust", "Round over", "BUST", `-${state.currentBet} chips`, `You went over 21 with ${playerTotal}.`);
    } else {
      setMessage(`Dealer wins ${dealerTotal} to ${playerTotal}.`);
      showOverlay("loss", "Round over", "DEALER WON", `-${state.currentBet} chips`, `Dealer ${dealerTotal}, you ${playerTotal}.`);
    }
    playLossSound();
  }

  persistCurrentUser();
  render();
}

async function dealerTurn() {
  if (state.resolvingRound) {
    return;
  }

  state.roundActive = false;
  state.resolvingRound = true;
  state.hideDealerHole = false;
  if (state.dealerHand[1]) {
    state.dealerHand[1].justRevealed = true;
  }
  setMessage("Dealer reveals the hole card.");
  render();
  await wait(700);
  clearCardAnimations(state.dealerHand);

  while (handValue(state.dealerHand) < 17) {
    state.dealerHand.push(drawCard());
    playDealSound();
    setMessage(`Dealer draws to ${handValue(state.dealerHand)}.`);
    render();
    await wait(650);
    clearCardAnimations(state.dealerHand);
  }

  const dealerTotal = handValue(state.dealerHand);
  const playerTotal = handValue(state.playerHand);

  setMessage(`Dealer stands on ${dealerTotal}.`);
  render();
  await wait(850);

  if (dealerTotal > 21 || dealerTotal < playerTotal) {
    settleRound("player");
  } else if (dealerTotal === playerTotal) {
    settleRound("push");
  } else {
    settleRound("dealer");
  }
}

function startRound() {
  if (!isAuthenticated()) {
    showAuthOverlay();
    setAuthMessage("Log in or create an account first.");
    return;
  }

  const bet = Number(betEl.value);

  if (!Number.isFinite(bet) || bet < 10 || bet % 10 !== 0) {
    setMessage("Bet must be at least $10 in increments of $10.");
    return;
  }

  if (bet > state.bankroll) {
    setMessage("Your bet exceeds your bankroll.");
    return;
  }

  state.currentBet = bet;
  state.bankroll -= bet;
  persistCurrentUser();
  state.deck = createDeck();
  state.playerHand = [];
  state.dealerHand = [];
  state.playerHand.push(drawCard(0));
  state.dealerHand.push(drawCard(1));
  state.playerHand.push(drawCard(2));
  state.dealerHand.push(drawCard(3));
  state.roundActive = true;
  state.resolvingRound = false;
  state.hideDealerHole = true;
  hideOverlay();
  playDealSound();
  render();
  window.setTimeout(() => {
    clearCardAnimations(state.playerHand);
    clearCardAnimations(state.dealerHand);
  }, 700);

  const playerBlackjack = isBlackjack(state.playerHand);
  const dealerBlackjack = isBlackjack(state.dealerHand);

  if (playerBlackjack || dealerBlackjack) {
    if (playerBlackjack && dealerBlackjack) {
      settleRound("push");
    } else if (playerBlackjack) {
      settleRound("player");
    } else {
      settleRound("dealer");
    }
  } else {
    setMessage("Round live. Hit for another card or stand.");
    render();
  }
}

function hit() {
  if (state.resolvingRound || !state.roundActive) {
    return;
  }

  state.playerHand.push(drawCard());
  playDealSound();
  const total = handValue(state.playerHand);
  render();
  window.setTimeout(() => {
    clearCardAnimations(state.playerHand);
  }, 550);

  if (total > 21) {
    settleRound("dealer");
  } else if (total === 21) {
    dealerTurn();
  } else {
    setMessage(`You drew to ${total}.`);
    render();
  }
}

function stand() {
  if (state.resolvingRound || !state.roundActive) {
    return;
  }

  dealerTurn();
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  soundButton.textContent = soundEnabled ? "Sound: On" : "Sound: Off";

  if (soundEnabled) {
    ensureAudioContext();
    playTone({ frequency: 660, duration: 0.05, type: "triangle", volume: 0.03 });
  }
}

function normalizeCredentials() {
  const username = authUsernameEl.value.trim();
  const password = authPasswordEl.value.trim();
  return { username, password };
}

function validateAuthFields(username, password) {
  if (!authAgeEl.checked) {
    setAuthMessage("You must confirm you are 18+ to enter the table.");
    return false;
  }

  if (username.length < 3) {
    setAuthMessage("Username must be at least 3 characters.");
    return false;
  }

  if (password.length < 4) {
    setAuthMessage("Password must be at least 4 characters.");
    return false;
  }

  return true;
}

function signup() {
  const { username, password } = normalizeCredentials();

  if (!validateAuthFields(username, password)) {
    return;
  }

  const accounts = loadAccounts();

  if (accounts[username]) {
    setAuthMessage("That username already exists. Log in instead.");
    return;
  }

  accounts[username] = {
    password,
    bankroll: 500,
    adultConfirmed: true,
  };
  saveAccounts(accounts);
  setAuthMessage("Account created. You are in.");
  applyLoggedInUser(username, 500);
}

function login() {
  const { username, password } = normalizeCredentials();

  if (!validateAuthFields(username, password)) {
    return;
  }

  const accounts = loadAccounts();
  const account = accounts[username];

  if (!account || account.password !== password) {
    setAuthMessage("Wrong username or password.");
    return;
  }

  applyLoggedInUser(username, Number(account.bankroll) || 500);
}

function logout() {
  state.currentUser = null;
  state.bankroll = 500;
  state.startingBankroll = 500;
  state.handsPlayed = 0;
  resetBoard();
  setStoredSession(null);
  authPasswordEl.value = "";
  setAuthMessage("Create an account or log in to keep your bankroll saved in this browser.");
  hideTopupOverlay();
  showAuthOverlay();
  setMessage("Log in to play.");
}

function openTopup() {
  if (!isAuthenticated()) {
    showAuthOverlay();
    return;
  }

  topupMessageEl.textContent = "Demo mode only. This simulates a purchase in the browser and does not charge real money.";
  showTopupOverlay();
}

function applyTopup(chips, price) {
  if (!isAuthenticated()) {
    return;
  }

  state.bankroll += chips;
  persistCurrentUser();
  topupMessageEl.textContent = `Demo purchase complete: +${chips} chips for Rs ${price}.`;
  setMessage(`Added ${chips} chips in demo mode. Bankroll is now $${state.bankroll}.`);
  playWinSound();
  render();
}

function restoreSession() {
  const username = getStoredSession();

  if (!username) {
    showAuthOverlay();
    setMessage("Log in to play.");
    render();
    return;
  }

  const accounts = loadAccounts();
  const account = accounts[username];

  if (!account) {
    setStoredSession(null);
    showAuthOverlay();
    setMessage("Log in to play.");
    render();
    return;
  }

  applyLoggedInUser(username, Number(account.bankroll) || 500);
}

dealButton.addEventListener("click", startRound);
hitButton.addEventListener("click", hit);
standButton.addEventListener("click", stand);
logoutButton.addEventListener("click", logout);
overlayButton.addEventListener("click", hideOverlay);
soundButton.addEventListener("click", toggleSound);
signupButton.addEventListener("click", signup);
loginButton.addEventListener("click", login);
topupButton.addEventListener("click", openTopup);
topupCloseButton.addEventListener("click", hideTopupOverlay);
infoOpenButton.addEventListener("click", showInfoOverlay);
infoCloseButton.addEventListener("click", hideInfoOverlay);
shopOptionEls.forEach((button) => {
  button.addEventListener("click", () => {
    applyTopup(Number(button.dataset.chips), Number(button.dataset.price));
  });
});
betPresetEls.forEach((button) => {
  button.addEventListener("click", () => {
    betEl.value = button.dataset.bet;
  });
});
authPasswordEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    login();
  }
});

ensureSeededAccounts();
restoreSession();
render();
