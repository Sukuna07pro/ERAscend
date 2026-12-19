import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, Bike, Camera, Check, Clock3, Footprints, MapPin, Minus, Pause, Play, Plus, ShieldCheck, X, Zap } from 'lucide-react';

const GPS_ACTIVITIES = ['Walking', 'Running', 'Cycling'];
const SESSION_OPTIONS = ['Walking', 'Running', 'Cycling', 'Badminton', 'Yoga / Stretch', 'Home Workout'];

function distanceBetween(first, second) {
  const radians = (value) => (value * Math.PI) / 180;
  const latitudeDelta = radians(second.latitude - first.latitude);
  const longitudeDelta = radians(second.longitude - first.longitude);
  const value = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(first.latitude)) * Math.cos(radians(second.latitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  const boundedValue = Math.min(1, Math.max(0, value));
  return 6371 * 2 * Math.atan2(Math.sqrt(boundedValue), Math.sqrt(1 - boundedValue));
}

function formatClock(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function formatPace(secondsPerKilometer) {
  if (!Number.isFinite(secondsPerKilometer) || secondsPerKilometer <= 0) return '--:--';
  const minutes = Math.floor(secondsPerKilometer / 60);
  const seconds = Math.floor(secondsPerKilometer % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function activityIcon(activity) {
  if (activity === 'Cycling') return Bike;
  if (activity === 'Walking') return Footprints;
  if (activity === 'Running') return Zap;
  if (activity === 'Home Workout') return Activity;
  return Clock3;
}

export default function ActivityTracker({ activity, onClose, onFinish, onStartCamera }) {
  const [selectedActivity, setSelectedActivity] = useState(activity || 'Walking');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [distanceKm, setDistanceKm] = useState(0);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [bestSpeed, setBestSpeed] = useState(0);
  const [gpsStatus, setGpsStatus] = useState('idle');
  const [gpsError, setGpsError] = useState('');
  const [rallies, setRallies] = useState(0);
  const watchIdRef = useRef(null);
  const previousFixRef = useRef(null);
  const distanceRef = useRef(0);
  const bestSpeedRef = useRef(0);
  const isGpsActivity = GPS_ACTIVITIES.includes(selectedActivity);
  const supportsCamera = selectedActivity === 'Home Workout' || selectedActivity === 'Yoga / Stretch';
  const ActivityIcon = activityIcon(selectedActivity);
  const averageSpeed = elapsedSeconds > 0 ? (distanceKm * 3600) / elapsedSeconds : 0;
  const averagePace = distanceKm > 0 ? elapsedSeconds / distanceKm : 0;

  function stopGpsWatch() {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    previousFixRef.current = null;
  }

  useEffect(() => {
    if (!isRunning) return undefined;
    const timerId = window.setInterval(() => setElapsedSeconds((seconds) => seconds + 1), 1000);
    if (!isGpsActivity) return () => window.clearInterval(timerId);

    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsError('Location is not available in this browser. You can still track session time.');
      return () => window.clearInterval(timerId);
    }

    setGpsStatus('searching');
    setGpsError('');
    watchIdRef.current = navigator.geolocation.watchPosition((position) => {
      const { latitude, longitude, accuracy } = position.coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || accuracy > 50) return;
      setGpsStatus('active');
      const previous = previousFixRef.current;
      previousFixRef.current = {
        latitude,
        longitude,
        timestamp: position.timestamp || Date.now()
      };
      if (!previous) return;

      const elapsed = (previousFixRef.current.timestamp - previous.timestamp) / 1000;
      if (elapsed < 1 || elapsed > 45) return;
      const segmentDistance = distanceBetween(previous, previousFixRef.current);
      const segmentSpeed = (segmentDistance * 1000) / elapsed;
      const speedLimit = selectedActivity === 'Cycling' ? 25 : 12;
      if (segmentDistance < 0.003 || segmentSpeed > speedLimit) return;

      distanceRef.current += segmentDistance;
      setDistanceKm(distanceRef.current);
      setCurrentSpeed(segmentSpeed * 3.6);
      bestSpeedRef.current = Math.max(bestSpeedRef.current, segmentSpeed * 3.6);
      setBestSpeed(bestSpeedRef.current);
    }, (error) => {
      console.error(`ERAscend could not read location for ${selectedActivity}.`, error);
      setGpsStatus('unavailable');
      setGpsError(error.code === error.PERMISSION_DENIED
        ? 'Location permission was denied. Session time will still be tracked; distance and pace will be unavailable.'
        : 'GPS signal is unavailable. Session time will still be tracked; distance and pace may be incomplete.');
      stopGpsWatch();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });

    return () => {
      window.clearInterval(timerId);
      stopGpsWatch();
    };
  }, [isRunning, isGpsActivity, selectedActivity]);

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'Escape') requestClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function requestClose() {
    if ((isRunning || elapsedSeconds > 0) && !window.confirm('Discard this live session? It has not been saved yet.')) return;
    setIsRunning(false);
    stopGpsWatch();
    onClose();
  }

  function finishSession() {
    setIsRunning(false);
    stopGpsWatch();
    const minutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const metrics = isGpsActivity
      ? [
          distanceKm > 0 ? `${distanceKm.toFixed(2)} km` : '',
          selectedActivity === 'Cycling'
            ? averageSpeed > 0 ? `avg ${averageSpeed.toFixed(1)} km/h · best ${bestSpeed.toFixed(1)} km/h` : ''
            : averagePace > 0 ? `avg pace ${formatPace(averagePace)}/km` : '',
          gpsStatus === 'active' ? 'GPS estimate' : gpsStatus === 'unavailable' ? 'GPS unavailable' : 'No GPS fix'
        ].filter(Boolean).join(' · ')
      : selectedActivity === 'Badminton'
        ? `Rallies: ${rallies} · timed session`
        : 'Timed session';
    onFinish({ activity: selectedActivity, minutes, note: metrics });
  }

  function startCameraCoach() {
    setIsRunning(false);
    const exercise = selectedActivity === 'Yoga / Stretch'
      ? { name: 'Leg movement', muscle: 'Full body', type: 'leg', activity: selectedActivity }
      : { name: 'Bodyweight squat', muscle: 'Full body', type: 'squat', activity: selectedActivity };
    onStartCamera(exercise);
  }

  return (
    <motion.div className="activity-tracker-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) requestClose(); }}>
      <motion.section className="activity-tracker-modal" role="dialog" aria-modal="true" aria-labelledby="activity-tracker-title" initial={{ opacity: 0, y: 20, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: .98 }} transition={{ type: 'spring', stiffness: 340, damping: 28 }}>
        <div className="activity-tracker-header">
          <div className="activity-tracker-icon"><ActivityIcon size={18} /></div>
          <div><span className="section-label">LIVE ACTIVITY</span><h2 id="activity-tracker-title">Move at your pace</h2><p>Only measured or GPS-estimated metrics are shown.</p></div>
          <button className="icon-button modal-close" onClick={requestClose} aria-label="Close live session"><X size={18} /></button>
        </div>

        <div className="session-activity-picker" role="group" aria-label="Choose activity">
          {SESSION_OPTIONS.map((item) => <button key={item} className={selectedActivity === item ? 'selected' : ''} disabled={isRunning || elapsedSeconds > 0} onClick={() => setSelectedActivity(item)}>{item}</button>)}
        </div>

        <div className="live-time-card">
          <span className="section-label">ACTIVE TIME</span>
          <strong className="tabular">{formatClock(elapsedSeconds)}</strong>
          <span className={`session-status ${isRunning ? 'is-live' : ''}`}><span />{isRunning ? 'Session in progress' : elapsedSeconds ? 'Session paused' : 'Ready when you are'}</span>
        </div>

        {isGpsActivity ? (
          <>
            <div className="session-metrics-grid">
              <div className="session-metric"><span><MapPin size={14} /> DISTANCE</span><strong className="tabular">{distanceKm.toFixed(2)}<small> km</small></strong></div>
              {selectedActivity === 'Cycling' ? (
                <>
                  <div className="session-metric"><span><Bike size={14} /> AVG SPEED</span><strong className="tabular">{averageSpeed.toFixed(1)}<small> km/h</small></strong></div>
                  <div className="session-metric"><span><Zap size={14} /> BEST SPEED</span><strong className="tabular">{bestSpeed.toFixed(1)}<small> km/h</small></strong></div>
                </>
              ) : (
                <>
                  <div className="session-metric"><span><Activity size={14} /> AVG PACE</span><strong className="tabular">{formatPace(averagePace)}<small> /km</small></strong></div>
                  <div className="session-metric"><span><Zap size={14} /> LIVE SPEED</span><strong className="tabular">{currentSpeed.toFixed(1)}<small> km/h</small></strong></div>
                </>
              )}
            </div>
            <div className={`gps-status gps-${gpsStatus}`} role="status"><MapPin size={15} /><span>{gpsError || (gpsStatus === 'active' ? 'GPS active · only distance and speed totals are kept' : gpsStatus === 'searching' ? 'Waiting for an accurate GPS fix…' : gpsStatus === 'paused' ? 'GPS paused with the session' : 'GPS starts when the session begins')}</span></div>
            {selectedActivity === 'Cycling' && <p className="sensor-note"><ShieldCheck size={14} /> Cadence and leg endurance require external sensors; this session reports time, distance and GPS speed only.</p>}
          </>
        ) : selectedActivity === 'Badminton' ? (
          <div className="rally-counter">
            <div><span className="section-label">RALLIES</span><strong className="tabular">{rallies}</strong><span>Count rallies manually; no camera-based score is claimed.</span></div>
            <div className="rally-buttons"><button aria-label="Remove a rally" disabled={rallies === 0} onClick={() => setRallies((value) => Math.max(0, value - 1))}><Minus size={17} /></button><button aria-label="Add a rally" onClick={() => setRallies((value) => value + 1)}><Plus size={17} /></button></div>
          </div>
        ) : (
          <div className="camera-coach-card">
            <Camera size={17} />
            <p>Optional on-device camera form cues are available for guided movement. The camera pauses this timer and asks permission when opened.</p>
            <button className="secondary-button" onClick={startCameraCoach}><Camera size={14} /> Start camera form coach</button>
          </div>
        )}

        <p className="location-privacy"><ShieldCheck size={14} /> Location is requested only for outdoor GPS activities. The route and raw location points are not saved.</p>
        <div className="activity-tracker-actions">
          {isRunning
            ? <button className="secondary-button" onClick={() => { setIsRunning(false); if (isGpsActivity) { setGpsStatus('paused'); setCurrentSpeed(0); } }}><Pause size={15} /> Pause</button>
            : <button className="secondary-button" onClick={() => setIsRunning(true)}><Play size={15} /> {elapsedSeconds ? 'Resume' : 'Start session'}</button>}
          <button className="primary-button" disabled={elapsedSeconds === 0} onClick={finishSession}><Check size={15} /> Finish &amp; log</button>
        </div>
      </motion.section>
    </motion.div>
  );
}
