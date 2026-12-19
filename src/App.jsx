import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Activity, Apple, ArrowRight, Bike, CalendarDays, Camera, Check, Clock3, Dumbbell, Flame,
  Footprints, Heart, History, Home, Leaf, Lightbulb, LockKeyhole, Moon, MoreHorizontal,
  Play, Plus, Search, Settings2, ShieldCheck, Sparkles, Sun, Trophy, Waves, X, Zap
} from 'lucide-react';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import MuscleGuide from './MuscleGuide';
import VisionTracker from './VisionTracker';
import ActivityTracker from './ActivityTracker';
import NutritionTracker from './NutritionTracker';

const STORAGE_KEY = 'erascend.activities.v1';
const GOAL_KEY = 'erascend.weeklyGoal.v1';
const THEME_KEY = 'erascend.theme.v1';
const BADGES_KEY = 'erascend.badges.v1';
const TRAINING_PROFILE_KEY = 'erascend.trainingProfile.v1';
const ACTIVITY_TYPES = ['Walking', 'Cycling', 'Sports', 'Running', 'Badminton', 'Yoga / Stretch', 'Home Workout', 'Custom'];
const ACTIVITY_ICONS = {
  Walking: Footprints,
  Cycling: Bike,
  Sports: Activity,
  Running: Zap,
  Badminton: Activity,
  'Yoga / Stretch': Leaf,
  'Home Workout': Dumbbell,
  Custom: Sparkles
};
const ENERGY = [
  { label: 'Drained', emoji: '😮‍💨', color: '#fb7185' },
  { label: 'Low', emoji: '😕', color: '#fb923c' },
  { label: 'Okay', emoji: '😌', color: '#fbbf24' },
  { label: 'Energized', emoji: '😊', color: '#a3e635' },
  { label: 'Unstoppable', emoji: '⚡', color: '#34d399' }
];
const BADGES = [
  { id: 'first-step', title: 'First step', description: 'Log your first activity', Icon: Footprints, progress: (activities) => `${Math.min(activities.length, 1)} / 1 session` },
  { id: 'finding-rhythm', title: 'Finding rhythm', description: 'Log five activities', Icon: Activity, progress: (activities) => `${Math.min(activities.length, 5)} / 5 sessions` },
  { id: 'three-day-groove', title: 'Three-day groove', description: 'Move three days in a row', Icon: Flame, progress: (activities) => `${Math.min(getCurrentStreak(activities), 3)} / 3 days` },
  { id: 'weekly-goal', title: 'Goal getter', description: 'Reach your weekly goal', Icon: Trophy, progress: (activities, goal) => `${Math.min(getWeeklyMinutes(activities), goal)} / ${goal} min` }
];
const motionEase = [0.22, 1, 0.36, 1];

function localDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadTrainingProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(TRAINING_PROFILE_KEY));
    if (!saved || !['balanced', 'defined', 'muscle', 'lower'].includes(saved.goal) || !['women', 'men', 'neutral'].includes(saved.lens)) return null;
    return { goal: saved.goal, lens: saved.lens, createdAt: saved.createdAt || Date.now() };
  } catch (error) {
    console.error('Could not load the ERAscend training profile from this browser.', error);
    return null;
  }
}

function offsetDate(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDate(date);
}

function dateFromString(value) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

function displayDate(value, options = { month: 'short', day: 'numeric' }) {
  const date = dateFromString(value);
  return date ? new Intl.DateTimeFormat('en', options).format(date) : value;
}

function startOfWeek(date = new Date()) {
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + mondayOffset);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function getWeeklyMinutes(activities, weekStart = startOfWeek()) {
  return activities.reduce((sum, item) => {
    const date = dateFromString(item.date);
    return date && date >= weekStart ? sum + item.minutes : sum;
  }, 0);
}

function getCurrentStreak(activities) {
  const dates = new Set(activities.map((item) => item.date));
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  if (!dates.has(localDate(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (dates.has(localDate(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

function getEligibleBadges(activities, goal) {
  const eligible = [];
  if (activities.length >= 1) eligible.push('first-step');
  if (activities.length >= 5) eligible.push('finding-rhythm');
  if (getCurrentStreak(activities) >= 3) eligible.push('three-day-groove');
  if (getWeeklyMinutes(activities) >= goal) eligible.push('weekly-goal');
  return eligible;
}

function loadBadges(activities, goal) {
  const saved = localStorage.getItem(BADGES_KEY);
  if (saved === null) return getEligibleBadges(activities, goal);
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed) || parsed.some((id) => !BADGES.some((badge) => badge.id === id))) {
    throw new Error('Saved ERAscend badges are invalid.');
  }
  return [...new Set(parsed)];
}

function makeDemoActivities() {
  return [
    { id: 'demo-1', date: offsetDate(0), activity: 'Walking', minutes: 32, energy: 4, createdAt: 1 },
    { id: 'demo-2', date: offsetDate(-1), activity: 'Yoga / Stretch', minutes: 24, energy: 5, createdAt: 2 },
    { id: 'demo-3', date: offsetDate(-2), activity: 'Running', minutes: 38, energy: 4, createdAt: 3 },
    { id: 'demo-4', date: offsetDate(-4), activity: 'Home Workout', minutes: 42, energy: 5, createdAt: 4 },
    { id: 'demo-5', date: offsetDate(-5), activity: 'Cycling', minutes: 55, energy: 4, createdAt: 5 },
    { id: 'demo-6', date: offsetDate(-7), activity: 'Walking', minutes: 28, energy: 3, createdAt: 6 },
    { id: 'demo-7', date: offsetDate(-8), activity: 'Sports', minutes: 48, energy: 5, createdAt: 7 },
    { id: 'demo-8', date: offsetDate(-10), activity: 'Yoga / Stretch', minutes: 20, energy: 4, createdAt: 8 }
  ];
}

function loadActivities() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) {
    const demo = makeDemoActivities();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
    return demo;
  }
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed)) throw new Error('Saved activity history is not a list.');
  return parsed;
}

function IconForActivity({ name, size = 17 }) {
  const Icon = ACTIVITY_ICONS[name] || Activity;
  return <Icon size={size} strokeWidth={1.8} />;
}

function ProgressRing({ value, total, size = 208 }) {
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const percentage = total > 0 ? Math.min(value / total, 1) : 0;
  const [displayValue, setDisplayValue] = useState(0);
  useEffect(() => {
    let frame;
    const start = performance.now();
    const duration = 1100;
    const tick = (now) => {
      const progress = Math.max(0, Math.min((now - start) / duration, 1));
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <div className="progress-ring" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" className="ring-svg" aria-label={`${value} of ${total} weekly minutes`}>
        <defs>
          <linearGradient id="ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a3e635" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <filter id="ring-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <circle className="ring-track" cx="100" cy="100" r={radius} />
        <motion.circle
          className="ring-progress"
          cx="100"
          cy="100"
          r={radius}
          stroke="url(#ring-gradient)"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - percentage) }}
          transition={{ duration: 1.25, ease: motionEase }}
          filter="url(#ring-glow)"
        />
      </svg>
      <div className="ring-center">
        <div className="ring-minutes tabular">{displayValue}<span> min</span></div>
        <div className="ring-caption">of {total} min goal</div>
        <div className="ring-percent">{Math.round(percentage * 100)}% complete</div>
      </div>
    </div>
  );
}

function App() {
  const [activities, setActivities] = useState(() => loadActivities());
  const [goal, setGoal] = useState(() => {
    const savedGoal = Number(localStorage.getItem(GOAL_KEY));
    return Number.isInteger(savedGoal) && savedGoal > 0 ? savedGoal : 240;
  });
  const [badges, setBadges] = useState(() => loadBadges(activities, goal));
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark');
  const [trainingProfile, setTrainingProfile] = useState(() => loadTrainingProfile());
  const [page, setPage] = useState('Overview');
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(null);
  const [entryPrefill, setEntryPrefill] = useState(null);
  const [trackerExercise, setTrackerExercise] = useState(null);
  const [sessionActivity, setSessionActivity] = useState(null);
  const [liveActivityChoice, setLiveActivityChoice] = useState('Walking');
  const [toast, setToast] = useState(null);
  const [editing, setEditing] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [goalEditing, setGoalEditing] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(goal));
  const [storageError, setStorageError] = useState('');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const returnFocusRef = useRef(null);
  const undoRef = useRef(null);
  const toastTimerRef = useRef(null);
  const weeklyStart = useMemo(() => startOfWeek(), []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(activities));
      localStorage.setItem(GOAL_KEY, String(goal));
      localStorage.setItem(THEME_KEY, theme);
      localStorage.setItem(BADGES_KEY, JSON.stringify(badges));
      if (trainingProfile) localStorage.setItem(TRAINING_PROFILE_KEY, JSON.stringify(trainingProfile));
      setStorageError('');
    } catch (error) {
      console.error('Could not save ERAscend data to this browser.', error);
      setStorageError('Some changes could not be saved to this browser. Check available storage and try again.');
    }
  }, [activities, goal, theme, badges, trainingProfile]);

  useEffect(() => () => {
    clearTimeout(undoRef.current);
    clearTimeout(toastTimerRef.current);
  }, []);

  const weeklyMinutes = useMemo(() => getWeeklyMinutes(activities, weeklyStart), [activities, weeklyStart]);

  const sortedActivities = useMemo(() => [...activities].sort((a, b) => (
    b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)
  )), [activities]);

  const chartData = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    return days.map((label, index) => {
      const date = new Date(weeklyStart);
      date.setDate(weeklyStart.getDate() + index);
      const iso = localDate(date);
      return {
        day: label,
        minutes: activities.filter((item) => item.date === iso).reduce((sum, item) => sum + item.minutes, 0),
        isToday: iso === localDate()
      };
    });
  }, [activities, weeklyStart]);

  const activityBreakdown = useMemo(() => {
    const totals = activities.reduce((result, item) => {
      result[item.activity] = (result[item.activity] || 0) + item.minutes;
      return result;
    }, {});
    return Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [activities]);

  const streak = useMemo(() => getCurrentStreak(activities), [activities]);

  const filteredActivities = useMemo(() => sortedActivities.filter((item) => {
    const matchesFilter = filter === 'All' || item.activity === filter;
    const matchesQuery = `${item.activity} ${item.date}`.toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }), [sortedActivities, filter, query]);

  function showToast(message, action) {
    clearTimeout(undoRef.current);
    undoRef.current = null;
    clearTimeout(toastTimerRef.current);
    setToast({ message, action });
    toastTimerRef.current = setTimeout(() => setToast(null), action ? 6500 : 3200);
  }

  function celebrate() {
    confetti({
      particleCount: 85,
      spread: 72,
      startVelocity: 34,
      origin: { y: 0.68 },
      colors: ['#a3e635', '#34d399', '#fbbf24', '#ffffff']
    });
  }

  function saveEntry(entry) {
    const previousWeeklyMinutes = weeklyMinutes;
    const nextActivities = editing
      ? activities.map((item) => item.id === entry.id ? entry : item)
      : [entry, ...activities];
    const nextBadges = getEligibleBadges(nextActivities, goal);
    const newlyUnlocked = BADGES.filter((badge) => nextBadges.includes(badge.id) && !badges.includes(badge.id));
    const entryDate = dateFromString(entry.date);
    const reachedWeeklyGoal = !editing && entryDate && entryDate >= weeklyStart && previousWeeklyMinutes < goal && previousWeeklyMinutes + entry.minutes >= goal;

    if (editing) {
      setActivities(nextActivities);
    } else {
      setActivities(nextActivities);
    }
    if (newlyUnlocked.length) setBadges((current) => [...new Set([...current, ...newlyUnlocked.map((badge) => badge.id)])]);
    if (newlyUnlocked.length || reachedWeeklyGoal) celebrate();
    if (reachedWeeklyGoal) showToast(`Weekly goal reached${newlyUnlocked.some((badge) => badge.id === 'weekly-goal') ? ' — Goal getter badge unlocked!' : '! That’s a new personal best.'}`);
    else if (newlyUnlocked.length) showToast(`Badge unlocked: ${newlyUnlocked[0].title}`);
    else if (editing) showToast('Activity updated');
    else showToast('Activity added to your streak');
    closeEntry();
  }

  function deleteEntry(entry) {
    setActivities((current) => current.filter((item) => item.id !== entry.id));
    setOpenMenu(null);
    clearTimeout(toastTimerRef.current);
    clearTimeout(undoRef.current);
    setToast({
      message: `${entry.activity} removed`,
      action: () => {
        clearTimeout(undoRef.current);
        undoRef.current = null;
        setActivities((current) => [...current, entry]);
        setToast(null);
      }
    });
    undoRef.current = setTimeout(() => setToast(null), 6500);
  }

  function beginEdit(entry) {
    returnFocusRef.current = document.activeElement;
    setEditing(entry);
    setModal('entry');
    setOpenMenu(null);
  }

  function openNewEntry() {
    returnFocusRef.current = document.activeElement;
    setEditing(null);
    setEntryPrefill(null);
    setModal('entry');
  }

  function openPrefilledEntry(prefill) {
    returnFocusRef.current = document.activeElement;
    setEditing(null);
    setEntryPrefill({ date: localDate(), ...prefill });
    setModal('entry');
  }

  function startTracker(exercise) {
    returnFocusRef.current = document.activeElement;
    setTrackerExercise(exercise);
    setModal('vision');
  }

  function startLiveSession() {
    returnFocusRef.current = document.activeElement;
    setSessionActivity(liveActivityChoice);
  }

  function finishLiveSession({ activity, minutes, note }) {
    setSessionActivity(null);
    openPrefilledEntry({ activity, minutes: String(minutes), note });
  }

  function finishTrackerSession({ minutes, reps, efficiency }) {
    const activity = trackerExercise?.activity || 'Home Workout';
    setTrackerExercise(null);
    setEntryPrefill({
      date: localDate(),
      activity,
      minutes: String(minutes),
      note: `Reps: ${reps} | Avg Efficiency: ${efficiency}%`
    });
    setModal('entry');
  }

  function closeEntry() {
    setEditing(null);
    setEntryPrefill(null);
    setModal(null);
    requestAnimationFrame(() => {
      if (returnFocusRef.current instanceof HTMLElement && returnFocusRef.current.isConnected) {
        returnFocusRef.current.focus();
      }
    });
  }

  function saveGoal() {
    const value = Number(goalDraft);
    if (!Number.isInteger(value) || value < 30 || value > 1000) {
      showToast('Set a weekly goal between 30 and 1,000 minutes');
      return;
    }
    const goalAlreadyReached = getWeeklyMinutes(activities) >= value;
    const newlyUnlocked = goalAlreadyReached && !badges.includes('weekly-goal')
      ? BADGES.filter((badge) => badge.id === 'weekly-goal')
      : [];
    setGoal(value);
    if (newlyUnlocked.length) setBadges((current) => [...new Set([...current, ...newlyUnlocked.map((badge) => badge.id)])]);
    setGoalEditing(false);
    if (newlyUnlocked.length) {
      celebrate();
      showToast(`Badge unlocked: ${newlyUnlocked[0].title}`);
    } else {
      showToast('Weekly goal updated');
    }
  }

  const pageVariants = {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.42, ease: motionEase } },
    exit: { opacity: 0, y: -8, transition: { duration: 0.18 } }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setPage('Overview'); }}>
          <span className="brand-mark"><img src={`${import.meta.env.BASE_URL}erascend-logo.png`} alt="" /></span>
          <span>ER<span className="brand-light">Ascend</span></span>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          {['Overview', 'Activity', 'Insights', 'Muscle Guide', 'Nutrition'].map((item) => (
            <button key={item} className={`nav-item ${page === item ? 'active' : ''}`} onClick={() => setPage(item)}>
              {page === item && <motion.span layoutId="nav-indicator" className="nav-indicator" />}
              <span>{item}</span>
            </button>
          ))}
        </nav>
        <div className="topbar-actions">
          <span className="date-chip"><CalendarDays size={14} /> {new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</span>
          <button className="icon-button theme-toggle" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={theme} initial={{ opacity: 0, rotate: -35, scale: 0.7 }} animate={{ opacity: 1, rotate: 0, scale: 1 }} exit={{ opacity: 0, rotate: 35, scale: 0.7 }} transition={{ duration: 0.2 }}>
                {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </motion.span>
            </AnimatePresence>
          </button>
          <span className="avatar" aria-hidden="true">A</span>
        </div>
      </header>

      <main className="main-content">
        <AnimatePresence mode="wait">
          <motion.div key={page} variants={pageVariants} initial="initial" animate="animate" exit="exit">
            <div className="page-heading">
              <div>
                <div className="eyebrow"><span className="live-dot" /> YOUR PERSONAL MOVEMENT SPACE</div>
                <h1>{page === 'Overview' ? <>{greeting}, Anay<span className="heading-period">.</span></> : page === 'Activity' ? <>Your activity<span className="heading-period">.</span></> : page === 'Muscle Guide' ? <>Know your movement<span className="heading-period">.</span></> : page === 'Nutrition' ? <>Fuel with intention<span className="heading-period">.</span></> : <>Small steps, big shifts<span className="heading-period">.</span></>}</h1>
                <p>{page === 'Overview' ? 'A little movement today goes a long way.' : page === 'Activity' ? 'Every session counts. Keep showing up.' : page === 'Muscle Guide' ? 'Explore anatomy, learn the movement, and train with care.' : page === 'Nutrition' ? 'Build a clearer picture of the food that fuels you.' : 'The patterns behind your progress.'}</p>
              </div>
              <button className="primary-button heading-log-button" onClick={openNewEntry}><Plus size={17} /> Log activity</button>
            </div>

            {storageError && <div className="storage-warning" role="status"><ShieldCheck size={16} /> {storageError}</div>}

            {page === 'Overview' && (
              <div className="dashboard-grid">
                <motion.section className="card goal-card" layout transition={{ duration: 0.35 }}>
                  <div className="goal-ambient" />
                  <div className="card-head goal-head">
                    <div><span className="section-label">THIS WEEK</span><h2>Move with intention</h2></div>
                    <button className="subtle-button" onClick={() => { setGoalDraft(String(goal)); setGoalEditing(!goalEditing); }}><Settings2 size={15} /> Goal</button>
                  </div>
                  <div className="goal-content">
                    <ProgressRing value={weeklyMinutes} total={goal} />
                    <div className="goal-copy">
                      <div className="goal-kicker"><span className="goal-status-dot" /> WEEKLY MOVEMENT</div>
                      <h3>{weeklyMinutes >= goal ? 'You did it.' : 'You’re finding your rhythm.'}</h3>
                      <p>{weeklyMinutes >= goal ? 'You met your weekly target. Take a moment to enjoy that.' : `${Math.max(goal - weeklyMinutes, 0)} more minutes to reach your weekly goal.`}</p>
                      <div className="goal-metrics">
                        <div><strong className="tabular">{activities.filter((item) => dateFromString(item.date) >= weeklyStart).length}</strong><span>sessions</span></div>
                        <div className="metric-divider" />
                        <div><strong className="tabular">{streak}<span className="metric-emoji">🔥</span></strong><span>day streak</span></div>
                      </div>
                    </div>
                  </div>
                  <AnimatePresence>
                    {goalEditing && (
                      <motion.div className="goal-editor" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                        <label htmlFor="goal-input">Weekly movement goal</label>
                        <input id="goal-input" type="number" min="30" max="1000" value={goalDraft} onChange={(event) => setGoalDraft(event.target.value)} />
                        <span>minutes</span>
                        <button className="mini-save" onClick={saveGoal}>Save</button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.section>

                <motion.section className="card streak-card" whileHover={{ y: -3 }} transition={{ duration: 0.2 }}>
                  <div className="card-head"><span className="section-label">YOUR MOMENTUM</span><span className="icon-bubble amber"><Flame size={17} /></span></div>
                  <div className="streak-value tabular">{streak}<span> days</span></div>
                  <p className="muted-copy">{streak > 0 ? 'You’re building a rhythm that sticks.' : 'A small activity today starts a fresh streak.'}</p>
                  <div className="streak-week" aria-label="This week’s activity">
                    {chartData.map((day) => (
                      <div className="streak-day" key={day.day}>
                        <span className={`streak-check ${day.minutes ? 'checked' : ''}`}>{day.minutes ? <Check size={13} /> : ''}</span>
                        <span className={`streak-day-name ${day.isToday ? 'today' : ''}`}>{day.day.slice(0, 1)}</span>
                      </div>
                    ))}
                  </div>
                </motion.section>

                <motion.section className="card chart-card" whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
                  <div className="card-head chart-heading">
                    <div><span className="section-label">YOUR CONSISTENCY</span><h2>Weekly movement</h2></div>
                    <span className="chart-period"><span className="chart-dot" /> Minutes</span>
                  </div>
                  <div className="chart-legend-row">
                    <span className="chart-total tabular">{weeklyMinutes}<small> min</small></span>
                    <span className="chart-subtitle">in the last 7 days</span>
                  </div>
                  <div className="chart-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                        <defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34d399" stopOpacity={0.26} /><stop offset="100%" stopColor="#34d399" stopOpacity={0} /></linearGradient></defs>
                        <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" />
                        <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-2)', fontSize: 11 }} dy={10} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-2)', fontSize: 10 }} />
                        <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'var(--chart-cursor)', strokeDasharray: '4 5' }} />
                        <Area type="monotone" dataKey="minutes" stroke="#34d399" strokeWidth={2.5} fill="url(#chartFill)" activeDot={{ r: 5, strokeWidth: 3, stroke: 'var(--card-bg)' }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </motion.section>

                <motion.section className="card insight-card" whileHover={{ y: -3 }} transition={{ duration: 0.2 }}>
                  <div className="insight-top">
                    <span className="insight-icon"><Sparkles size={16} /></span>
                    <span className="section-label">A NOTE FOR YOU</span>
                    <span className="insight-date">JUST NOW</span>
                  </div>
                  <div className="insight-body">
                    <h2>{weeklyMinutes >= goal ? 'Your consistency is paying off.' : activities.length > 4 ? 'You’re showing up for yourself.' : 'Your next move can be a small one.'}</h2>
                    <p>{weeklyMinutes < goal ? `You’re ${Math.round((weeklyMinutes / goal) * 100)}% of the way to your weekly goal. A relaxed walk could close the gap.` : 'You’ve already reached your weekly goal. Keep movement enjoyable and listen to your body.'}</p>
                  </div>
                  <button className="text-link" onClick={() => setPage('Insights')}>See your insights <ArrowRight size={15} /></button>
                </motion.section>

                <ActivityHistory
                  activities={sortedActivities}
                  compact
                  openMenu={openMenu}
                  setOpenMenu={setOpenMenu}
                  onEdit={beginEdit}
                  onDelete={deleteEntry}
                  onSeeAll={() => setPage('Activity')}
                />

                <motion.section className="card breakdown-card" whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
                  <div className="card-head"><div><span className="section-label">YOUR MIX</span><h2>How you move</h2></div><span className="icon-bubble mint"><Waves size={16} /></span></div>
                  <div className="breakdown-list">
                    {activityBreakdown.length ? activityBreakdown.map(([name, minutes], index) => (
                      <div className="breakdown-item" key={name}>
                        <span className={`breakdown-icon icon-${index}`}><IconForActivity name={name} size={16} /></span>
                        <span className="breakdown-name">{name}</span>
                        <span className="breakdown-minutes tabular">{minutes}<small> min</small></span>
                      </div>
                    )) : <p className="muted-copy">Log a movement session to see your mix.</p>}
                  </div>
                  <button className="text-link" onClick={() => setPage('Insights')}>Explore activity mix <ArrowRight size={15} /></button>
                </motion.section>

                <BadgeCollection badges={badges} activities={activities} goal={goal} />
              </div>
            )}

            {page === 'Activity' && (
              <div className="activity-page">
                <section className="card live-session-launcher">
                  <div className="live-session-copy">
                    <span className="section-label"><span className="live-dot" /> LIVE TRACKING</span>
                    <h2>Start a session</h2>
                    <p>GPS can estimate outdoor distance, pace, and speed. Camera form cues are available for guided exercises.</p>
                  </div>
                  <div className="live-session-controls">
                    <div className="live-activity-options" role="group" aria-label="Choose a live activity">
                      {['Walking', 'Running', 'Cycling', 'Badminton', 'Yoga / Stretch', 'Home Workout'].map((item) => (
                        <button key={item} className={liveActivityChoice === item ? 'selected' : ''} onClick={() => setLiveActivityChoice(item)}>
                          <IconForActivity name={item} size={15} />{item}
                        </button>
                      ))}
                    </div>
                    <button className="primary-button" onClick={startLiveSession}><Play size={15} /> Start {liveActivityChoice}</button>
                  </div>
                </section>
                <div className="activity-summary-row">
                  <div className="card activity-summary"><span className="section-label">TOTAL SESSIONS</span><strong className="tabular">{activities.length}</strong><span>all time</span></div>
                  <div className="card activity-summary"><span className="section-label">THIS WEEK</span><strong className="tabular">{weeklyMinutes}<small> min</small></strong><span>of {goal} min goal</span></div>
                  <div className="card activity-summary"><span className="section-label">CURRENT STREAK</span><strong className="tabular">{streak}<small> days</small></strong><span>one day at a time</span></div>
                </div>
                <ActivityHistory activities={filteredActivities} filter={filter} setFilter={setFilter} query={query} setQuery={setQuery} openMenu={openMenu} setOpenMenu={setOpenMenu} onEdit={beginEdit} onDelete={deleteEntry} />
              </div>
            )}

            {page === 'Insights' && (
              <div className="insights-page">
                <section className="card insights-chart">
                  <div className="card-head"><div><span className="section-label">LAST 7 DAYS</span><h2>Your movement rhythm</h2></div><span className="chart-period"><span className="chart-dot" /> Minutes</span></div>
                  <div className="chart-wrap insights-chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="insightsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34d399" stopOpacity={0.3} /><stop offset="100%" stopColor="#34d399" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-2)', fontSize: 12 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-2)', fontSize: 11 }} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="minutes" stroke="#34d399" strokeWidth={3} fill="url(#insightsFill)" activeDot={{ r: 6, strokeWidth: 3, stroke: 'var(--card-bg)' }} /></AreaChart></ResponsiveContainer></div>
                </section>
                <div className="insight-stats-grid">
                  <section className="card insight-stat-card"><span className="icon-bubble mint"><Heart size={17} /></span><span className="section-label">MOST-LOVED ACTIVITY</span><strong>{activityBreakdown[0]?.[0] || 'Not yet'}</strong><p>{activityBreakdown[0] ? `${activityBreakdown[0][1]} minutes logged` : 'Your first entry is waiting.'}</p></section>
                  <section className="card insight-stat-card"><span className="icon-bubble amber"><Trophy size={17} /></span><span className="section-label">WEEKLY PROGRESS</span><strong className="tabular">{Math.round(Math.min(weeklyMinutes / goal, 1) * 100)}%</strong><p>{weeklyMinutes >= goal ? 'Goal reached. Incredible work.' : `${Math.max(goal - weeklyMinutes, 0)} minutes to your goal`}</p></section>
                  <section className="card insight-stat-card"><span className="icon-bubble violet"><Clock3 size={17} /></span><span className="section-label">TOTAL MOVEMENT</span><strong className="tabular">{activities.reduce((sum, item) => sum + item.minutes, 0)}<small> min</small></strong><p>Every minute adds up.</p></section>
                </div>
                <section className="card insight-tip"><span className="insight-icon"><Lightbulb size={17} /></span><div><span className="section-label">A GENTLE REMINDER</span><h2>Progress isn’t always a straight line.</h2><p>Rest is part of your routine too. Choose movement that feels good, and celebrate the days you show up.</p></div></section>
              </div>
            )}

            {page === 'Muscle Guide' && <MuscleGuide profile={trainingProfile} onSaveProfile={setTrainingProfile} onStartTracker={startTracker} onLogWorkout={openPrefilledEntry} />}
            {page === 'Nutrition' && <NutritionTracker />}
          </motion.div>
        </AnimatePresence>

        <footer className="app-footer"><span>ERASCEND <span className="footer-dot">●</span> MADE FOR THE LONG RUN</span><span>Your health, your pace.</span></footer>
      </main>

      <button className="floating-log" onClick={openNewEntry} aria-label="Quick log activity"><Plus size={22} /><span>Log activity</span></button>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {[['Overview', Home], ['Activity', History], ['Insights', Sparkles], ['Muscle Guide', Camera], ['Nutrition', Apple]].map(([item, Icon]) => (
          <button key={item} onClick={() => setPage(item)} className={page === item ? 'selected' : ''}>
            {page === item && <motion.span layoutId="mobile-nav-indicator" className="mobile-nav-pill" />}
            <Icon size={19} /><span>{item}</span>
          </button>
        ))}
        <button onClick={openNewEntry} className="mobile-add"><Plus size={20} /><span>Log</span></button>
      </nav>

      <AnimatePresence mode="wait">
        {modal === 'entry' && <EntryModal key={editing?.id || 'new-entry'} entry={editing || entryPrefill} onClose={closeEntry} onSave={saveEntry} />}
        {modal === 'vision' && trackerExercise && <VisionTracker exercise={trackerExercise} onClose={closeEntry} onFinish={finishTrackerSession} />}
        {sessionActivity && <ActivityTracker activity={sessionActivity} onClose={() => setSessionActivity(null)} onFinish={finishLiveSession} onStartCamera={startTracker} />}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div className="toast" role="status" initial={{ opacity: 0, y: 28, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: 0.96 }} transition={{ type: 'spring', stiffness: 430, damping: 32 }}>
            <span className="toast-check"><Check size={14} /></span><span>{toast.message}</span>
            {toast.action && <button onClick={toast.action}>Undo</button>}
            <button className="toast-close" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={14} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return <div className="chart-tooltip"><span>{label}</span><strong className="tabular">{payload[0].value} <small>min</small></strong></div>;
}

function BadgeCollection({ badges, activities, goal }) {
  return (
    <motion.section className="card badges-card" whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
      <div className="card-head">
        <div><span className="section-label">MILESTONES</span><h2>Little wins count</h2></div>
        <span className="badge-count-label">{badges.length} / {BADGES.length} earned</span>
      </div>
      <div className="badge-grid">
        {BADGES.map(({ id, title, description, Icon, progress }) => {
          const earned = badges.includes(id);
          return (
            <div className={`badge-item ${earned ? 'earned' : ''}`} key={id}>
              <span className="badge-icon">{earned ? <Icon size={18} /> : <LockKeyhole size={15} />}</span>
              <span className="badge-copy"><strong>{title}</strong><span>{earned ? 'Unlocked' : description}</span></span>
              <span className="badge-progress">{earned ? <Check size={14} /> : progress(activities, goal)}</span>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}

function ActivityHistory({ activities, compact = false, filter, setFilter, query, setQuery, openMenu, setOpenMenu, onEdit, onDelete, onSeeAll }) {
  const filters = ['All', ...ACTIVITY_TYPES.filter((item) => item !== 'Custom')];
  return (
    <section className={`card history-card ${compact ? 'compact-history' : ''}`}>
      <div className="card-head history-heading">
        <div><span className="section-label">{compact ? 'RECENT CHECK-INS' : 'YOUR LOGBOOK'}</span><h2>{compact ? 'Recent activity' : 'Activity history'}</h2></div>
        {compact ? <button className="subtle-button see-all" onClick={onSeeAll}>View all <ArrowRight size={15} /></button> : <span className="history-count">{activities.length} {activities.length === 1 ? 'entry' : 'entries'}</span>}
      </div>
      {!compact && (
        <div className="history-tools">
          <div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search activities..." aria-label="Search activities" /></div>
          <div className="filter-scroll">
            {filters.map((item) => <button key={item} onClick={() => setFilter(item)} className={`filter-chip ${filter === item ? 'active' : ''}`}>{filter === item && <motion.span layoutId="filter-indicator" className="filter-indicator" />}{item !== 'All' && <IconForActivity name={item} size={14} />}<span>{item}</span></button>)}
          </div>
        </div>
      )}
      <div className="history-list">
        {activities.length ? activities.slice(0, compact ? 4 : undefined).map((item, index) => {
          const energy = ENERGY[item.energy - 1] || ENERGY[2];
          return (
            <motion.div className="history-row" key={item.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ delay: compact ? index * 0.045 : 0, duration: 0.24 }}>
              <div className={`activity-icon activity-tone-${index % 5}`}><IconForActivity name={item.activity} /></div>
              <div className="history-info"><strong>{item.activity}</strong><span>{displayDate(item.date, { month: 'short', day: 'numeric', year: 'numeric' })}{item.note ? ` · ${item.note}` : ''}</span></div>
              <div className="energy-tag"><span>{energy.emoji}</span><span className="energy-word">{energy.label}</span></div>
              <div className="history-duration tabular">{item.minutes}<span> min</span></div>
              <div className="row-menu-wrap">
                <button className="row-menu-button" aria-label={`Options for ${item.activity} on ${item.date}`} onClick={() => setOpenMenu(openMenu === item.id ? null : item.id)}><MoreHorizontal size={19} /></button>
                <AnimatePresence>{openMenu === item.id && <motion.div className="row-menu" initial={{ opacity: 0, scale: 0.94, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: -3 }}><button onClick={() => onEdit(item)}>Edit activity</button><button className="delete-action" onClick={() => onDelete(item)}>Delete</button></motion.div>}</AnimatePresence>
              </div>
            </motion.div>
          );
        }) : <div className="empty-history"><span className="empty-icon"><Footprints size={22} /></span><strong>No movement logged yet</strong><span>Your next small step belongs here.</span></div>}
      </div>
      {!compact && activities.length > 0 && <div className="history-footer"><span>Showing newest activities first</span><span><ShieldCheck size={14} /> Saved on this device</span></div>}
    </section>
  );
}

function EntryModal({ entry, onClose, onSave }) {
  const isEditing = Boolean(entry?.id);
  const [date, setDate] = useState(entry?.date || localDate());
  const [activity, setActivity] = useState(entry?.activity || 'Walking');
  const [customActivity, setCustomActivity] = useState(entry && !ACTIVITY_TYPES.includes(entry.activity) ? entry.activity : '');
  const [minutes, setMinutes] = useState(entry ? String(entry.minutes) : '');
  const [note, setNote] = useState(entry?.note || '');
  const [energy, setEnergy] = useState(entry?.energy || 3);
  const [errors, setErrors] = useState({});
  const [shake, setShake] = useState(false);
  const firstFieldRef = useRef(null);
  const chosenEnergy = ENERGY[energy - 1];

  useEffect(() => {
    firstFieldRef.current?.focus();
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') {
        const dialog = document.querySelector('.entry-modal');
        const focusable = dialog?.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    const parsedDate = dateFromString(date);
    if (!date || !parsedDate) nextErrors.date = 'Enter a real calendar date.';
    else if (date > localDate()) nextErrors.date = 'Date can’t be in the future.';
    const numericMinutes = Number(minutes);
    if (!minutes.trim() || !Number.isInteger(numericMinutes) || numericMinutes < 1 || numericMinutes > 600) nextErrors.minutes = 'Enter a whole number from 1 to 600.';
    if (activity === 'Custom' && !customActivity.trim()) nextErrors.activity = 'Give your activity a name.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setShake(true);
      window.setTimeout(() => setShake(false), 430);
      return;
    }
    const activityName = activity === 'Custom' ? customActivity.trim() : activity;
    onSave({
      id: entry?.id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`),
      date,
      activity: activityName,
      minutes: numericMinutes,
      energy,
      note: note.trim(),
      createdAt: entry?.createdAt || Date.now()
    });
  }

  return (
    <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <motion.section className={`entry-modal ${shake ? 'shake' : ''}`} role="dialog" aria-modal="true" aria-labelledby="entry-title" initial={{ opacity: 0, y: 20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: 0.97 }} transition={{ type: 'spring', stiffness: 340, damping: 28 }}>
        <div className="modal-top">
          <div><span className="section-label">{isEditing ? 'A LITTLE MORE MOMENTUM' : 'A MOMENT FOR YOU'}</span><h2 id="entry-title">{isEditing ? 'Edit activity' : 'Log movement'}</h2><p>{isEditing ? 'Update your session details.' : 'Every bit of movement counts.'}</p></div>
          <button className="icon-button modal-close" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="form-field">
            <label htmlFor="entry-date">When did you move?</label>
            <div className={`input-shell ${errors.date ? 'invalid' : ''}`}><CalendarDays size={16} /><input ref={firstFieldRef} id="entry-date" type="date" max={localDate()} value={date} onChange={(event) => { setDate(event.target.value); setErrors((current) => ({ ...current, date: '' })); }} /></div>
            {errors.date && <span className="field-error">{errors.date}</span>}
          </div>

          <div className="form-field">
            <label>What did you do?</label>
            <div className="activity-pills">
              {ACTIVITY_TYPES.map((item) => <button type="button" className={`activity-pill ${activity === item ? 'chosen' : ''}`} key={item} onClick={() => { setActivity(item); setErrors((current) => ({ ...current, activity: '' })); }}><IconForActivity name={item} size={15} /><span>{item}</span>{activity === item && <motion.span className="activity-pill-check" layoutId="activity-selected"><Check size={12} /></motion.span>}</button>)}
            </div>
            {activity === 'Custom' && <input className={`custom-input ${errors.activity ? 'invalid' : ''}`} value={customActivity} onChange={(event) => setCustomActivity(event.target.value)} placeholder="Name your activity" maxLength={40} autoFocus />}
            {errors.activity && <span className="field-error">{errors.activity}</span>}
          </div>

          <div className="form-field">
            <label htmlFor="entry-minutes">How long did you move?</label>
            <div className={`input-shell minutes-input ${errors.minutes ? 'invalid' : ''}`}><Clock3 size={16} /><input id="entry-minutes" type="number" min="1" max="600" step="1" inputMode="numeric" value={minutes} onChange={(event) => { setMinutes(event.target.value); setErrors((current) => ({ ...current, minutes: '' })); }} placeholder="30" /><span>minutes</span></div>
            {errors.minutes && <span className="field-error">{errors.minutes}</span>}
          </div>

          <div className="form-field">
            <label htmlFor="entry-note">Session note <span className="optional-label">optional</span></label>
            <textarea id="entry-note" className="entry-note-input" value={note} onChange={(event) => setNote(event.target.value)} maxLength={180} placeholder="Add a note about this movement" />
          </div>

          <div className="form-field energy-field">
            <div className="energy-label-row"><label>How did you feel after?</label><motion.span key={energy} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} style={{ color: chosenEnergy.color }}>{chosenEnergy.label}</motion.span></div>
            <div className="energy-selector" role="radiogroup" aria-label="Energy level after activity">
              {ENERGY.map((item, index) => <motion.button type="button" role="radio" aria-checked={energy === index + 1} aria-label={`${index + 1}: ${item.label}`} key={item.label} className={`energy-option ${energy === index + 1 ? 'selected' : ''}`} onClick={() => setEnergy(index + 1)} whileHover={{ scale: 1.13, y: -2 }} whileTap={{ scale: 0.88 }} style={{ '--energy-color': item.color }}><span>{item.emoji}</span></motion.button>)}
            </div>
            <div className="energy-scale"><span>Drained</span><span>Unstoppable</span></div>
          </div>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">{isEditing ? 'Save changes' : 'Add to my history'} <ArrowRight size={16} /></button></div>
        </form>
      </motion.section>
    </motion.div>
  );
}

export default App;
