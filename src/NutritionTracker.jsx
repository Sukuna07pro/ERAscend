import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Apple, Camera, Check, ChevronDown, Clock3, ExternalLink, Flame, ImagePlus, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { FOOD_CATALOG, FOOD_REGIONS } from './foodCatalog';

const STORAGE_KEY = 'erascend.nutritionLogs.v1';
const DIARY_DATE_KEY = 'erascend.nutritionDate.v1';

function localDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isValidLocalDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function loadSelectedDate() {
  try {
    const saved = localStorage.getItem(DIARY_DATE_KEY);
    if (isValidLocalDate(saved) && saved <= localDate()) return saved;
  } catch (error) {
    console.error('Could not load the saved nutrition diary date.', error);
  }
  return localDate();
}

function loadNutritionLogs() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return { logs: [], error: '' };
    const logs = JSON.parse(saved);
    if (!Array.isArray(logs) || logs.some((item) => (
      !item || typeof item.id !== 'string' || typeof item.name !== 'string'
      || typeof item.date !== 'string' || !Number.isFinite(item.kcal)
      || !Number.isFinite(item.protein) || !Number.isFinite(item.carbs) || !Number.isFinite(item.fat)
    ))) {
      throw new Error('Saved nutrition history contains invalid entries.');
    }
    return { logs, error: '' };
  } catch (error) {
    console.error('Could not load ERAscend nutrition history from this browser.', error);
    return { logs: [], error: 'Saved nutrition history could not be read. New entries will still be available in this session.' };
  }
}

function normalizeLabel(value) {
  return value.toLowerCase().replace(/[_-]+/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
}

function matchCatalogFood(label) {
  const normalized = normalizeLabel(label);
  return FOOD_CATALOG.find((food) => (
    normalizeLabel(food.name) === normalized
    || food.aliases.some((alias) => normalizeLabel(alias) === normalized)
  )) || FOOD_CATALOG.find((food) => food.aliases.some((alias) => {
    const normalizedAlias = normalizeLabel(alias);
    return normalized.length > 3 && (normalized.includes(normalizedAlias) || normalizedAlias.includes(normalized));
  })) || null;
}

function formatValue(value, digits = 0) {
  return Number.isFinite(value) ? Number(value.toFixed(digits)).toString() : '0';
}

function gramsFromServing(serving) {
  const match = String(serving || '').match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml)\b/i);
  if (!match) return null;
  const amount = Number(match[1].replace(',', '.'));
  return match[2].toLowerCase() === 'kg' ? amount * 1000 : amount;
}

function productNutrients(product) {
  const nutrients = product.nutriments || {};
  const numberValue = (key) => {
    const raw = nutrients[key];
    if (raw === undefined || raw === null || raw === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  };
  let kcal = numberValue('energy-kcal_100g');
  if (kcal === null) {
    const kilojoules = numberValue('energy_100g');
    if (kilojoules !== null) kcal = kilojoules / 4.184;
  }
  const protein = numberValue('proteins_100g');
  const carbs = numberValue('carbohydrates_100g');
  const fat = numberValue('fat_100g');
  if ([kcal, protein, carbs, fat].some((value) => value === null || value < 0)) return null;
  return { kcal, protein, carbs, fat };
}

function scaledMacros(food, servings) {
  const factor = food.source === 'Open Food Facts'
    ? (food.grams * servings) / 100
    : servings;
  return {
    kcal: food.kcal * factor,
    protein: food.protein * factor,
    carbs: food.carbs * factor,
    fat: food.fat * factor,
    grams: food.grams * servings
  };
}

function FoodPhotoModal({ onClose, onChooseFood, onSearchCatalog }) {
  const videoRef = useRef(null);
  const closeButtonRef = useRef(null);
  const streamRef = useRef(null);
  const modelRef = useRef(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [modelBusy, setModelBusy] = useState(false);
  const [predictions, setPredictions] = useState([]);
  const [photoError, setPhotoError] = useState('');

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraReady(false);
  }

  useEffect(() => () => {
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    modelRef.current?.dispose();
    modelRef.current = null;
  }, []);

  function closeScanner() {
    stopCamera();
    onClose();
  }

  useEffect(() => {
    closeButtonRef.current?.focus();
    function onKeyDown(event) {
      if (event.key === 'Escape') closeScanner();
      if (event.key === 'Tab') {
        const dialog = document.querySelector('.food-camera-modal');
        const focusable = dialog?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]');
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
  }, []);

  async function startCamera() {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not available here. Choose a photo instead, or use HTTPS/localhost in a current browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      if (!videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        return;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraReady(true);
    } catch (error) {
      console.error('ERAscend could not start the meal photo camera.', error);
      setCameraError(error.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in browser settings, or choose a photo.'
        : 'No usable camera was found. Choose a photo from your device instead.');
    }
  }

  async function classifyImage(image) {
    setPhotoError('');
    setPredictions([]);
    setModelBusy(true);
    try {
      if (!modelRef.current) {
        const [mobilenet, tf] = await Promise.all([
          import('@tensorflow-models/mobilenet'),
          import('@tensorflow/tfjs')
        ]);
        await tf.ready();
        modelRef.current = await mobilenet.load({ version: 2, alpha: 0.5 });
      }
      const results = await modelRef.current.classify(image, 5);
      setPredictions(results);
      if (!results.length) setPhotoError('The on-device model could not suggest a food. Choose a meal from the catalog below.');
    } catch (error) {
      console.error('ERAscend could not classify the meal photo on this device.', error);
      setPhotoError('Food recognition could not load. Check your connection for the model download, or choose a meal from the catalog.');
    } finally {
      setModelBusy(false);
    }
  }

  function captureFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('The camera is still starting. Wait for the preview, then try again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(video.videoWidth, 640);
    canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth);
    const context = canvas.getContext('2d');
    if (!context) {
      setCameraError('This browser could not prepare a local image for analysis.');
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();
    classifyImage(canvas);
  }

  function handlePhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Choose an image file to analyze.');
      return;
    }
    stopCamera();
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      classifyImage(image);
      URL.revokeObjectURL(objectUrl);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setPhotoError('This image could not be opened. Try another photo.');
    };
    image.src = objectUrl;
  }

  function choosePrediction(prediction) {
    const food = matchCatalogFood(prediction.className);
    if (food) {
      onChooseFood(food, prediction.className);
      return;
    }
    onSearchCatalog(prediction.className);
  }

  return (
    <motion.div className="modal-backdrop food-camera-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) closeScanner(); }}>
      <motion.section className="entry-modal food-camera-modal" role="dialog" aria-modal="true" aria-labelledby="food-camera-title" initial={{ opacity: 0, y: 18, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .98 }} transition={{ type: 'spring', stiffness: 340, damping: 28 }}>
        <div className="modal-top">
          <div><span className="section-label">ON-DEVICE PHOTO SUGGESTIONS</span><h2 id="food-camera-title">Scan a meal</h2><p>Choose the closest match, then confirm the portion before logging.</p></div>
          <button ref={closeButtonRef} className="icon-button modal-close" onClick={closeScanner} aria-label="Close meal scanner"><X size={18} /></button>
        </div>
        <div className={`food-camera-stage ${cameraReady ? 'camera-active' : ''}`}>
          <video ref={videoRef} playsInline muted aria-label="Live meal camera preview" />
          {!cameraReady && <div className="food-camera-empty"><span><Camera size={22} /></span><strong>Keep the whole meal in frame</strong><small>Camera images are analyzed on this device and are never uploaded or saved.</small></div>}
        </div>
        <div className="food-camera-controls">
          {!cameraReady
            ? <button className="secondary-button" onClick={startCamera}><Camera size={15} /> Open camera</button>
            : <button className="primary-button" onClick={captureFrame}><Camera size={15} /> Capture &amp; analyze</button>}
          <label className="secondary-button food-upload-button"><ImagePlus size={15} /> Choose photo<input type="file" accept="image/*" capture="environment" onChange={handlePhoto} /></label>
        </div>
        {cameraError && <p className="food-inline-error" role="alert">{cameraError}</p>}
        {modelBusy && <div className="food-model-loading" role="status"><span className="nutrition-spinner" /> Loading on-device food model and checking this image…</div>}
        {photoError && <p className="food-inline-error" role="status">{photoError}</p>}
        {!!predictions.length && (
          <div className="food-predictions">
            <div className="food-prediction-heading"><span className="section-label">MODEL SUGGESTIONS · NOT A FINAL IDENTIFICATION</span><button className="text-link" onClick={() => onSearchCatalog(predictions[0].className)}>Search meal catalog <ExternalLink size={13} /></button></div>
            {predictions.map((prediction) => {
              const food = matchCatalogFood(prediction.className);
              return (
                <button className="food-prediction" key={prediction.className} onClick={() => choosePrediction(prediction)}>
                  <span><strong>{food?.name || prediction.className.replace(/_/g, ' ')}</strong><small>{food ? `${food.region} · ${food.portion}` : 'No exact catalog match — search or choose a different meal'}</small></span>
                  <span className="food-confidence tabular">{Math.round(prediction.probability * 100)}%</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="food-camera-disclaimer"><ShieldCheck size={14} /> General-purpose image labels can miss mixed dishes and ingredients. Nutrition comes from the meal or package you confirm, not from the photo.</div>
      </motion.section>
    </motion.div>
  );
}

export default function NutritionTracker() {
  const initialLogs = useMemo(() => loadNutritionLogs(), []);
  const [logs, setLogs] = useState(initialLogs.logs);
  const [storageError, setStorageError] = useState(initialLogs.error);
  const [selectedDate, setSelectedDate] = useState(loadSelectedDate);
  const [searchText, setSearchText] = useState('');
  const [region, setRegion] = useState(FOOD_REGIONS[0]);
  const [selectedFood, setSelectedFood] = useState(null);
  const [servings, setServings] = useState('1');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [products, setProducts] = useState([]);
  const [productBusy, setProductBusy] = useState(false);
  const [productError, setProductError] = useState('');
  const [productMessage, setProductMessage] = useState('');
  const [storageAvailable, setStorageAvailable] = useState(!initialLogs.error);

  useEffect(() => {
    if (!storageAvailable) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
      localStorage.setItem(DIARY_DATE_KEY, selectedDate);
      setStorageError('');
    } catch (error) {
      console.error('Could not save ERAscend nutrition history to this browser.', error);
      setStorageError('Nutrition entries could not be saved in this browser. Check available local storage and try again.');
    }
  }, [logs, selectedDate, storageAvailable]);

  const filteredFoods = useMemo(() => {
    const search = normalizeLabel(searchText);
    return FOOD_CATALOG.filter((food) => (
      (region === 'All regions' || food.region === region)
      && (!search || normalizeLabel(`${food.name} ${food.aliases.join(' ')}`).includes(search))
    ));
  }, [region, searchText]);
  const dailyLogs = useMemo(() => logs
    .filter((item) => item.date === selectedDate)
    .sort((a, b) => b.createdAt - a.createdAt), [logs, selectedDate]);
  const dailyTotals = useMemo(() => dailyLogs.reduce((totals, item) => ({
    kcal: totals.kcal + item.kcal,
    protein: totals.protein + item.protein,
    carbs: totals.carbs + item.carbs,
    fat: totals.fat + item.fat
  }), { kcal: 0, protein: 0, carbs: 0, fat: 0 }), [dailyLogs]);
  const currentServings = Number(servings);
  const previewMacros = selectedFood && Number.isFinite(currentServings) && currentServings > 0
    ? scaledMacros(selectedFood, currentServings)
    : null;

  function chooseCatalogFood(food, suggestion) {
    setSelectedFood({
      ...food,
      source: suggestion ? 'Photo suggestion · curated estimate' : 'Curated estimate',
      photoSuggestion: suggestion || ''
    });
    setServings('1');
    setScannerOpen(false);
    setSearchText('');
  }

  async function searchOpenFoodFacts(event) {
    event.preventDefault();
    const query = productQuery.trim();
    if (query.length < 2) {
      setProductError('Enter at least two characters to search packaged foods.');
      setProducts([]);
      return;
    }
    setProductBusy(true);
    setProductError('');
    setProductMessage('');
    setProducts([]);
    try {
      const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
      url.searchParams.set('search_terms', query);
      url.searchParams.set('search_simple', '1');
      url.searchParams.set('action', 'process');
      url.searchParams.set('json', '1');
      url.searchParams.set('page_size', '8');
      url.searchParams.set('fields', 'code,product_name,brands,serving_size,nutriments');
      const response = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`Open Food Facts returned HTTP ${response.status}.`);
      const result = await response.json();
      if (!Array.isArray(result.products)) throw new Error('Open Food Facts returned an unexpected response.');
      const matches = result.products.filter((product) => product.product_name);
      setProducts(matches);
      if (!matches.length) setProductMessage('No products found. Try a shorter name or choose a prepared meal from the catalog.');
    } catch (error) {
      console.error('Open Food Facts product search failed.', error);
      setProductError('Packaged-food search is temporarily unavailable. Try again later or choose a meal from the local catalog.');
    } finally {
      setProductBusy(false);
    }
  }

  function chooseProduct(product) {
    const macros = productNutrients(product);
    if (!macros) {
      setProductError('This product does not have a complete energy, protein, carbohydrate, and fat label.');
      return;
    }
    const listedGrams = gramsFromServing(product.serving_size);
    const grams = listedGrams || 100;
    setSelectedFood({
      id: `off-${product.code || product.product_name}`,
      name: product.product_name,
      region: 'Packaged food',
      portion: listedGrams ? `1 serving (${product.serving_size})` : '100 g',
      grams,
      ...macros,
      source: 'Open Food Facts',
      brand: product.brands || '',
      productCode: product.code || ''
    });
    setServings('1');
    setProductError('');
    setProductMessage('');
    setProducts([]);
  }

  function addFood(event) {
    event.preventDefault();
    const quantity = Number(servings);
    if (!selectedFood || !Number.isFinite(quantity) || quantity <= 0 || quantity > 8) return;
    const macros = scaledMacros(selectedFood, quantity);
    const entry = {
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      date: selectedDate,
      name: selectedFood.name,
      portion: `${formatValue(quantity, 2)} × ${selectedFood.portion}`,
      grams: Math.round(macros.grams),
      kcal: Math.round(macros.kcal),
      protein: Number(macros.protein.toFixed(1)),
      carbs: Number(macros.carbs.toFixed(1)),
      fat: Number(macros.fat.toFixed(1)),
      source: selectedFood.source,
      brand: selectedFood.brand || '',
      createdAt: Date.now()
    };
    setLogs((current) => [entry, ...current]);
    setSelectedFood(null);
    setServings('1');
    setProductMessage(`${entry.name} added to your food diary.`);
  }

  function removeFood(id) {
    setLogs((current) => current.filter((entry) => entry.id !== id));
  }

  function setPhotoSearch(value) {
    setSearchText(value.replace(/[_-]+/g, ' '));
    setRegion(FOOD_REGIONS[0]);
    setScannerOpen(false);
  }

  return (
    <div className="nutrition-page">
      <section className="card nutrition-hero">
        <div className="nutrition-hero-copy">
          <span className="section-label">YOUR FOOD, YOUR CHOICE</span>
          <h2>Nutrition, without the guesswork.</h2>
          <p>Scan to get a food suggestion, confirm a household portion, and review estimated energy and macros. Your photos stay on this device.</p>
        </div>
        <button className="primary-button" onClick={() => setScannerOpen(true)}><Camera size={16} /> Scan a meal</button>
      </section>

      {storageError && <div className="storage-warning" role="status"><ShieldCheck size={16} /> {storageError}</div>}

      <section className="nutrition-day-row">
        <div><span className="section-label">DAILY FOOD DIARY</span><h2>Your nutrition today</h2></div>
        <label className="nutrition-date"><Clock3 size={15} /><input type="date" max={localDate()} value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} aria-label="Nutrition diary date" /></label>
      </section>

      <section className="nutrition-totals" aria-label="Daily nutrition totals">
        <div className="card nutrition-total energy-total"><span><Flame size={15} /> ENERGY</span><strong className="tabular">{formatValue(dailyTotals.kcal)}<small> kcal</small></strong></div>
        <div className="card nutrition-total"><span>PROTEIN</span><strong className="tabular">{formatValue(dailyTotals.protein, 1)}<small> g</small></strong></div>
        <div className="card nutrition-total"><span>CARBOHYDRATES</span><strong className="tabular">{formatValue(dailyTotals.carbs, 1)}<small> g</small></strong></div>
        <div className="card nutrition-total"><span>FATS</span><strong className="tabular">{formatValue(dailyTotals.fat, 1)}<small> g</small></strong></div>
      </section>

      <div className="nutrition-content-grid">
        <section className="card nutrition-food-picker">
          <div className="card-head"><div><span className="section-label">GLOBAL MEAL CATALOG</span><h2>Choose a food or meal</h2></div><span className="nutrition-card-icon"><Apple size={17} /></span></div>
          <label className="nutrition-search"><Search size={15} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search meals, e.g. biryani" aria-label="Search international meals" /></label>
          <label className="nutrition-region-label" htmlFor="food-region">Food region</label>
          <div className="nutrition-select-wrap"><select id="food-region" value={region} onChange={(event) => setRegion(event.target.value)}>{FOOD_REGIONS.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></div>
          <div className="food-catalog-results" role="list" aria-label="Meal catalog results">
            {filteredFoods.length
              ? filteredFoods.map((food) => <button className={`food-catalog-item ${selectedFood?.id === food.id ? 'selected' : ''}`} key={food.id} onClick={() => chooseCatalogFood(food)}><span><strong>{food.name}</strong><small>{food.region} · {food.portion}</small></span><span className="food-kcal tabular">~{food.kcal}<small> kcal</small></span></button>)
              : <p className="food-empty">No local meal matches that search. Try another term or search packaged foods online.</p>}
          </div>
          <div className="open-food-search">
            <form onSubmit={searchOpenFoodFacts}>
              <label htmlFor="open-food-query">Packaged food lookup <span>Open Food Facts</span></label>
              <div className="open-food-search-row"><input id="open-food-query" value={productQuery} onChange={(event) => setProductQuery(event.target.value)} placeholder="Search a packaged product" /><button className="secondary-button" type="submit" disabled={productBusy}>{productBusy ? 'Searching…' : 'Search'}</button></div>
            </form>
            <p>Search runs only when submitted; the food database is online and may not list every regional product.</p>
            {productError && <p className="food-inline-error" role="alert">{productError}</p>}
            {productMessage && <p className="food-success" role="status">{productMessage}</p>}
            {products.length > 0 && <div className="off-product-results" aria-label="Packaged food search results">{products.map((product) => {
              const macros = productNutrients(product);
              return <button key={product.code || product.product_name} disabled={!macros} onClick={() => chooseProduct(product)}><span><strong>{product.product_name}</strong><small>{[product.brands, product.serving_size].filter(Boolean).join(' · ') || 'Serving details unavailable'}{!macros ? ' · complete nutrition label unavailable' : ''}</small></span><span className="tabular">{macros ? `${Math.round(macros.kcal)} kcal / 100g` : 'No label'}</span></button>;
            })}</div>}
            <a className="off-attribution" href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Food product data from Open Food Facts <ExternalLink size={12} /></a>
          </div>
        </section>

        <section className="card nutrition-diary-card">
          <div className="card-head"><div><span className="section-label">CONFIRM BEFORE LOGGING</span><h2>Meal details</h2></div><span className="nutrition-card-icon"><Check size={17} /></span></div>
          {selectedFood && previewMacros ? (
            <form className="selected-food-form" onSubmit={addFood}>
              <div className="selected-food-heading"><div><strong>{selectedFood.name}</strong><span>{selectedFood.region}{selectedFood.brand ? ` · ${selectedFood.brand}` : ''}</span></div><button type="button" className="icon-button" aria-label="Clear selected food" onClick={() => setSelectedFood(null)}><X size={16} /></button></div>
              {selectedFood.photoSuggestion && <p className="food-photo-match">Photo suggested “{selectedFood.photoSuggestion.replace(/_/g, ' ')}”. Confirm this is the meal you ate.</p>}
              <label htmlFor="food-servings">Serving amount</label>
              <div className="serving-control"><select id="food-servings" value={servings} onChange={(event) => setServings(event.target.value)}>{['0.5', '1', '1.5', '2', '3', '4'].map((value) => <option key={value} value={value}>{value} × {selectedFood.portion}</option>)}</select><span>~{Math.round(previewMacros.grams)} g</span></div>
              <div className="food-macro-preview">
                <div><span>ENERGY</span><strong>{formatValue(previewMacros.kcal)}<small> kcal</small></strong></div>
                <div><span>PROTEIN</span><strong>{formatValue(previewMacros.protein, 1)}<small> g</small></strong></div>
                <div><span>CARBS</span><strong>{formatValue(previewMacros.carbs, 1)}<small> g</small></strong></div>
                <div><span>FAT</span><strong>{formatValue(previewMacros.fat, 1)}<small> g</small></strong></div>
              </div>
              <div className="food-source-note"><ShieldCheck size={14} /> {selectedFood.source}. Recipes, brands, cooking oil, and actual portion sizes vary.</div>
              <button className="primary-button nutrition-add-button" type="submit"><Plus size={15} /> Add to food diary</button>
            </form>
          ) : <div className="nutrition-empty-selection"><span><Apple size={20} /></span><strong>Choose a meal to begin</strong><p>Pick a catalog item, scan a photo, or search a packaged food. Confirm its portion before it is added.</p></div>}
          <div className="food-diary-list">
            <div className="food-diary-list-heading"><span className="section-label">LOGGED MEALS</span><span>{dailyLogs.length} {dailyLogs.length === 1 ? 'meal' : 'meals'}</span></div>
            {dailyLogs.length ? dailyLogs.map((entry) => <article className="food-diary-entry" key={entry.id}>
              <div><strong>{entry.name}</strong><span>{entry.portion} · {entry.grams} g</span><small>{entry.source}</small></div>
              <div className="food-diary-nutrients"><strong>{entry.kcal} kcal</strong><span>P {formatValue(entry.protein, 1)} · C {formatValue(entry.carbs, 1)} · F {formatValue(entry.fat, 1)} g</span></div>
              <button className="icon-button food-delete-button" aria-label={`Remove ${entry.name}`} onClick={() => removeFood(entry.id)}><Trash2 size={14} /></button>
            </article>) : <p className="food-empty-diary">No meals logged for this date yet.</p>}
          </div>
        </section>
      </div>

      <p className="nutrition-safety-note"><ShieldCheck size={15} /> Estimates are for general awareness, not medical advice. Photos suggest likely labels only; they cannot determine hidden ingredients, exact weight, cooking method, or complete micronutrients.</p>

      <AnimatePresence>{scannerOpen && <FoodPhotoModal onClose={() => setScannerOpen(false)} onChooseFood={chooseCatalogFood} onSearchCatalog={setPhotoSearch} />}</AnimatePresence>
    </div>
  );
}
