(() => {
  "use strict";

  const displayEl = document.getElementById("display");
  const expressionEl = document.getElementById("expression");
  const historyEl = document.getElementById("history");
  const keysEl = document.getElementById("keys");
  const mascotEl = document.getElementById("mascot");
  const speechEl = document.getElementById("speech");
  const soundToggleBtn = document.getElementById("soundToggle");
  const themeButtons = document.querySelectorAll(".theme-btn");
  const calculatorEl = document.getElementById("calculator");
  const nameModalOverlay = document.getElementById("nameModalOverlay");
  const nameForm = document.getElementById("nameForm");
  const nameInput = document.getElementById("nameInput");
  const nameError = document.getElementById("nameError");
  const userBadge = document.getElementById("userBadge");
  const userBadgeText = document.getElementById("userBadgeText");

  const MAX_DIGITS = 12;
  const NAME_STORAGE_KEY = "kalkulatorCeria_nama";

  const state = {
    current: "0",
    previous: null,
    operator: null,
    waitingForNext: false,
    justEvaluated: false,
    history: [],
  };

  let soundOn = true;
  let userName = "";

  const PRAISES = [
    (n) => `Hebat sekali, ${n}! 🎉`,
    (n) => `${n} jago berhitung! 🌟`,
    (n) => `Keren banget, ${n}! 👏`,
    (n) => `Wah, pintar, ${n}! 😻`,
    (n) => `Mantap, ${n}! Terus semangat! 💪`,
    (n) => `Asyik ${n}, benar terus! 🎈`,
    (n) => `${n} bintang matematika! ⭐`,
  ];

  const IDLE_MESSAGES = [
    (n) => `Ayo berhitung bersama, ${n}!`,
    (n) => `Ketuk angka untuk mulai, ${n} ✨`,
    (n) => `Aku siap membantumu, ${n}!`,
  ];

  const BIG_NUMBER_MESSAGES = [
    (n) => `Wow ${n}, angkanya besar sekali! 🤩`,
    (n) => `Keren, ${n}! Itu angka yang besar! 🤩`,
  ];

  const ERROR_MESSAGES = [
    (n) => `Ups, ${n}! Tidak bisa bagi dengan nol! 😵`,
    (n) => `Wah ${n}, angka tidak boleh dibagi nol ya! 😵`,
  ];

  // ---------- Name / greeting ----------
  function sanitizeName(raw) {
    return raw.replace(/\s+/g, " ").trim().slice(0, 20);
  }

  function loadStoredName() {
    try {
      return sanitizeName(localStorage.getItem(NAME_STORAGE_KEY) || "");
    } catch (e) {
      return "";
    }
  }

  function saveStoredName(name) {
    try {
      localStorage.setItem(NAME_STORAGE_KEY, name);
    } catch (e) {
      /* localStorage unavailable, ignore */
    }
  }

  function isModalOpen() {
    return !nameModalOverlay.classList.contains("hidden");
  }

  function openNameModal(prefill) {
    nameError.classList.remove("show");
    nameInput.value = prefill || "";
    nameModalOverlay.classList.remove("hidden");
    setTimeout(() => nameInput.focus(), 150);
  }

  function closeNameModal() {
    nameModalOverlay.classList.add("hidden");
  }

  function applyName(name, { greet = true } = {}) {
    userName = name;
    userBadgeText.textContent = `Halo, ${name}! 👋`;
    userBadge.hidden = false;
    if (greet) {
      setMascot("😺", `Halo, ${name}! Ayo berhitung bersama! 👋`, { bounce: false });
    }
  }

  nameForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = sanitizeName(nameInput.value);
    if (!name) {
      nameError.classList.add("show");
      nameInput.classList.remove("shake");
      void nameInput.offsetWidth;
      nameInput.classList.add("shake");
      nameInput.focus();
      return;
    }
    saveStoredName(name);
    applyName(name);
    closeNameModal();
    beep(660, 0.12, "sine", 0.05);
  });

  userBadge.addEventListener("click", () => {
    openNameModal(userName);
  });

  function setMascot(emoji, message, { bounce = true, shake = false } = {}) {
    mascotEl.textContent = emoji;
    speechEl.textContent = message;
    if (bounce) {
      mascotEl.classList.remove("bounce");
      void mascotEl.offsetWidth;
      mascotEl.classList.add("bounce");
    }
    speechEl.classList.remove("pop");
    void speechEl.offsetWidth;
    speechEl.classList.add("pop");
    if (shake) {
      displayEl.classList.remove("shake");
      void displayEl.offsetWidth;
      displayEl.classList.add("shake");
    }
  }

  function randomFrom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function displayName() {
    return userName || "Teman";
  }

  function pickMsg(list) {
    return randomFrom(list)(displayName());
  }

  // ---------- Sound (Web Audio API, no external assets) ----------
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function beep(freq, duration = 0.09, type = "sine", gainVal = 0.08) {
    if (!soundOn) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainVal;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playNumberSound() {
    beep(440 + Math.random() * 220, 0.08, "triangle");
  }
  function playOperatorSound() {
    beep(330, 0.12, "square", 0.06);
  }
  function playClearSound() {
    beep(180, 0.18, "sawtooth", 0.06);
  }
  function playEqualsSound() {
    const ctx = ensureAudio();
    if (!ctx || !soundOn) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => beep(f, 0.18, "triangle", 0.07), i * 90);
    });
  }
  function playErrorSound() {
    beep(120, 0.3, "sawtooth", 0.09);
  }

  soundToggleBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    soundToggleBtn.textContent = soundOn ? "🔊 Suara" : "🔇 Bisu";
    soundToggleBtn.classList.toggle("off", !soundOn);
    soundToggleBtn.setAttribute("aria-pressed", String(soundOn));
    if (soundOn) ensureAudio();
  });

  // ---------- Confetti ----------
  const canvas = document.getElementById("confetti-canvas");
  const ctx2d = canvas.getContext("2d");
  let confettiParticles = [];
  let confettiRunning = false;

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  const CONFETTI_COLORS = ["#ff6f91", "#ffb347", "#6bcb77", "#00b4d8", "#ffd23f", "#c77dff"];

  function launchConfetti(count = 60) {
    const originX = canvas.width / 2;
    for (let i = 0; i < count; i++) {
      confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 120,
        y: canvas.height * 0.35,
        vx: (Math.random() - 0.5) * 8,
        vy: -(Math.random() * 9 + 4),
        size: Math.random() * 7 + 4,
        color: randomFrom(CONFETTI_COLORS),
        rotation: Math.random() * 360,
        vr: (Math.random() - 0.5) * 12,
        gravity: 0.28,
        life: 0,
        maxLife: 90 + Math.random() * 30,
      });
    }
    if (!confettiRunning) {
      confettiRunning = true;
      requestAnimationFrame(animateConfetti);
    }
  }

  function animateConfetti() {
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
    confettiParticles.forEach((p) => {
      p.vy += p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vr;
      p.life++;
      ctx2d.save();
      ctx2d.translate(p.x, p.y);
      ctx2d.rotate((p.rotation * Math.PI) / 180);
      ctx2d.fillStyle = p.color;
      ctx2d.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx2d.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx2d.restore();
    });
    confettiParticles = confettiParticles.filter((p) => p.life < p.maxLife && p.y < canvas.height + 40);
    if (confettiParticles.length > 0) {
      requestAnimationFrame(animateConfetti);
    } else {
      confettiRunning = false;
      ctx2d.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  // ---------- Ripple effect on buttons ----------
  function addRipple(e, btn) {
    const rect = btn.getBoundingClientRect();
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    const size = Math.max(rect.width, rect.height);
    const clientX = e.clientX ?? rect.left + rect.width / 2;
    const clientY = e.clientY ?? rect.top + rect.height / 2;
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${clientX - rect.left - size / 2}px`;
    ripple.style.top = `${clientY - rect.top - size / 2}px`;
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 500);
  }

  // ---------- Calculator logic ----------
  function formatNumber(numStr) {
    const num = Number(numStr);
    if (!Number.isFinite(num)) return "Error";
    let str = num.toString();
    if (str.length > MAX_DIGITS) {
      if (Math.abs(num) >= 1e12 || (Math.abs(num) < 1e-6 && num !== 0)) {
        str = num.toExponential(4);
      } else {
        str = num.toPrecision(MAX_DIGITS).replace(/\.?0+$/, "");
      }
    }
    return str;
  }

  function updateDisplay() {
    displayEl.textContent = state.current;
    if (state.operator && state.previous !== null) {
      expressionEl.textContent = `${state.previous} ${state.operator}`;
    } else {
      expressionEl.textContent = " ";
    }
    document.querySelectorAll(".key.op").forEach((b) => {
      b.classList.toggle("selected", b.dataset.op === state.operator && state.waitingForNext);
    });
  }

  function updateHistory() {
    historyEl.textContent = state.history.slice(-1)[0] || "";
  }

  function inputDigit(digit) {
    playNumberSound();
    if (state.waitingForNext || state.justEvaluated) {
      state.current = digit;
      state.waitingForNext = false;
      state.justEvaluated = false;
    } else {
      state.current = state.current === "0" ? digit : state.current + digit;
    }
    if (state.current.replace("-", "").replace(".", "").length > MAX_DIGITS) {
      state.current = state.current.slice(0, -1);
    }
    updateDisplay();
  }

  function inputDecimal() {
    playNumberSound();
    if (state.waitingForNext || state.justEvaluated) {
      state.current = "0.";
      state.waitingForNext = false;
      state.justEvaluated = false;
    } else if (!state.current.includes(".")) {
      state.current += ".";
    }
    updateDisplay();
  }

  function clearAll() {
    playClearSound();
    state.current = "0";
    state.previous = null;
    state.operator = null;
    state.waitingForNext = false;
    state.justEvaluated = false;
    updateDisplay();
    setMascot("😺", pickMsg(IDLE_MESSAGES));
  }

  function backspace() {
    playOperatorSound();
    if (state.justEvaluated) {
      state.current = "0";
      state.justEvaluated = false;
    } else if (state.current.length > 1) {
      state.current = state.current.slice(0, -1);
    } else {
      state.current = "0";
    }
    updateDisplay();
  }

  function toggleSign() {
    playOperatorSound();
    if (state.current !== "0") {
      state.current = state.current.startsWith("-") ? state.current.slice(1) : "-" + state.current;
    }
    updateDisplay();
  }

  function inputPercent() {
    playOperatorSound();
    const value = parseFloat(state.current) / 100;
    state.current = formatNumber(value.toString());
    updateDisplay();
    setMascot("🤓", "Persen itu artinya per seratus!", { bounce: false });
  }

  function compute(a, op, b) {
    switch (op) {
      case "+": return a + b;
      case "−": return a - b;
      case "×": return a * b;
      case "÷": return b === 0 ? NaN : a / b;
      default: return b;
    }
  }

  function chooseOperator(op) {
    const inputValue = parseFloat(state.current);

    if (state.operator && state.waitingForNext) {
      state.operator = op;
      updateDisplay();
      return;
    }

    if (state.previous === null) {
      state.previous = inputValue;
    } else if (state.operator) {
      const result = compute(state.previous, state.operator, inputValue);
      if (Number.isNaN(result)) {
        handleDivideByZero();
        return;
      }
      state.previous = result;
      state.current = formatNumber(result.toString());
    }

    playOperatorSound();
    state.operator = op;
    state.waitingForNext = true;
    state.justEvaluated = false;
    updateDisplay();
    setMascot("🤔", "Lanjut angka berikutnya...", { bounce: false });
  }

  function handleDivideByZero() {
    playErrorSound();
    state.current = "Tak terhingga";
    state.previous = null;
    state.operator = null;
    state.waitingForNext = false;
    state.justEvaluated = true;
    displayEl.textContent = state.current;
    expressionEl.textContent = " ";
    setMascot("😵", pickMsg(ERROR_MESSAGES), { shake: true });
  }

  function equals() {
    if (state.operator === null || state.previous === null) return;
    const inputValue = parseFloat(state.current);
    const result = compute(state.previous, state.operator, inputValue);

    if (Number.isNaN(result)) {
      handleDivideByZero();
      return;
    }

    const expressionText = `${formatNumber(state.previous.toString())} ${state.operator} ${formatNumber(inputValue.toString())} =`;
    const resultText = formatNumber(result.toString());

    playEqualsSound();
    launchConfetti();

    state.history.push(`${expressionText} ${resultText}`);
    if (state.history.length > 5) state.history.shift();

    state.current = resultText;
    state.previous = null;
    state.operator = null;
    state.waitingForNext = false;
    state.justEvaluated = true;

    expressionEl.textContent = expressionText;
    displayEl.textContent = state.current;
    updateHistory();

    const big = Math.abs(result) >= 1000;
    setMascot(big ? "🤩" : "🎉", big ? pickMsg(BIG_NUMBER_MESSAGES) : pickMsg(PRAISES));
  }

  function handleAction(action, target) {
    switch (action) {
      case "clear": clearAll(); break;
      case "backspace": backspace(); break;
      case "sign": toggleSign(); break;
      case "percent": inputPercent(); break;
      case "operator": chooseOperator(target.dataset.op); break;
      case "equals": equals(); break;
      case "decimal": inputDecimal(); break;
      default: break;
    }
  }

  keysEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".key");
    if (!btn) return;
    addRipple(e, btn);

    if (btn.dataset.num !== undefined && btn.dataset.action === undefined) {
      inputDigit(btn.dataset.num);
      return;
    }
    handleAction(btn.dataset.action, btn);
  });

  // ---------- Keyboard support ----------
  window.addEventListener("keydown", (e) => {
    if (isModalOpen()) return;
    const key = e.key;
    let btn = null;
    if (/^[0-9]$/.test(key)) {
      inputDigit(key);
      btn = keysEl.querySelector(`[data-num="${key}"]`);
    } else if (key === ".") {
      inputDecimal();
      btn = keysEl.querySelector('[data-action="decimal"]');
    } else if (key === "+" || key === "-" || key === "*" || key === "/") {
      const map = { "+": "+", "-": "−", "*": "×", "/": "÷" };
      chooseOperator(map[key]);
      btn = keysEl.querySelector(`[data-op="${map[key]}"]`);
    } else if (key === "Enter" || key === "=") {
      e.preventDefault();
      equals();
      btn = keysEl.querySelector('[data-action="equals"]');
    } else if (key === "Backspace") {
      backspace();
      btn = keysEl.querySelector('[data-action="backspace"]');
    } else if (key === "Escape") {
      clearAll();
      btn = keysEl.querySelector('[data-action="clear"]');
    } else if (key === "%") {
      inputPercent();
      btn = keysEl.querySelector('[data-action="percent"]');
    }
    if (btn) {
      btn.classList.add("selected");
      setTimeout(() => btn.classList.remove("selected"), 120);
    }
  });

  // ---------- Theme switching ----------
  themeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      themeButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.body.dataset.theme = btn.dataset.theme;
      beep(660, 0.1, "sine", 0.05);
    });
  });

  // ---------- Init ----------
  updateDisplay();
  const storedName = loadStoredName();
  if (storedName) {
    applyName(storedName, { greet: false });
    setMascot("😺", `Selamat datang kembali, ${storedName}! 👋`, { bounce: false });
    closeNameModal();
  } else {
    setMascot("😺", "Ayo berhitung bersama!", { bounce: false });
    openNameModal();
  }
})();
