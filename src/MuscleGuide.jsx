import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, ArrowRight, Camera, Check, Dumbbell, Play, Plus, RotateCcw, Sparkles, Target, UserRound } from 'lucide-react';

const GOALS = [
  {
    id: 'balanced',
    title: 'Balanced athletic',
    description: 'Build capable strength across your whole body.',
    focus: ['Upper chest', 'Upper back / lats', 'Quads', 'Glutes', 'Core / abs'],
    Icon: Activity
  },
  {
    id: 'defined',
    title: 'Lean & defined',
    description: 'Pair strength work with sustainable conditioning.',
    focus: ['Core / abs', 'Upper back / lats', 'Glutes', 'Quads', 'Side delts'],
    Icon: Target
  },
  {
    id: 'muscle',
    title: 'Build muscle',
    description: 'Progressively train every major muscle group.',
    focus: ['Mid chest', 'Upper back / lats', 'Front delts', 'Quads', 'Hamstrings', 'Biceps — long head', 'Triceps — long head'],
    Icon: Dumbbell
  },
  {
    id: 'lower',
    title: 'Lower-body emphasis',
    description: 'Give glutes and legs extra attention, while keeping a balanced base.',
    focus: ['Glutes', 'Hamstrings', 'Quads', 'Calves', 'Core / abs', 'Upper back / lats'],
    Icon: Sparkles
  }
];

const LENSES = [
  { id: 'women', title: 'Female anatomy', description: 'Show a feminine athletic frame with women’s coaching cues.' },
  { id: 'men', title: 'Male anatomy', description: 'Show a masculine athletic frame with men’s coaching cues.' },
  { id: 'neutral', title: 'Gender-neutral anatomy', description: 'Use a gender-neutral frame and coaching cues.' }
];

const MUSCLES = [
  { name: 'Upper chest', view: 'front', head: 'Clavicular fibers', path: 'M75 100 C83 88 100 86 119 99 C111 110 98 116 82 114 Z M121 99 C140 86 157 88 165 100 L158 114 C142 116 129 110 121 99 Z', equipment: 'Dumbbells / Gym', exercise: 'Incline dumbbell press', video: '8iPEnn-ltC8', steps: ['Set the bench to a low incline and keep your feet planted.', 'Lower the dumbbells beside your upper chest with wrists stacked.', 'Press up and slightly inward without shrugging.'] },
  { name: 'Mid chest', view: 'front', head: 'Sternal fibers', path: 'M79 114 C94 111 108 115 119 123 C109 134 95 137 81 130 Z M121 123 C132 115 146 111 161 114 L159 130 C145 137 131 134 121 123 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Push-up', video: 'IODxDxX7oi4', steps: ['Brace your trunk and keep a straight line from head to heels.', 'Lower with elbows angled roughly 30–45 degrees from your sides.', 'Push the floor away until your arms extend, without locking hard.'] },
  { name: 'Lower chest', view: 'front', head: 'Costal fibers', path: 'M82 130 C96 136 107 136 119 129 L119 141 C107 151 94 149 84 141 Z M121 129 C133 136 144 136 158 130 L156 141 C146 149 133 151 121 141 Z', equipment: 'Dumbbells / Gym', exercise: 'Decline dumbbell press', video: 'Pf1nDoqx_1A', steps: ['Use a slight decline and secure your feet.', 'Lower the weights under control toward the lower chest.', 'Press upward while keeping your shoulder blades steady.'] },
  { name: 'Front delts', view: 'front', head: 'Anterior deltoid', path: 'M58 91 C64 81 75 78 88 82 L84 99 C79 108 70 112 61 106 Z M152 82 C165 78 176 81 182 91 L179 106 C170 112 161 108 156 99 Z', equipment: 'Dumbbells / Gym', exercise: 'Dumbbell front raise', video: '-t7fuZ0KhDA', steps: ['Stand tall with a soft bend in your elbows.', 'Raise one or both weights to shoulder height without leaning back.', 'Lower slowly and keep the shoulders away from your ears.'] },
  { name: 'Side delts', view: 'front', head: 'Lateral deltoid', path: 'M57 92 C60 84 66 81 73 82 L69 108 C64 114 59 112 56 105 Z M167 82 C174 81 180 84 183 92 L184 105 C181 112 176 114 171 108 Z', equipment: 'Dumbbells / Gym', exercise: 'Lateral raise', video: '3VcKaXpzqRo', steps: ['Stand with weights by your sides and a soft elbow bend.', 'Lift out to the sides until the arms reach shoulder level.', 'Lower slowly; avoid swinging or shrugging.'] },
  { name: 'Biceps — long head', view: 'front', head: 'Long Head (Outer Peak)', path: 'M61 108 C66 101 73 100 78 106 C76 117 75 130 74 140 C72 148 69 153 65 150 C61 138 59 122 61 108 Z M162 106 C167 100 174 101 179 108 C181 122 179 138 175 150 C171 153 168 148 166 140 C165 130 164 117 162 106 Z', equipment: 'Dumbbells / Gym', exercise: 'Incline dumbbell curl', video: 'soxrZlIl35U', steps: ['Sit back on an incline bench with arms hanging naturally.', 'Keep your upper arms still and curl without rotating your shoulders.', 'Squeeze briefly, then lower to a comfortable full extension.'] },
  { name: 'Biceps — short head', view: 'front', head: 'Short Head (Inner Thickness)', path: 'M69 111 C72 107 76 108 78 112 C78 125 77 137 74 146 C72 151 69 150 67 145 C66 134 66 121 69 111 Z M162 112 C164 108 168 107 171 111 C174 121 174 134 173 145 C171 150 168 151 166 146 C163 137 162 125 162 112 Z', equipment: 'Dumbbells / Gym', exercise: 'Supinated curl', video: 'ykJmrZ5v0Oo', steps: ['Stand tall with palms facing forward and elbows close to your sides.', 'Curl the weights while keeping your wrists neutral.', 'Lower under control until your arms are comfortably extended.'] },
  { name: 'Forearms', view: 'front', head: 'Wrist flexors & extensors', path: 'M53 163 C58 156 66 154 72 159 L61 207 C58 217 54 224 48 222 C43 220 43 215 45 207 Z M168 159 C174 154 182 156 187 163 L195 207 C197 215 197 220 192 222 C186 224 182 217 179 207 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Wrist curl', video: 'JtZ_iT8rn70', steps: ['Rest your forearms on your thighs or a bench with wrists just over the edge.', 'Move only at the wrists to curl the hands upward.', 'Return slowly through the full comfortable range.'] },
  { name: 'Core / abs', view: 'front', head: 'Rectus abdominis', path: 'M99 143 C106 140 114 143 119 147 L119 165 C113 169 106 169 100 165 Z M121 147 C126 143 134 140 141 143 L140 165 C134 169 127 169 121 165 Z M100 168 C106 171 113 171 119 168 L119 188 C113 191 106 191 100 188 Z M121 168 C127 171 134 171 140 168 L140 188 C134 191 127 191 121 188 Z M101 191 C107 194 113 194 119 191 L119 211 C112 214 106 214 101 210 Z M121 191 C127 194 133 194 139 191 L139 210 C134 214 128 214 121 211 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Dead bug', video: '4XLEnwUr1d8', steps: ['Lie on your back with knees over hips and arms reaching up.', 'Brace gently and lower the opposite arm and leg without arching your back.', 'Return to center and alternate sides with control.'] },
  { name: 'Quads', view: 'front', head: 'Quadriceps group', path: 'M83 253 C92 255 104 260 117 267 L116 291 C114 310 111 328 108 343 C101 352 91 352 85 344 C81 325 78 301 78 281 C78 270 79 261 83 253 Z M157 253 C148 255 136 260 123 267 L124 291 C126 310 129 328 132 343 C139 352 149 352 155 344 C159 325 162 301 162 281 C162 270 161 261 157 253 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Bodyweight squat', video: '8uoaYwS6iFM', steps: ['Stand about shoulder-width with toes slightly turned out.', 'Sit hips back and down while keeping your heels grounded.', 'Stand by driving through the whole foot and keeping knees aligned.'] },
  { name: 'Traps & neck', view: 'back', head: 'Upper trapezius', path: 'M104 72 C109 78 116 82 120 86 C124 82 131 78 136 72 L155 81 C147 91 139 99 120 108 C101 99 93 91 85 81 Z', equipment: 'Dumbbells / Gym', exercise: 'Dumbbell shrug', video: 'cJRVVxmytaM', steps: ['Stand tall holding light weights by your sides.', 'Lift shoulders straight upward without rolling them.', 'Pause briefly, then lower with control.'] },
  { name: 'Upper back / lats', view: 'back', head: 'Lats & mid traps', path: 'M82 104 C92 99 105 103 118 111 L118 163 C111 176 101 190 88 202 C81 189 77 168 77 145 C77 128 78 114 82 104 Z M158 104 C148 99 135 103 122 111 L122 163 C129 176 139 190 152 202 C159 189 163 168 163 145 C163 128 162 114 158 104 Z', equipment: 'Dumbbells / Gym', exercise: 'One-arm dumbbell row', video: 'roCP6wCXPqo', steps: ['Support one hand on a bench and hinge with a neutral back.', 'Pull the weight toward your hip, keeping your elbow close.', 'Lower until the shoulder blade reaches forward naturally.'] },
  { name: 'Rear delts', view: 'back', head: 'Posterior deltoid', path: 'M58 91 C64 81 75 78 88 82 L84 99 C79 108 70 112 61 106 Z M152 82 C165 78 176 81 182 91 L179 106 C170 112 161 108 156 99 Z', equipment: 'Dumbbells / Gym', exercise: 'Bent-over reverse fly', video: 'ttvfGg9d76c', steps: ['Hinge at the hips with a neutral spine and soft knees.', 'Raise the weights out to the sides with a small elbow bend.', 'Lower slowly without using momentum.'] },
  { name: 'Triceps — long head', view: 'back', head: 'Long Head', path: 'M61 108 C66 101 73 100 78 106 C76 117 75 130 74 140 C72 148 69 153 65 150 C61 138 59 122 61 108 Z M162 106 C167 100 174 101 179 108 C181 122 179 138 175 150 C171 153 168 148 166 140 C165 130 164 117 162 106 Z', equipment: 'Dumbbells / Gym', exercise: 'Overhead triceps extension', video: 'nRiJVZDpdL0', steps: ['Hold one light dumbbell overhead with elbows pointing forward.', 'Bend your elbows to lower the weight behind your head.', 'Extend smoothly while keeping your upper arms steady.'] },
  { name: 'Triceps — lateral head', view: 'back', head: 'Lateral Head', path: 'M68 111 C72 107 76 108 78 113 L76 139 C74 148 71 153 67 149 C65 137 65 122 68 111 Z M162 113 C164 108 168 107 172 111 C175 122 175 137 173 149 C169 153 166 148 164 139 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Close-grip incline push-up', video: 'XARFPzMnEJU', steps: ['Place hands shoulder-width on a stable elevated surface.', 'Keep elbows near your sides as you lower your chest.', 'Press away while maintaining a straight body line.'] },
  { name: 'Triceps — medial head', view: 'back', head: 'Medial Head', path: 'M65 143 C69 140 73 143 75 148 C73 156 69 161 65 157 Z M165 148 C167 143 171 140 175 143 L175 157 C171 161 167 156 165 148 Z', equipment: 'Dumbbells / Gym', exercise: 'Triceps kickback', video: '6SS6K3lAwZ8', steps: ['Hinge forward and keep your upper arm close to your torso.', 'Straighten your elbow until your forearm is in line with your body.', 'Bend slowly to return without moving the upper arm.'] },
  { name: 'Lower back', view: 'back', head: 'Erector spinae', path: 'M100 174 C107 169 114 168 119 171 L119 222 C113 227 107 228 100 225 C96 214 96 190 100 174 Z M121 171 C126 168 133 169 140 174 C144 190 144 214 140 225 C133 228 127 227 121 222 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Bird dog', video: 'wiFNA3sqjCA', steps: ['Start on hands and knees with your back neutral.', 'Reach the opposite arm and leg long without rotating your hips.', 'Pause, return with control, and switch sides.'] },
  { name: 'Glutes', view: 'back', head: 'Glute max & med', path: 'M81 234 C91 229 106 229 119 237 L119 268 C108 279 95 278 82 269 C77 258 77 245 81 234 Z M159 234 C149 229 134 229 121 237 L121 268 C132 279 145 278 158 269 C163 258 163 245 159 234 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Glute bridge', video: 'wPM8icPu6H8', steps: ['Lie on your back with knees bent and feet flat, hip-width apart.', 'Brace lightly and lift your hips by squeezing your glutes.', 'Pause at a comfortable height, then lower slowly.'] },
  { name: 'Hamstrings', view: 'back', head: 'Hamstring group', path: 'M83 273 C92 278 105 278 117 270 L117 310 C115 326 111 341 107 352 C99 360 89 358 84 351 C80 330 78 300 83 273 Z M157 273 C148 278 135 278 123 270 L123 310 C125 326 129 341 133 352 C141 360 151 358 156 351 C160 330 162 300 157 273 Z', equipment: 'Dumbbells / Gym', exercise: 'Dumbbell Romanian deadlift', video: 'hQgFixeXdZo', steps: ['Hold light weights in front of your thighs with knees soft.', 'Push hips back and lower weights close to your legs with a neutral back.', 'Stand tall by bringing hips forward; do not hyperextend.'] },
  { name: 'Calves', view: 'back', head: 'Gastrocnemius & soleus', path: 'M88 358 C94 353 101 353 107 359 L104 388 C100 402 94 419 88 432 C82 438 77 436 76 430 L83 386 Z M152 358 C146 353 139 353 133 359 L136 388 C140 402 146 419 152 432 C158 438 163 436 164 430 L157 386 Z', equipment: 'Bodyweight / Desk-Friendly', exercise: 'Standing calf raise', video: 'gwLzBJYoWlI', steps: ['Stand near a wall or sturdy support for balance.', 'Rise onto the balls of your feet without rolling your ankles.', 'Pause at the top and lower your heels slowly.'] }
];

const FRONT_FORM = 'M105 55 C108 65 105 71 96 75 C82 76 69 81 60 91 C64 105 73 111 82 111 C84 129 82 147 82 164 C82 187 86 210 80 231 C88 248 103 258 120 264 C137 258 152 248 160 231 C154 210 158 187 158 164 C158 147 156 129 158 111 C167 111 176 105 180 91 C171 81 158 76 144 75 C135 71 132 65 135 55 Z M61 88 C51 89 45 97 43 108 L32 151 C29 161 30 170 35 173 C40 175 44 168 47 159 L61 123 C65 113 70 106 79 101 Z M179 88 C189 89 195 97 197 108 L208 151 C211 161 210 170 205 173 C200 175 196 168 193 159 L179 123 C175 113 170 106 161 101 Z M35 171 C29 181 27 195 29 209 L33 249 C34 259 39 263 44 260 C49 257 48 250 47 242 L47 210 L53 181 Z M205 171 C211 181 213 195 211 209 L207 249 C206 259 201 263 196 260 C191 257 192 250 193 242 L193 210 L187 181 Z M81 231 C92 243 105 250 119 255 L119 326 C115 344 111 361 107 378 L92 425 C88 438 81 447 75 445 C69 444 68 439 72 427 L82 377 L77 340 C73 311 71 284 73 263 C75 250 78 240 81 231 Z M159 231 C148 243 135 250 121 255 L121 326 C125 344 129 361 133 378 L148 425 C152 438 159 447 165 445 C171 444 172 439 168 427 L158 377 L163 340 C167 311 169 284 167 263 C165 250 162 240 159 231 Z';

const FEMININE_FORM = 'M108 55 C111 65 108 71 99 75 C85 77 72 82 64 92 C67 105 75 112 87 113 C90 130 91 147 91 164 C91 187 92 208 75 230 C78 247 96 261 120 267 C144 261 162 247 165 230 C148 208 149 187 149 164 C149 147 150 130 153 113 C165 112 173 105 176 92 C168 82 155 77 141 75 C132 71 129 65 132 55 Z M65 88 C56 90 51 97 49 108 L39 151 C36 161 37 169 42 172 C47 174 50 167 53 158 L65 123 C69 113 74 107 83 102 Z M175 88 C184 90 189 97 191 108 L201 151 C204 161 203 169 198 172 C193 174 190 167 187 158 L175 123 C171 113 166 107 157 102 Z M42 171 C36 181 35 195 37 209 L40 248 C41 257 45 261 50 258 C54 255 53 249 52 241 L51 210 L57 181 Z M198 171 C204 181 205 195 203 209 L200 248 C199 257 195 261 190 258 C186 255 187 249 188 241 L189 210 L183 181 Z M75 230 C88 244 102 253 119 258 L119 326 C115 344 111 361 107 378 L92 425 C88 438 81 447 75 445 C69 444 68 439 72 427 L82 377 L68 340 C62 310 62 282 66 262 C69 249 72 239 75 230 Z M165 230 C152 244 138 253 121 258 L121 326 C125 344 129 361 133 378 L148 425 C152 438 159 447 165 445 C171 444 172 439 168 427 L158 377 L172 340 C178 310 178 282 174 262 C171 249 168 239 165 230 Z';

const BACK_FORM = FRONT_FORM;
const FEMININE_BACK_FORM = FEMININE_FORM;

function AnatomyFigure({ view, selected, onSelect, variant }) {
  const muscles = MUSCLES.filter((item) => item.view === view);
  const form = variant === 'women'
    ? FEMININE_BACK_FORM
    : view === 'front' ? FRONT_FORM : BACK_FORM;
  return (
    <svg className={`anatomy-svg anatomy-${variant}`} viewBox="0 0 240 470" role="group" aria-label={`${view} ${variant === 'women' ? 'feminine' : variant === 'men' ? 'masculine' : 'gender-neutral'} athletic anatomy map`}>
      <defs>
        <linearGradient id="anatomy-skin" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#d7dfda" /><stop offset=".22" stopColor="#a4b0a9" /><stop offset=".56" stopColor="#718078" /><stop offset="1" stopColor="#35413b" /></linearGradient>
        <linearGradient id="muscle-base" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#c1cec5" stopOpacity=".58" /><stop offset=".48" stopColor="#829188" stopOpacity=".38" /><stop offset="1" stopColor="#59675f" stopOpacity=".28" /></linearGradient>
        <linearGradient id="anatomy-highlight" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="#26332d" stopOpacity=".42" /><stop offset=".23" stopColor="#e2e9e4" stopOpacity=".18" /><stop offset=".5" stopColor="#f4f7f4" stopOpacity=".3" /><stop offset=".78" stopColor="#e2e9e4" stopOpacity=".16" /><stop offset="1" stopColor="#26332d" stopOpacity=".4" /></linearGradient>
        <filter id="anatomy-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <g className="anatomy-base" aria-hidden="true">
        <ellipse className="anatomy-head" cx="120" cy="31" rx="21" ry="27" />
        <path className="anatomy-neck" d="M105 53 C108 66 105 72 98 79 L142 79 C135 72 132 66 135 53 Z" />
        <path className="anatomy-form" d={form} />
        <path className="anatomy-highlight" d={view === 'front'
          ? 'M60 94 C76 80 96 77 120 82 C144 77 164 80 180 94 L166 120 C159 137 160 161 160 185 C159 207 166 232 156 250 C148 262 137 269 121 273 L120 352 L107 382 L91 427 L75 445 L73 430 L83 378 L77 340 C72 306 71 276 78 245 C68 226 66 198 65 174 L42 160 L55 119 Z'
          : 'M60 94 C76 80 96 77 120 82 C144 77 164 80 180 94 L166 120 C159 137 160 161 160 185 C159 207 166 232 156 250 C148 262 137 269 121 273 L120 352 L107 382 L91 427 L75 445 L73 430 L83 378 L77 340 C72 306 71 276 78 245 C68 226 66 198 65 174 L42 160 L55 119 Z'} />
        <path className="anatomy-detail" d={view === 'front'
          ? 'M80 91 C92 86 106 87 119 95 C132 87 146 86 160 91 M82 101 C94 105 106 111 119 114 M121 114 C134 111 146 105 158 101 M120 96 L120 143 M84 111 C89 126 100 135 116 138 M156 111 C151 126 140 135 124 138 M81 143 C91 151 100 153 111 151 M159 143 C149 151 140 153 129 151 M96 148 C99 160 101 176 100 191 M144 148 C141 160 139 176 140 191 M103 152 C109 155 114 155 118 153 M122 153 C126 155 131 155 137 152 M102 169 C108 172 113 172 118 169 M122 169 C127 172 132 172 138 169 M102 186 C108 189 113 189 118 186 M122 186 C127 189 132 189 138 186 M104 203 C109 206 114 206 118 203 M122 203 C126 206 131 206 136 203 M98 151 C95 172 91 188 85 202 M142 151 C145 172 149 188 155 202 M83 232 C94 244 105 248 118 250 M122 250 C135 248 146 244 157 232 M105 271 C99 293 98 319 101 340 M135 271 C141 293 142 319 139 340 M107 278 C111 297 113 318 111 340 M133 278 C129 297 127 318 129 340 M103 351 C100 371 94 391 88 408 M137 351 C140 371 146 391 152 408 M120 80 C119 88 120 94 120 98'
          : 'M91 83 C100 92 110 98 120 103 C130 98 140 92 149 83 M82 101 C95 107 107 120 118 136 M158 101 C145 107 133 120 122 136 M82 113 C95 119 104 131 111 145 M158 113 C145 119 136 131 129 145 M120 104 L120 226 M96 142 C102 151 108 162 115 174 M144 142 C138 151 132 162 125 174 M100 173 C106 181 111 194 117 211 M140 173 C134 181 129 194 123 211 M97 179 C90 196 85 216 82 232 M143 179 C150 196 155 216 158 232 M82 232 C91 226 104 227 118 237 M158 232 C149 226 136 227 122 237 M120 226 L120 248 M98 239 C102 250 110 258 118 266 M142 239 C138 250 130 258 122 266 M100 275 C105 291 108 312 109 335 M140 275 C135 291 132 312 131 335 M107 341 C104 361 98 386 91 403 M133 341 C136 361 142 386 149 403 M113 276 C116 298 117 322 116 345 M127 276 C124 298 123 322 124 345 M93 404 C97 411 101 416 105 419 M147 404 C143 411 139 416 135 419'} />
        <path className="anatomy-contour" d="M120 5 C106 5 98 17 99 32 C100 45 108 56 120 57 C132 56 140 45 141 32 C142 17 134 5 120 5 Z M102 58 C96 69 90 74 78 77 M138 58 C144 69 150 74 162 77" />
      </g>
      {muscles.map((item, index) => {
        const active = selected === item.name;
        return (
          <motion.path
            key={item.name}
            d={item.path}
            className={`muscle-region ${active ? 'active' : ''}`}
            role="button"
            tabIndex="0"
            aria-label={`Select ${item.name}`}
            aria-pressed={active}
            initial={{ opacity: 0, scale: .985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: .28, delay: index * .018 }}
            onClick={() => onSelect(item.name)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect(item.name);
              }
            }}
          >
            <title>{item.name}</title>
          </motion.path>
        );
      })}
    </svg>
  );
}

function TrainingProfileSetup({ profile, onSave, onCancel }) {
  const [goal, setGoal] = useState(profile?.goal || 'balanced');
  const [lens, setLens] = useState(profile?.lens || 'neutral');
  return (
    <section className="card profile-setup-card">
      <div className="profile-setup-heading">
        <span className="profile-setup-icon"><UserRound size={20} /></span>
        <div><span className="section-label">YOUR BODY, YOUR DIRECTION</span><h2>{profile ? 'Refine your training profile' : 'What are you building toward?'}</h2><p>Choose the direction that feels motivating. This shapes your recommended muscle focus.</p></div>
      </div>
      <div className="physique-options" role="group" aria-label="Choose a physique goal">
        {GOALS.map(({ id, title, description, Icon }) => (
          <button key={id} className={`physique-option ${goal === id ? 'selected' : ''}`} onClick={() => setGoal(id)} aria-pressed={goal === id}>
            <span className={`physique-option-icon physique-${id}`}><Icon size={18} /></span>
            <span className="physique-option-copy"><strong>{title}</strong><span>{description}</span></span>
            {goal === id && <Check size={16} className="physique-selected-check" />}
          </button>
        ))}
      </div>
      <div className="lens-section">
        <div><span className="section-label">OPTIONAL BODY &amp; COACHING STYLE</span><p>Choose the anatomy illustration and coaching voice that feel most relatable; any goal is available to anyone.</p></div>
        <div className="lens-options" role="group" aria-label="Recommendation lens">
          {LENSES.map((item) => <button key={item.id} className={`lens-option ${lens === item.id ? 'selected' : ''}`} onClick={() => setLens(item.id)} aria-pressed={lens === item.id}>{item.title}</button>)}
        </div>
        <span className="lens-description">{LENSES.find((item) => item.id === lens)?.description}</span>
      </div>
      <div className="profile-realism-note">These are training directions, not promised body shapes. Genetics, time, recovery, nutrition, and health all affect results.</div>
      <div className="profile-actions">
        {profile && <button className="secondary-button" onClick={onCancel}>Cancel</button>}
        <button className="primary-button" onClick={() => onSave({ goal, lens, createdAt: profile?.createdAt || Date.now() })}>Save my direction <ArrowRight size={15} /></button>
      </div>
    </section>
  );
}

export default function MuscleGuide({ profile, onSaveProfile, onStartTracker, onLogWorkout }) {
  const firstFocus = GOALS.find((goal) => goal.id === profile?.goal)?.focus[0];
  const initialMuscle = MUSCLES.find((item) => item.name === firstFocus) || MUSCLES[0];
  const [view, setView] = useState(initialMuscle.view);
  const [selectedName, setSelectedName] = useState(initialMuscle.name);
  const [headFilter, setHeadFilter] = useState('All');
  const [equipmentFilter, setEquipmentFilter] = useState('All equipment');
  const [editingProfile, setEditingProfile] = useState(!profile);
  const selected = MUSCLES.find((item) => item.name === selectedName) || MUSCLES[0];
  const muscles = MUSCLES.filter((item) => item.view === view);
  const heads = useMemo(() => ['All', ...new Set(muscles.filter((item) => item.name.split(' — ')[0] === selected.name.split(' — ')[0]).map((item) => item.head))], [muscles, selected.name]);

  function saveProfile(nextProfile) {
    onSaveProfile(nextProfile);
    const firstFocus = GOALS.find((goal) => goal.id === nextProfile.goal)?.focus[0];
    const initialMuscle = MUSCLES.find((item) => item.name === firstFocus) || MUSCLES[0];
    setView(initialMuscle.view);
    setSelectedName(initialMuscle.name);
    setHeadFilter('All');
    setEditingProfile(false);
  }

  if (!profile || editingProfile) {
    return <TrainingProfileSetup profile={profile} onSave={saveProfile} onCancel={() => setEditingProfile(false)} />;
  }

  const selectedGoal = GOALS.find((goal) => goal.id === profile.goal) || GOALS[0];
  const exerciseItems = muscles.filter((item) => item.name.split(' — ')[0] === selected.name.split(' — ')[0] && (headFilter === 'All' || item.head === headFilter) && (equipmentFilter === 'All equipment' || item.equipment === equipmentFilter));
  const lensCopy = {
    women: 'Female anatomy: suggestions follow your goal, with strength and full-body balance at the center.',
    men: 'Male anatomy: suggestions follow your goal, with strength and full-body balance at the center.',
    neutral: 'Gender-neutral anatomy: your chosen goal sets the emphasis; every muscle group is available to train.'
  }[profile.lens] || 'Gender-neutral anatomy: your chosen goal sets the emphasis; every muscle group is available to train.';

  function chooseView(nextView) {
    setView(nextView);
    const first = MUSCLES.find((item) => item.view === nextView);
    setSelectedName(first.name);
    setHeadFilter('All');
  }

  function selectMuscle(name) {
    const item = MUSCLES.find((muscle) => muscle.name === name);
    if (!item) return;
    setView(item.view);
    setSelectedName(item.name);
    setHeadFilter('All');
  }

  return (
    <div className="muscle-guide">
      <section className="card recommendation-card">
        <div className="recommendation-copy">
          <span className="section-label">YOUR TRAINING DIRECTION</span>
          <h2>{selectedGoal.title}<span> · </span>{LENSES.find((item) => item.id === profile.lens)?.title || 'Gender-neutral anatomy'}</h2>
          <p>{lensCopy}</p>
        </div>
        <button className="subtle-button" onClick={() => setEditingProfile(true)}><Target size={14} /> Edit direction</button>
        <div className="recommended-muscles">
          <span className="filter-title">Suggested focus</span>
          <div className="recommended-pills">{selectedGoal.focus.map((name) => <button key={name} onClick={() => selectMuscle(name)}>{name}<ArrowRight size={12} /></button>)}</div>
        </div>
        <p className="profile-realism-note">A goal is a direction, not a guarantee or a body-type limit. Adapt training to your experience, access, recovery, and health.</p>
      </section>

      <section className="card anatomy-card">
        <div className="card-head"><div><span className="section-label">INTERACTIVE ANATOMY</span><h2>Explore the muscles you can train</h2></div><span className="anatomy-mark"><Activity size={17} /></span></div>
        <div className="anatomy-toggle" role="group" aria-label="Anatomy view">
          {['front', 'back'].map((side) => <button key={side} className={view === side ? 'active' : ''} onClick={() => chooseView(side)}><RotateCcw size={14} /> {side === 'front' ? 'Front view' : 'Back view'}</button>)}
        </div>
        <div className="anatomy-layout">
          <div className="anatomy-figure-wrap">
            <div className="anatomy-figure-glow" />
            <AnatomyFigure view={view} selected={selectedName} onSelect={selectMuscle} variant={profile.lens} />
            <span className="figure-caption">{view.toUpperCase()} ANATOMY · SELECT A MUSCLE</span>
          </div>
          <div className="muscle-quick-select" aria-label={`${view} muscle groups`}>
            <span className="filter-title">Tap to explore</span>
            {muscles.map((item) => <button key={item.name} className={selectedName === item.name ? 'active' : ''} onClick={() => selectMuscle(item.name)}>{item.name}</button>)}
          </div>
        </div>
      </section>

      <section className="card exercise-panel">
        <div className="card-head"><div><span className="section-label">MOVEMENT LIBRARY</span><h2>{selected.name}</h2></div><span className="target-badge">{selected.head}</span></div>
        {heads.length > 2 && <div className="guide-filters"><span className="filter-title">Muscle head</span><div className="guide-filter-scroll">{heads.map((head) => <button key={head} className={`guide-chip ${headFilter === head ? 'active' : ''}`} onClick={() => setHeadFilter(head)}>{headFilter === head && <motion.span layoutId="head-filter" />}{head}</button>)}</div></div>}
        <div className="guide-filters"><span className="filter-title">Equipment</span><div className="guide-filter-scroll">{['All equipment', 'Bodyweight / Desk-Friendly', 'Dumbbells / Gym'].map((choice) => <button key={choice} className={`guide-chip ${equipmentFilter === choice ? 'active' : ''}`} onClick={() => setEquipmentFilter(choice)}>{equipmentFilter === choice && <motion.span layoutId="equipment-filter" />}{choice}</button>)}</div></div>
        <div className="exercise-list">
          {exerciseItems.map((item) => <motion.article className="exercise-card" key={`${item.name}-${item.exercise}`} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="exercise-title-row"><div><span className="exercise-equipment"><Dumbbell size={13} /> {item.equipment}</span><h3>{item.exercise}</h3></div><span className="sets-badge">3 × 10–12</span></div>
            <span className="target-badge">{item.head}</span>
            <ol className="exercise-steps">{item.steps.map((step, index) => <li key={step}><span>{index + 1}</span>{step}</li>)}</ol>
            <div className="video-frame"><iframe title={`${item.exercise} form tutorial`} src={`https://www.youtube-nocookie.com/embed/${item.video}?rel=0`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /><a href={`https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.exercise} proper form tutorial`)}`} target="_blank" rel="noreferrer">Video unavailable? Watch on YouTube <ArrowRight size={13} /></a></div>
            <div className="exercise-actions"><button className="secondary-button" onClick={() => onStartTracker({
              name: item.exercise,
              muscle: item.name,
              type: /squat/i.test(item.exercise) ? 'squat'
                : /push-up/i.test(item.exercise) ? 'pushup'
                  : /front raise|lateral raise|reverse fly/i.test(item.exercise) ? 'raise'
                    : /glute bridge/i.test(item.exercise) ? 'bridge'
                      : /romanian deadlift/i.test(item.exercise) ? 'hinge'
                        : /wrist curl/i.test(item.exercise) ? 'wrist'
                          : /dead bug|bird dog/i.test(item.exercise) ? 'leg'
                            : /calf raise/i.test(item.exercise) ? 'calf'
                              : /press/i.test(item.exercise) ? 'pushup' : 'curl'
            })}><Camera size={15} /> Start Live Camera Tracker</button><button className="primary-button" onClick={() => onLogWorkout({ activity: 'Home Workout', minutes: '15', note: `${item.exercise} — ${item.head}` })}><Plus size={15} /> Log Workout (+15 min)</button></div>
          </motion.article>)}
          {!exerciseItems.length && <p className="guide-empty"><Check size={15} /> No exercise matches both filters. Choose a different equipment option.</p>}
        </div>
        <div className="privacy-note"><Play size={14} /> Form videos are third-party YouTube embeds. Camera guidance is an estimate, not medical advice; video stays on this device.</div>
      </section>
    </div>
  );
}
