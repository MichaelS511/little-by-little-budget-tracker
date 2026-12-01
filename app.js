(() => {
  const STORAGE_KEY = 'little-by-little-budget-v2';
  const localDateString = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const suggestedDeadline = new Date();
  suggestedDeadline.setDate(suggestedDeadline.getDate() + 42);
  const defaults = {
    goalName: 'Pokémon booster box', target: 60, deadline: localDateString(suggestedDeadline),
    petName: 'Ember', saved: 0, history: [], hearts: 5,
    lastFedAt: Date.now(), lossesThisCycle: 0
  };
  let state = { ...defaults };
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored && typeof stored === 'object') {
      state = { ...defaults, ...stored };
    }
  } catch (_) { /* The tracker remains usable if browser storage is unavailable. */ }
  const storedTarget = Number(state.target);
  const storedBalance = Number(state.saved);
  state.target = Number.isFinite(storedTarget) && storedTarget > 0 ? storedTarget : defaults.target;
  state.saved = Number.isFinite(storedBalance) ? Math.max(0, storedBalance) : 0;
  state.history = Array.isArray(state.history) ? state.history : [];
  state.hearts = Math.min(5, Math.max(0, Number(state.hearts) || 0));
  state.lastFedAt = Number(state.lastFedAt) || Date.now();
  state.lossesThisCycle = Math.max(0, Number(state.lossesThisCycle) || 0);
  if (!state.deadline) state.deadline = defaults.deadline;

  const $ = (id) => document.getElementById(id);
  const saveDialog = $('saveDialog');
  const removeDialog = $('removeDialog');
  const settingsDialog = $('settingsDialog');
  let toastTimer;
  const money = (value) => Number(value).toLocaleString(undefined, { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const persist = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) {} };

  function fitAmounts() {
    const group = document.querySelector('.amount-row > div');
    group.style.fontSize = '39px';
    if (!group.clientWidth || !group.scrollWidth) return;
    const fit = Math.min(1, group.clientWidth / group.scrollWidth);
    group.style.fontSize = `${Math.max(16, 39 * fit)}px`;
  }

  function deadlineText() {
    const due = new Date(`${state.deadline}T00:00:00`);
    if (Number.isNaN(due.getTime())) return 'Add a goal deadline';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.round((due - today) / 86400000);
    const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(due);
    if (state.saved >= state.target) return days > 0 ? `You reached the goal before ${date}.` : `You reached the goal by ${date}.`;
    if (days < 0) return `The deadline was ${date}, ${Math.abs(days)} days ago.`;
    if (days === 0) return 'The deadline is today, and the goal is not complete.';
    const weeklyAmount = ((state.target - state.saved) * 7) / days;
    return `The deadline is ${date}. Save about $${money(weeklyAmount)} each week to reach it.`;
  }

  const CARE_DAY = 24 * 60 * 60 * 1000;
  const WARNING_WINDOW = 6 * 60 * 60 * 1000;
  function durationText(milliseconds) {
    const totalMinutes = Math.max(0, Math.ceil(milliseconds / 60000));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return hours ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${minutes}m`;
  }

  function renderCare() {
    const now = Date.now();
    const elapsed = Math.max(0, now - state.lastFedAt);
    const dueLosses = Math.max(0, Math.floor(elapsed / CARE_DAY) - 1);
    if (dueLosses > state.lossesThisCycle) {
      state.hearts = Math.max(0, state.hearts - (dueLosses - state.lossesThisCycle));
      state.lossesThisCycle = dueLosses;
      persist();
    }

    const hungry = elapsed >= CARE_DAY;
    const nextLossAt = state.lastFedAt + (state.lossesThisCycle + 2) * CARE_DAY;
    const beforeHunger = CARE_DAY - elapsed;
    const beforeHeartLoss = nextLossAt - now;
    const careCard = $('petCareCard');
    const title = $('careTitle');
    const message = $('careMessage');
    const remainingHearts = $('heartMeter');
    remainingHearts.replaceChildren();
    for (let i = 0; i < 5; i++) {
      const heart = document.createElement('span');
      heart.className = i < state.hearts ? 'care-heart' : 'care-heart faded';
      heart.textContent = '';
      remainingHearts.append(heart);
    }
    remainingHearts.setAttribute('aria-label', `${state.hearts} of 5 hearts remaining`);

    if (state.hearts === 0) {
      careCard.dataset.care = 'critical';
      title.textContent = `${state.petName} needs to rest.`;
      message.textContent = `She has no hearts left. Logging money in restores one heart and starts a fresh care timer.`;
    } else if (hungry && beforeHeartLoss <= WARNING_WINDOW) {
      careCard.dataset.care = 'warning';
      title.textContent = `${state.petName} is hungry.`;
      message.textContent = `She will lose a heart in ${durationText(beforeHeartLoss)}. Log money in if you want to care for her.`;
    } else if (hungry) {
      careCard.dataset.care = 'hungry';
      title.textContent = `${state.petName} is hungry.`;
      message.textContent = `She will lose a heart in ${durationText(beforeHeartLoss)}. Money-in helps her feel better.`;
    } else if (beforeHunger <= WARNING_WINDOW) {
      careCard.dataset.care = 'warning';
      title.textContent = `${state.petName} will need care soon.`;
      message.textContent = `She will get hungry in ${durationText(beforeHunger)} without a money-in entry.`;
    } else if (state.hearts < 5) {
      careCard.dataset.care = 'recovering';
      title.textContent = `${state.petName} is resting.`;
      message.textContent = `She has ${state.hearts} hearts. A money-in entry restores one heart.`;
    } else {
      careCard.dataset.care = 'well';
      title.textContent = `${state.petName} is feeling bright.`;
      message.textContent = `Next care reminder in ${durationText(beforeHunger)}.`;
    }

    $('dragonStage').dataset.care = state.hearts === 0 ? 'critical' : hungry ? 'hungry' : 'well';
  }

  function render() {
    const ratio = state.target > 0 ? state.saved / state.target : 0;
    const percent = Math.floor(ratio * 100);
    const growth = Math.min(1, Math.max(0, ratio));
    const level = Math.min(100, Math.floor(growth * 99) + 1);
    const atMaxLevel = level === 100;
    const goalReached = state.saved >= state.target;
    const nextLevel = Math.min(100, level + 1);
    const nextLevelAmount = Math.ceil((nextLevel - 1) * state.target / 99 * 100) / 100;
    const stageName = level < 10 ? 'She is beginning to grow.' : level < 25 ? 'Her wings are getting stronger.' : level < 50 ? 'She is guarding a growing pile.' : level < 75 ? 'Her wings are shining.' : level < 100 ? 'She is close to her full size.' : 'She is fully grown at level 100.';
    $('goalName').textContent = state.goalName;
    $('deadlineLabel').textContent = deadlineText();
    $('petName').textContent = state.petName;
    $('dragonTitle').textContent = `${state.petName} the dragon`;
    $('dragonDesc').textContent = `${state.petName}, a friendly dragon resting on a pile of coins.`;
    $('savedAmount').textContent = money(state.saved);
    $('goalAmount').textContent = money(state.target);
    $('percentLabel').textContent = `${percent}%`;
    $('progressFill').style.width = `${Math.min(100, percent)}%`;
    $('progressSpark').style.left = `${Math.min(100, percent)}%`;
    $('progressBar').setAttribute('aria-valuenow', String(Math.min(100, percent)));
    $('remainingLabel').textContent = goalReached ? 'Goal reached!' : `$${money(state.target - state.saved)} to go`;
    $('transactionCount').textContent = state.history.length;
    $('openRemoveButton').disabled = state.saved <= 0;
    $('levelBadge').textContent = `LEVEL ${level}`;
    $('stageName').textContent = atMaxLevel ? 'She is fully grown at level 100.' : goalReached ? 'You reached the goal, and she is still growing.' : stageName;
    $('nextLevel').textContent = atMaxLevel ? '100' : String(nextLevel);
    $('nextMilestone').textContent = atMaxLevel ? `${state.petName} has reached her maximum size.` : `The next level is ${nextLevel}.`;
    $('milestoneDetail').textContent = atMaxLevel
      ? 'Level 100 is her biggest size. She is sitting on a mountain of treasure.'
      : `${goalReached ? 'You reached the goal. ' : ''}You need $${money(Math.max(0, nextLevelAmount - state.saved))} to reach level ${nextLevel}.`;
    const mobileStage = window.matchMedia('(max-width: 760px)').matches;
    $('dragonWrap').style.transform = `scale(${1 + growth * (mobileStage ? .35 : .45)})`;
    $('coinPile').style.transform = `translateX(-50%) scale(${1 + growth * .35})`;
    $('coinPile').style.filter = growth >= .7 ? 'drop-shadow(0 0 7px rgba(233,182,88,.65))' : '';
    $('dragonStage').style.minHeight = `${(mobileStage ? 270 : 297) + growth * 110}px`;
    renderCare();
    fitAmounts();

    const history = $('saveHistory');
    history.replaceChildren();
    if (!state.history.length) {
      const empty = document.createElement('li');
      empty.className = 'empty-history';
      empty.textContent = 'Your first money move will show up here.';
      history.append(empty);
    } else {
      state.history.forEach((item) => {
        const isOut = item.type === 'out' || item.type === 'remove';
        const row = document.createElement('li');
        row.className = `transaction-entry ${isOut ? 'transaction-out' : 'transaction-in'}`;
        const description = document.createElement('div');
        description.className = 'transaction-description';
        const name = document.createElement('strong');
        name.textContent = item.name || (isOut ? 'Money out' : 'Money in');
        const date = document.createElement('span');
        date.textContent = item.date || '';
        description.append(name, date);
        const amount = document.createElement('span');
        amount.className = 'transaction-amount';
        amount.textContent = `${isOut ? '-' : '+'}$${money(item.amount)}`;
        row.append(description, amount);
        history.append(row);
      });
    }
  }

  function showToast(message) {
    $('toast').textContent = message;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2500);
  }

  function celebrate() {
    const stage = $('dragonStage');
    stage.classList.remove('celebrate'); void stage.offsetWidth; stage.classList.add('celebrate');
    setTimeout(() => stage.classList.remove('celebrate'), 800);
    const rain = $('coinRain');
    for (let i = 0; i < 14; i++) {
      const coin = document.createElement('span'); coin.className = 'rain-coin'; coin.textContent = '$';
      coin.style.left = `${8 + Math.random() * 84}%`; coin.style.animationDelay = `${Math.random() * .35}s`; coin.style.color = i % 3 ? '#d49b42' : '#74815e';
      rain.append(coin); setTimeout(() => coin.remove(), 1700);
    }
  }

  function openSettings() {
    $('goalInput').value = state.goalName;
    $('targetInput').value = state.target;
    $('deadlineInput').value = state.deadline;
    $('nameInput').value = state.petName;
    settingsDialog.showModal();
  }

  $('todayLabel').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
  $('openSaveButton').addEventListener('click', () => {
    $('saveName').value = ''; $('saveInput').value = ''; $('saveError').textContent = '';
    saveDialog.showModal(); $('saveName').focus();
  });
  $('openRemoveButton').addEventListener('click', () => {
    if (state.saved <= 0) return;
    $('removeName').value = ''; $('removeInput').value = ''; $('removeInput').max = state.saved;
    $('removeBalance').textContent = money(state.saved); $('removeError').textContent = '';
    removeDialog.showModal(); $('removeName').focus();
  });
  $('settingsButton').addEventListener('click', openSettings);
  $('editGoalButton').addEventListener('click', openSettings);
  document.querySelectorAll('.quick-amounts button').forEach(button => button.addEventListener('click', () => {
    $('saveInput').value = button.dataset.amount; $('saveInput').focus();
  }));

  $('saveForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = Number($('saveInput').value);
    const name = $('saveName').value.trim();
    if (!name) { $('saveError').textContent = 'Give this money a name.'; return; }
    if (!Number.isFinite(amount) || amount <= 0) { $('saveError').textContent = 'Choose an amount greater than zero.'; return; }
    renderCare();
    state.saved = Math.round((state.saved + amount) * 100) / 100;
    state.hearts = Math.min(5, state.hearts + 1);
    state.lastFedAt = Date.now();
    state.lossesThisCycle = 0;
    state.history.unshift({ type: 'in', name, amount, date: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date()) });
    persist(); render(); saveDialog.close(); celebrate();
    showToast(state.saved >= state.target ? `You reached the goal, and ${state.petName} is proud of you.` : `You added $${money(amount)} from ${name}.`);
  });

  $('removeForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const amount = Number($('removeInput').value);
    const name = $('removeName').value.trim();
    if (!name) { $('removeError').textContent = 'Name what you spent it on.'; return; }
    if (!Number.isFinite(amount) || amount <= 0) { $('removeError').textContent = 'Choose an amount greater than zero.'; return; }
    if (amount > state.saved) { $('removeError').textContent = `You can spend up to $${money(state.saved)}.`; return; }
    state.saved = Math.max(0, Math.round((state.saved - amount) * 100) / 100);
    state.history.unshift({ type: 'out', name, amount, date: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date()) });
    persist(); render(); removeDialog.close();
    showToast(`You spent $${money(amount)} on ${name}.`);
  });

  $('settingsForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const target = Number($('targetInput').value);
    const goalName = $('goalInput').value.trim();
    const petName = $('nameInput').value.trim();
    const deadline = $('deadlineInput').value;
    if (!goalName || !petName || !deadline || !Number.isFinite(target) || target <= 0) return;
    state.goalName = goalName; state.target = Math.round(target * 100) / 100;
    state.deadline = deadline; state.petName = petName;
    persist(); render(); settingsDialog.close(); showToast('Your little plan is all set.');
  });

  [saveDialog, removeDialog, settingsDialog].forEach(dialog => dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  }));
  if ('ResizeObserver' in window) new ResizeObserver(fitAmounts).observe(document.querySelector('.amount-row'));
  window.addEventListener('resize', fitAmounts);
  window.setInterval(renderCare, 60000);
  persist();
  render();
})();
