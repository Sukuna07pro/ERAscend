import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, CameraOff, Check, Clock3, FlipHorizontal, Pause, ShieldCheck, X } from 'lucide-react';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const CONNECTIONS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const EXERCISES = {
  curl: { title: 'Bicep curl', low: 45, high: 150, label: 'elbow', joints: [11, 13, 15] },
  squat: { title: 'Squat', low: 95, high: 160, label: 'knee', joints: [23, 25, 27] },
  pushup: { title: 'Push-up', low: 90, high: 155, label: 'elbow', joints: [11, 13, 15] },
  press: { title: 'Press', low: 90, high: 160, label: 'elbow', joints: [11, 13, 15] },
  raise: { title: 'Raise', low: 25, high: 75, label: 'shoulder', joints: [23, 11, 13] },
  bridge: { title: 'Glute bridge', low: 95, high: 160, label: 'hip', joints: [11, 23, 25] },
  hinge: { title: 'Hip hinge', low: 125, high: 165, label: 'hip', joints: [11, 23, 25] },
  wrist: { title: 'Wrist curl', low: 115, high: 165, label: 'wrist', joints: [13, 15, 19] },
  leg: { title: 'Leg movement', low: 95, high: 155, label: 'knee', joints: [23, 25, 27] },
  calf: { title: 'Calf raise', low: 95, high: 125, label: 'ankle', joints: [25, 27, 31] }
};

function jointAngle(a, b, c) {
  if (!a || !b || !c) return null;
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  return Math.round(Math.abs((radians * 180) / Math.PI) > 180 ? 360 - Math.abs((radians * 180) / Math.PI) : Math.abs((radians * 180) / Math.PI));
}

function beep() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = 880;
  gain.gain.setValueAtTime(0.08, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.28);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + 0.3);
  oscillator.onended = () => context.close();
}

export default function VisionTracker({ exercise, onClose, onFinish }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const frameRef = useRef(0);
  const onCloseRef = useRef(onClose);
  const phaseRef = useRef({ extended: false, contracted: false, start: 0, shoulder: null, hip: null, maxDrift: 0, startedAt: 0 });
  const activeStartRef = useRef(Date.now());
  const totalRepsRef = useRef(0);
  const scoresRef = useRef([]);
  const restRef = useRef(false);
  const repsRef = useRef(0);
  const targetRepsRef = useRef(10);
  const restDurationRef = useRef(45);
  const [facingMode, setFacingMode] = useState('user');
  const [modelAttempt, setModelAttempt] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [modelError, setModelError] = useState('');
  const [angle, setAngle] = useState(null);
  const [reps, setReps] = useState(0);
  const [totalReps, setTotalReps] = useState(0);
  const [setNumber, setSetNumber] = useState(1);
  const [targetReps, setTargetReps] = useState(10);
  const [restDuration, setRestDuration] = useState(45);
  const [restRemaining, setRestRemaining] = useState(0);
  const [efficiency, setEfficiency] = useState(0);
  const [phaseLabel, setPhaseLabel] = useState('READY');
  const [cue, setCue] = useState('Show your full range of motion to the camera.');

  const config = EXERCISES[exercise?.type] || EXERCISES.curl;
  onCloseRef.current = onClose;
  targetRepsRef.current = targetReps;
  restDurationRef.current = restDuration;
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
  };

  useEffect(() => {
    let cancelled = false;
    async function loadModel() {
      try {
        const files = await FilesetResolver.forVisionTasks(WASM_URL);
        const options = {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.55,
          minPosePresenceConfidence: 0.55,
          minTrackingConfidence: 0.55
        };
        let landmarker;
        try {
          landmarker = await PoseLandmarker.createFromOptions(files, options);
        } catch (gpuError) {
          console.warn('GPU pose inference is unavailable; retrying on the CPU.', gpuError);
          landmarker = await PoseLandmarker.createFromOptions(files, {
            ...options,
            baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' }
          });
        }
        if (cancelled) landmarker.close();
        else {
          landmarkerRef.current = landmarker;
          setModelReady(true);
        }
      } catch (error) {
        console.error('ERAscend Vision could not load its pose model.', error);
        if (!cancelled) setModelError('Pose model could not load. Check your connection and try again.');
      }
    }
    loadModel();
    return () => {
      cancelled = true;
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
        landmarkerRef.current = null;
      }
    };
  }, [modelAttempt]);

  useEffect(() => {
    let cancelled = false;
    async function startCamera() {
      stopCamera();
      setCameraError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not available in this browser. Use a current browser over HTTPS or localhost.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        if (!cancelled) setCameraReady(true);
      } catch (error) {
        console.error('ERAscend Vision camera could not start.', error);
        if (!cancelled) setCameraError(error.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser settings, then retry.' : 'No usable camera was found. Connect a camera or choose another device.');
      }
    }
    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [facingMode]);

  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        stopCamera();
        setCameraError('Camera paused because ERAscend is in the background. Close and reopen Vision to resume.');
      }
    }
    function onPageHide() {
      stopCamera();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  useEffect(() => {
    const dialog = document.querySelector('.vision-modal');
    dialog?.focus();
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = document.querySelector('.vision-modal')?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled])');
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
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!cameraReady || !modelReady) return undefined;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    let lastVideoTime = -1;
    function drawFrame() {
      if (!video || !canvas || !context || !landmarkerRef.current) return;
      if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (width && height && (canvas.width !== width || canvas.height !== height)) {
          canvas.width = width;
          canvas.height = height;
        }
        const result = landmarkerRef.current.detectForVideo(video, performance.now());
        context.clearRect(0, 0, canvas.width, canvas.height);
        const landmarks = result.landmarks?.[0];
        if (landmarks) {
          context.lineWidth = Math.max(2, canvas.width / 360);
          context.strokeStyle = '#34d399';
          context.shadowColor = '#2dd4bf';
          context.shadowBlur = 12;
          CONNECTIONS.forEach(([a, b]) => {
            if ((landmarks[a]?.visibility || 0) < 0.35 || (landmarks[b]?.visibility || 0) < 0.35) return;
            context.beginPath();
            context.moveTo(landmarks[a].x * canvas.width, landmarks[a].y * canvas.height);
            context.lineTo(landmarks[b].x * canvas.width, landmarks[b].y * canvas.height);
            context.stroke();
          });
          context.shadowBlur = 15;
          context.fillStyle = '#a3e635';
          [...new Set(CONNECTIONS.flat())].forEach((index) => {
            const point = landmarks[index];
            if ((point?.visibility || 0) < 0.35) return;
            context.beginPath();
            context.arc(point.x * canvas.width, point.y * canvas.height, Math.max(3, canvas.width / 105), 0, Math.PI * 2);
            context.fill();
          });
          const rightJoints = config.joints.map((index) => index % 2 === 1 ? index + 1 : index);
          const visibility = (indices) => indices.reduce((sum, index) => sum + (landmarks[index]?.visibility || 0), 0);
          const jointIndices = visibility(rightJoints) > visibility(config.joints) ? rightJoints : config.joints;
          const [a, b, c] = jointIndices.map((index) => landmarks[index]);
          const currentAngle = jointAngle(a, b, c);
          const visible = [a, b, c].every((point) => point && (point.visibility || 0) > 0.35);
          if (currentAngle !== null && visible) {
            setAngle(currentAngle);
            const joint = b;
            const px = joint.x * canvas.width;
            const py = joint.y * canvas.height;
            context.shadowBlur = 0;
            context.strokeStyle = '#fbbf24';
            context.lineWidth = Math.max(2, canvas.width / 260);
            context.beginPath();
            context.arc(px, py, Math.max(16, canvas.width / 25), -Math.PI * 0.75, Math.PI * 0.05);
            context.stroke();
            context.font = `700 ${Math.max(14, canvas.width / 22)}px sans-serif`;
            context.fillStyle = '#ffffff';
            context.fillText(`${currentAngle}°`, px + 13, py - 15);
            const sideOffset = jointIndices[0] % 2 === 1 ? 0 : 1;
            const shoulder = landmarks[11 + sideOffset];
            const hip = landmarks[23 + sideOffset];
            processAngle(currentAngle, shoulder, hip);
          }
        } else {
          setCue('Step back until your full body is visible.');
          context.shadowBlur = 0;
        }
      }
      frameRef.current = requestAnimationFrame(drawFrame);
    }
    frameRef.current = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(frameRef.current);
  }, [cameraReady, modelReady, config]);

  useEffect(() => {
    if (!restRemaining) return undefined;
    const timer = window.setTimeout(() => {
      setRestRemaining((remaining) => {
        if (remaining <= 1) {
          restRef.current = false;
          setSetNumber((current) => current + 1);
          repsRef.current = 0;
          setReps(0);
          phaseRef.current = { extended: false, contracted: false, start: 0, shoulder: null, hip: null, maxDrift: 0, startedAt: 0 };
          setPhaseLabel('READY');
          setCue('Rest complete — begin your next set when ready.');
          beep();
          return 0;
        }
        return remaining - 1;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [restRemaining]);

  function processAngle(currentAngle, shoulder, hip) {
    if (restRef.current) return;
    const phase = phaseRef.current;
    if (shoulder && hip && phase.shoulder !== null) {
      const shoulderDrift = Math.hypot(shoulder.x - phase.shoulder.x, shoulder.y - phase.shoulder.y);
      const hipDrift = Math.hypot(hip.x - phase.hip.x, hip.y - phase.hip.y);
      phase.maxDrift = Math.max(phase.maxDrift, Math.abs(shoulderDrift - hipDrift));
    }
    if (currentAngle >= config.high) {
      if (phase.contracted) {
        const duration = (performance.now() - phase.startedAt) / 1000;
        const tempoScore = duration < 1.2 ? 55 : duration > 5 ? 70 : 100;
        const stabilityScore = Math.max(0, 100 - phase.maxDrift * 1800);
        const rangeScore = phase.extended && currentAngle >= config.high ? 100 : 0;
        const score = Math.round(rangeScore * 0.5 + tempoScore * 0.25 + stabilityScore * 0.25);
        scoresRef.current.push(score);
        totalRepsRef.current += 1;
        setTotalReps(totalRepsRef.current);
        const nextReps = repsRef.current + 1;
        repsRef.current = nextReps;
        setReps(nextReps);
        if (nextReps >= targetRepsRef.current) {
          restRef.current = true;
          setRestRemaining(restDurationRef.current);
          setCue('Set complete. Take a calm recovery break.');
        }
        setEfficiency(score);
        setCue(score >= 85 ? 'Smooth, full-range rep — keep that control.' : duration < 1.2 ? 'Slow the rep down and own the lowering.' : 'Stabilize your torso through the movement.');
      }
      phase.extended = true;
      phase.contracted = false;
      phase.shoulder = shoulder ? { x: shoulder.x, y: shoulder.y } : null;
      phase.hip = hip ? { x: hip.x, y: hip.y } : null;
      phase.maxDrift = 0;
      phase.startedAt = performance.now();
      setPhaseLabel('LOWERING');
    } else if (currentAngle <= config.low && phase.extended) {
      phase.contracted = true;
      phase.shoulder = shoulder ? { x: shoulder.x, y: shoulder.y } : null;
      phase.hip = hip ? { x: hip.x, y: hip.y } : null;
      phase.maxDrift = 0;
      setPhaseLabel('HOLD');
    } else if (phase.contracted) {
      setPhaseLabel('CURLING UP');
    } else if (phase.extended) {
      setPhaseLabel('LOWERING');
    } else if (!phase.extended) {
      setPhaseLabel('FIND FULL EXTENSION');
    }
  }

  function takeBreak() {
    if (restRef.current) return;
    restRef.current = true;
    setRestRemaining(restDurationRef.current);
    setCue('Recovery is part of a strong session.');
    setPhaseLabel('RESTING');
  }

  function finishSession() {
    const minutes = Math.max(1, Math.floor((Date.now() - activeStartRef.current) / 60000));
    const average = scoresRef.current.length ? Math.round(scoresRef.current.reduce((sum, score) => sum + score, 0) / scoresRef.current.length) : 0;
    stopCamera();
    onFinish({ minutes, reps: totalRepsRef.current, efficiency: average });
  }

  const scoreColor = efficiency >= 85 ? '#34d399' : efficiency >= 65 ? '#fbbf24' : '#fb7185';
  const progress = Math.min(reps / targetReps, 1);

  return (
    <motion.div className="modal-backdrop vision-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <motion.section className="vision-modal" role="dialog" tabIndex="-1" aria-modal="true" aria-labelledby="vision-title" initial={{ opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }} transition={{ type: 'spring', stiffness: 330, damping: 28 }}>
        <div className="vision-head"><div><span className="section-label"><span className="vision-live-dot" /> ERASCEND VISION</span><h2 id="vision-title">{exercise?.name || config.title}</h2><p>Live movement guidance · {exercise?.muscle || 'camera pose tracker'}</p></div><button className="icon-button modal-close" onClick={onClose} aria-label="Close camera tracker"><X size={18} /></button></div>
        <div className="vision-layout">
          <div className="vision-camera-column">
            <div className="camera-stage">
              <video ref={videoRef} autoPlay muted playsInline />
              <canvas ref={canvasRef} />
              {!cameraReady && <div className="camera-overlay"><Camera size={23} /><strong>{cameraError ? 'Camera unavailable' : 'Connecting your camera'}</strong><span>{cameraError || 'Your video stays on this device.'}</span></div>}
              <div className="camera-status"><span className={cameraReady ? 'connected' : ''} />{cameraReady ? 'ON-DEVICE TRACKING' : 'CAMERA OFF'}</div>
            </div>
            {(cameraError || modelError) && <div className="vision-error" role="alert"><CameraOff size={16} /><span>{cameraError || modelError}</span>{cameraError && <button onClick={() => setFacingMode((current) => current === 'user' ? 'environment' : 'user')}>Retry camera</button>}{modelError && <button onClick={() => { setModelError(''); setModelAttempt((attempt) => attempt + 1); }}>Retry model</button>}</div>}
            <div className="camera-controls"><button className="secondary-button" onClick={() => setFacingMode((current) => current === 'user' ? 'environment' : 'user')}><FlipHorizontal size={15} /> Flip camera</button><span><ShieldCheck size={14} /> Video never leaves this device</span></div>
            <p className="camera-hint">Stand far enough back to keep your full movement in frame. Camera access needs HTTPS or localhost.</p>
          </div>
          <div className="vision-stats">
            <div className="vision-rep-card"><span className="section-label">REPS · SET {setNumber}</span><strong className="tabular">{reps}<small> / {targetReps}</small></strong><div className="rep-progress"><span style={{ width: `${progress * 100}%` }} /></div><label>Target reps <input type="number" min="1" max="50" value={targetReps} onChange={(event) => setTargetReps(Math.max(1, Math.min(50, Number(event.target.value) || 1)))} /></label></div>
            <div className="vision-metric-row"><div><span className="section-label">{config.label.toUpperCase()} ANGLE</span><strong className="tabular">{angle === null ? '—' : `${angle}°`}</strong></div><div><span className="section-label">TOTAL REPS</span><strong className="tabular">{totalReps}</strong></div></div>
            <div className={`phase-card ${restRemaining ? 'resting' : ''}`}><span className="section-label">MOVEMENT PHASE</span><strong>{restRemaining ? 'RECOVER' : phaseLabel}</strong>{restRemaining > 0 && <div className="rest-ring" aria-label={`${restRemaining} seconds remaining`}><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="17" /><circle className="rest-ring-progress" cx="21" cy="21" r="17" style={{ strokeDashoffset: `${107 * (1 - restRemaining / restDuration)}` }} /></svg><span className="tabular">{restRemaining}</span></div>}</div>
            <div className="efficiency-card"><div><span className="section-label">FORM EFFICIENCY</span><strong className="tabular">{efficiency}%</strong></div><div className="efficiency-track"><span style={{ width: `${efficiency}%`, background: scoreColor }} /></div><p>{cue}</p></div>
            <div className="rest-controls"><label>Rest interval <select value={restDuration} onChange={(event) => setRestDuration(Number(event.target.value))}><option value="30">30 seconds</option><option value="45">45 seconds</option><option value="60">60 seconds</option><option value="90">90 seconds</option></select></label><button className="secondary-button" onClick={takeBreak} disabled={restRemaining > 0}><Pause size={14} /> Take break</button></div>
            <div className="vision-actions"><button className="secondary-button" onClick={onClose}>End tracker</button><button className="primary-button" onClick={finishSession}><Check size={15} /> Finish &amp; Log Session</button></div>
          </div>
        </div>
        <div className="vision-footer"><Clock3 size={14} /> Session time starts when tracker opens <span>·</span> Model runs locally in your browser</div>
        <AnimatePresence>{!modelReady && !modelError && <motion.div className="model-loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><span className="loading-spinner" /> Loading on-device pose model…</motion.div>}</AnimatePresence>
      </motion.section>
    </motion.div>
  );
}
