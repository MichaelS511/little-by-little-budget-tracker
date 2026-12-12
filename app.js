(() => {
  const STORAGE_KEY = 'little-by-little-sophie-v1';
  const DAY_MS = 86_400_000;
  const WARNING_DAYS = 3;
  const PET_HUES = [0, 100, 165, 240, 300];
  const PET_TYPES = ['Dragon', 'Pegasus', 'Unicorn', 'Phoenix', 'Griffin'];
  const defaultGoal = { goalName: 'Something special', petName: 'Ember', petHue: 0, target: 60, deadline: '', saved: 0, saves: 0, history: [] };
  let goals = [{ ...defaultGoal }];
  let activeGoalIndex = 0;
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(stored?.goals)) {
      goals = stored.goals.map((goal, index) => ({
        ...goal,
        petName: goal.petName ?? (index === 0 ? stored.petName ?? defaultGoal.petName : `Dragon ${index + 1}`),
        petHue: goal.petHue ?? PET_HUES[index % PET_HUES.length],
      }));
      if (Number.isInteger(stored.activeGoalIndex) && goals[stored.activeGoalIndex]) {
        activeGoalIndex = stored.activeGoalIndex;
      }
    } else if (stored && typeof stored === 'object') {
      const { goalName, petName, target, deadline, saved, saves, history } = { ...defaultGoal, ...stored };
      // Older saves include the original $100 default even if the goal was never edited.
      const migratedTarget = stored.goalVersion === undefined && target === 100 ? defaultGoal.target : target;
      goals = [{ ...defaultGoal, goalName, petName, target: migratedTarget, deadline, saved, saves, history }];
    }
  } catch (_) { /* The page still works when browser storage is unavailable. */ }

  const $ = (id) => document.getElementById(id);
  const saveDialog = $('saveDialog');
  const removeDialog = $('removeDialog');
  const settingsDialog = $('settingsDialog');
  const deletePetDialog = $('deletePetDialog');
  const goalSelect = $('goalSelect');
  const goalInput = $('goalInput');
  const nameInput = $('nameInput');
  const petTypeInput = $('petTypeInput');
  const deadlineInput = $('deadlineInput');
  const petSprite = $('petSprite');
  const deadlineFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
  let creatingGoal = false;
  let toastTimer;
  const money = (value) => Number(value).toLocaleString(undefined, { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const activeGoal = () => goals[activeGoalIndex];
  const petTypeOf = goal => PET_TYPES.includes(goal.petType) ? goal.petType : 'Dragon';
  const persist = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ goals, activeGoalIndex })); } catch (_) {}
  };

  function renderGoalOptions() {
    goalSelect.replaceChildren(...goals.map(goal => new Option(`${goal.goalName} · ${goal.petName}`)));
    goalSelect.selectedIndex = activeGoalIndex;
  }

  function fitAmounts() {
    const group = document.querySelector('.amount-row > div');
    group.style.fontSize = '39px';
    if (!group.clientWidth || !group.scrollWidth) return;
    const fit = Math.min(1, group.clientWidth / group.scrollWidth);
    group.style.fontSize = `${Math.max(16, 39 * fit)}px`;
  }

  function todayStamp() {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function daysUntilDeadline(goal, today) {
    if (!goal.deadline || goal.saved >= goal.target) return Infinity;
    return (Date.parse(`${goal.deadline}T00:00:00Z`) - today) / DAY_MS;
  }

  function renderPetMoods() {
    const today = todayStamp();
    const notices = [];
    for (const goal of goals) {
      const days = daysUntilDeadline(goal, today);
      if (days < 0) {
        notices.push(`${goal.petName} is hungry and tired because the deadline for “${goal.goalName}” passed before you reached your target.`);
      } else if (days <= WARNING_DAYS) {
        const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
        notices.push(`If you haven’t reached your savings target for “${goal.goalName}” by the deadline, which is ${when}, ${goal.petName} will get hungry and lose their glow.`);
      }
    }

    const alert = $('hungerAlert');
    const message = notices.join('\n');
    if (alert.textContent !== message) alert.textContent = message;

    const goal = activeGoal();
    if (!goal) return;
    const days = daysUntilDeadline(goal, today);
    const hungry = days < 0;
    const worried = days >= 0 && days <= WARNING_DAYS;
    const proud = goal.saved >= goal.target;
    $('moodTag').classList.toggle('mood-tired', hungry);
    $('dragonStage').classList.toggle('pet-tired', hungry);
    const pose = hungry ? 'looks tired and has lost their glow.' : 'is resting on a pile of coins.';
    petSprite.setAttribute('aria-label', `${goal.petName} the ${petTypeOf(goal)} ${pose}`);
    $('moodIcon').textContent = hungry ? '😴' : worried ? '⏳' : proud ? '✦' : '♥';
    $('moodLabel').textContent = hungry ? 'hungry & tired' : worried ? 'worried' : proud ? 'proud' : 'happy';
  }

  function render() {
    const state = activeGoal();
    const hasPet = Boolean(state);
    $('petDashboard').hidden = !hasPet;
    $('petActivity').hidden = !hasPet;
    $('emptyGarden').hidden = hasPet;
    $('settingsButton').hidden = !hasPet;
    $('saveCount').textContent = goals.reduce((total, goal) => total + goal.saves, 0);
    renderPetMoods();
    if (!hasPet) return;
    const { petName } = state;
    const petType = petTypeOf(state);
    const ratio = state.target > 0 ? state.saved / state.target : 0;
    const percent = Math.floor(ratio * 100);
    const level = Math.min(5, Math.floor(ratio * 4) + 1);
    const stageNames = ['Tiny treasure keeper', 'Treasure explorer', 'Coin pile guardian', 'Golden guardian', 'Full-grown companion'];
    $('goalName').textContent = state.goalName;
    $('petName').textContent = petName;
    $('petSpecies').textContent = petType;
    petSprite.dataset.petType = petType;
    const hue = petType === 'Dragon' ? state.petHue : 0;
    petSprite.style.setProperty('--pet-hue', `${hue}deg`);
    $('savedAmount').textContent = money(state.saved);
    $('goalAmount').textContent = money(state.target);
    $('percentLabel').textContent = `${percent}%`;
    $('progressFill').style.width = `${Math.min(100, percent)}%`;
    $('progressSpark').style.left = `${Math.min(100, percent)}%`;
    $('progressBar').setAttribute('aria-valuenow', String(Math.min(100, percent)));
    $('remainingLabel').textContent = state.saved >= state.target ? 'You reached your goal.' : `$${money(state.target - state.saved)} to go`;
    const deadline = new Date(`${state.deadline}T00:00:00Z`);
    $('deadlineLabel').textContent = Number.isFinite(deadline.getTime())
      ? `Due ${deadlineFormat.format(deadline)}`
      : 'No deadline set';
    $('openRemoveButton').disabled = state.saved <= 0;
    $('levelBadge').textContent = `LEVEL ${level}`;
    $('stageName').textContent = state.saved >= state.target ? 'Fully grown at level 5' : stageNames[level - 1];
    $('nextLevel').textContent = state.saved >= state.target ? '✓' : String(level + 1);
    $('nextMilestone').textContent = state.saved >= state.target ? `${petName} is fully grown` : `Help ${petName} reach level ${level + 1}`;
    const nextThreshold = Math.min(state.target, Math.ceil(level * state.target / 4));
    $('milestoneDetail').textContent = state.saved >= state.target ? `${petName} reached level 5 and earned a mountain of treasure.` : `Save another $${money(Math.max(0, nextThreshold - state.saved))} to reach the next level.`;
    $('dragonWrap').style.transform = `scale(${1 + (level - 1) * .045})`;
    $('coinPile').style.transform = `translateX(-50%) scale(${1 + (level - 1) * .15})`;
    $('coinPile').style.filter = level >= 4 ? 'drop-shadow(0 0 7px rgba(233,182,88,.65))' : '';
    fitAmounts();
    $('saveHistory').innerHTML = '';
    if (!state.history.length) {
      const empty = document.createElement('li'); empty.className = 'empty-history'; empty.textContent = 'When you add savings, you’ll see them here.'; $('saveHistory').append(empty);
    } else {
      state.history.slice(0, 4).forEach((item) => {
        const row = document.createElement('li');
        const amount = document.createElement('span');
        const removed = item.type === 'remove';
        amount.className = `history-amount${removed ? ' removed' : ''}`;
        amount.textContent = `${removed ? '−' : '+'}$${money(item.amount)}`;
        const date = document.createElement('span'); date.textContent = item.date;
        row.append(amount, date); $('saveHistory').append(row);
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
      const coin = document.createElement('span'); coin.className = 'rain-coin'; coin.textContent = i % 3 === 0 ? '💵' : '●';
      coin.style.left = `${8 + Math.random() * 84}%`; coin.style.animationDelay = `${Math.random() * .35}s`; coin.style.color = i % 3 ? '#d49b42' : '#74815e';
      rain.append(coin); setTimeout(() => coin.remove(), 1700);
    }
  }

  function openSettings(create) {
    creatingGoal = create;
    const goal = activeGoal();
    $('openDeletePetButton').hidden = create;
    $('settingsTitle').textContent = create ? 'Set up a pet and a savings goal' : 'Edit your pet and savings goal';
    $('settingsSubmitLabel').textContent = create ? 'Create pet & goal' : 'Save my plan';
    goalInput.value = create ? '' : goal.goalName;
    $('targetInput').value = create ? '' : goal.target;
    deadlineInput.min = create ? new Date(todayStamp()).toISOString().slice(0, 10) : '';
    deadlineInput.value = create ? '' : goal.deadline;
    deadlineInput.required = create || Boolean(goal.deadline);
    petTypeInput.value = create ? 'Dragon' : petTypeOf(goal);
    nameInput.value = create ? '' : goal.petName;
    goalInput.setCustomValidity('');
    nameInput.setCustomValidity('');
    settingsDialog.showModal();
    petTypeInput.focus();
  }

  $('todayLabel').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
  $('openSaveButton').addEventListener('click', () => {
    $('saveGoalDescription').textContent = `How much would you like to save toward “${activeGoal().goalName}”?`;
    $('saveInput').value = '';
    $('saveError').textContent = '';
    saveDialog.showModal();
    $('saveInput').focus();
  });
  $('openRemoveButton').addEventListener('click', () => {
    const state = activeGoal();
    if (state.saved <= 0) return;
    $('removeGoalDescription').textContent = `How much would you like to take out of your savings for “${state.goalName}”?`;
    $('removeInput').value = '';
    $('removeInput').max = state.saved;
    $('removeBalance').textContent = money(state.saved);
    $('removeError').textContent = '';
    removeDialog.showModal();
    $('removeInput').focus();
  });
  $('settingsButton').addEventListener('click', () => openSettings(false));
  $('editGoalButton').addEventListener('click', () => openSettings(false));
  $('addGoalButton').addEventListener('click', () => openSettings(true));
  $('emptyAddGoalButton').addEventListener('click', () => openSettings(true));
  $('openDeletePetButton').addEventListener('click', () => {
    const { petName, goalName } = activeGoal();
    $('deletePetDescription').textContent = `If you delete ${petName}, you’ll also permanently remove the “${goalName}” goal and its recorded savings and activity.`;
    deletePetDialog.showModal();
  });
  $('deletePetForm').addEventListener('submit', (event) => {
    if (event.submitter?.value !== 'delete') return;
    event.preventDefault();
    const { petName } = activeGoal();
    goals.splice(activeGoalIndex, 1);
    activeGoalIndex = Math.max(0, Math.min(activeGoalIndex, goals.length - 1));
    persist();
    deletePetDialog.close();
    settingsDialog.close();
    renderGoalOptions();
    render();
    (goals.length ? goalSelect : $('emptyAddGoalButton')).focus();
    showToast(`You deleted ${petName} and their savings goal.`);
  });
  goalSelect.addEventListener('change', () => {
    activeGoalIndex = goalSelect.selectedIndex;
    persist();
    render();
  });
  goalInput.addEventListener('input', () => goalInput.setCustomValidity(''));
  nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
  document.querySelectorAll('.quick-amounts button').forEach(button => button.addEventListener('click', () => { $('saveInput').value = button.dataset.amount; $('saveInput').focus(); }));

  $('saveForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const state = activeGoal();
    const amount = Number($('saveInput').value);
    if (!Number.isFinite(amount) || amount <= 0) { $('saveError').textContent = 'Choose an amount greater than zero.'; return; }
    const previousLevel = Math.min(5, Math.floor((state.saved / state.target) * 4) + 1);
    state.saved = Math.round((state.saved + amount) * 100) / 100;
    state.saves += 1;
    state.history.unshift({ amount, type: 'add', date: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date()) });
    state.history = state.history.slice(0, 8);
    persist(); render(); saveDialog.close(); celebrate();
    const newLevel = Math.min(5, Math.floor((state.saved / state.target) * 4) + 1);
    if (newLevel > previousLevel) $('dragonWrap').classList.add('level-up');
    setTimeout(() => $('dragonWrap').classList.remove('level-up'), 1300);
    showToast(state.saved >= state.target ? `${state.petName} is proud of you for reaching your savings goal.` : `You added $${money(amount)} to your savings for “${state.goalName}”.`);
  });

  $('removeForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const state = activeGoal();
    const amount = Number($('removeInput').value);
    if (!Number.isFinite(amount) || amount <= 0) { $('removeError').textContent = 'Choose an amount greater than zero.'; return; }
    if (amount > state.saved) { $('removeError').textContent = `You can remove up to $${money(state.saved)}.`; return; }
    state.saved = Math.max(0, Math.round((state.saved - amount) * 100) / 100);
    state.history.unshift({ amount, type: 'remove', date: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date()) });
    state.history = state.history.slice(0, 8);
    persist(); render(); removeDialog.close();
    showToast(`You took $${money(amount)} out of your savings for “${state.goalName}”.`);
  });

  $('settingsForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const target = Number($('targetInput').value);
    const goalName = goalInput.value.trim();
    const petName = nameInput.value.trim();
    if (!goalName) {
      goalInput.setCustomValidity('Enter a name for your savings goal.');
      goalInput.reportValidity();
      return;
    }
    if (!petName) {
      nameInput.setCustomValidity('Enter a name for your pet.');
      nameInput.reportValidity();
      return;
    }
    if (!Number.isFinite(target) || target <= 0 || (deadlineInput.required && !deadlineInput.value)) return;
    const details = { goalName, petName, petType: petTypeOf({ petType: petTypeInput.value }), target, deadline: deadlineInput.value };
    const wasEmpty = goals.length === 0;
    if (creatingGoal) {
      const petHue = PET_HUES[goals.length % PET_HUES.length];
      goals.push({ ...details, petHue, saved: 0, saves: 0, history: [] });
      activeGoalIndex = goals.length - 1;
    } else {
      Object.assign(activeGoal(), details);
    }
    persist();
    renderGoalOptions();
    render();
    settingsDialog.close();
    if (wasEmpty) goalSelect.focus();
    showToast(creatingGoal ? `${petName} is ready to help you save for “${goalName}”.` : `You saved your changes to “${goalName}”.`);
  });

  [saveDialog, removeDialog, settingsDialog].forEach(dialog => dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  }));
  if ('ResizeObserver' in window) new ResizeObserver(fitAmounts).observe(document.querySelector('.amount-row'));
  window.addEventListener('resize', fitAmounts);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderPetMoods();
  });
  setInterval(renderPetMoods, 60_000);
  renderGoalOptions();
  render();
})();
