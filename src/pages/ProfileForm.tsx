import { useState, type FormEvent } from 'react'
import { saveProfile, useTracking } from '../data/tracking'
import { ACTIVITY_LABELS, computedTarget, liveWeights } from '../domain/body'
import type { Activity, Profile, TrackingState } from '../domain/tracking'
import { formatKcal, parseDecimal } from '../domain/trackingFormat'
import { useBack } from '../hooks/useBack'
import { useToday } from '../hooks/useToday'
import './ProfileForm.css'

const ACTIVITIES = Object.keys(ACTIVITY_LABELS) as Activity[]

const toText = (n: number | undefined) => (n === undefined ? '' : String(n))
/** Nombre entre `min` et `max`, ou undefined si le champ est vide, illisible ou hors limites. */
const inRange = (text: string, min: number, max: number) => {
  const n = parseDecimal(text)
  return n !== undefined && n >= min && n <= max ? n : undefined
}
/** Nombre positif saisi, ou undefined si le champ est vide ou illisible. */
const positive = (text: string) => {
  const n = parseDecimal(text)
  return n !== undefined && Number.isFinite(n) && n > 0 ? n : undefined
}

export function ProfileForm() {
  const tracking = useTracking()
  const back = useBack('/suivi')
  if (!tracking) return <main className="page profile-form" aria-busy="true" />
  return <ProfileFormView tracking={tracking} onDone={back} />
}

function ProfileFormView({ tracking, onDone }: { tracking: TrackingState; onDone: () => void }) {
  const today = useToday()
  const p = tracking.profile
  const [height, setHeight] = useState(toText(p?.heightCm))
  const [birthYear, setBirthYear] = useState(toText(p?.birthYear))
  const [sex, setSex] = useState<Profile['sex']>(p?.sex)
  const [activity, setActivity] = useState<Activity | ''>(p?.activity ?? '')
  const [goal, setGoal] = useState<Profile['goal']>(p?.goal ?? 'garder')
  const [mode, setMode] = useState<Profile['kcalTarget']['mode']>(p?.kcalTarget.mode ?? 'calc')
  const [ownKcal, setOwnKcal] = useState(toText(p?.kcalTarget.value))
  const [protein, setProtein] = useState(toText(p?.macroTargets?.protein))
  const [carbs, setCarbs] = useState(toText(p?.macroTargets?.carbs))
  const [fat, setFat] = useState(toText(p?.macroTargets?.fat))

  const draft: Omit<Profile, 'updatedAt'> = {
    heightCm: inRange(height, 100, 250),
    birthYear: inRange(birthYear, 1900, Number(today.slice(0, 4))),
    sex,
    activity: activity || undefined,
    goal,
    kcalTarget: mode === 'perso' ? { mode, value: positive(ownKcal) } : { mode },
  }
  const macros = { protein: positive(protein), carbs: positive(carbs), fat: positive(fat) }
  if (Object.values(macros).some((v) => v !== undefined)) draft.macroTargets = macros
  const computed = computedTarget({ ...draft, updatedAt: '' }, tracking.weights, today)
  const hasWeight = liveWeights(tracking.weights).length > 0
  // Un champ rempli hors limites bloque l'enregistrement : « 85 » pour 1985 donnerait un âge absurde.
  const badHeight = height.trim() !== '' && draft.heightCm === undefined
  const badYear = birthYear.trim() !== '' && draft.birthYear === undefined
  const valid = !badHeight && !badYear && (mode !== 'perso' || draft.kcalTarget.value !== undefined)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    await saveProfile(draft)
    onDone()
  }

  return (
    <main className="page profile-form">
      <header className="profile-form__head">
        <button type="button" className="profile-form__back" aria-label="Retour" onClick={onDone}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <h1 className="page-title">Mon profil</h1>
      </header>

      <form className="profile-form__form" onSubmit={submit}>
        <div className="profile-form__pair">
          <label className="profile-form__field">
            Taille (cm)
            <input inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} />
          </label>
          <label className="profile-form__field">
            Année de naissance
            <input inputMode="numeric" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} />
          </label>
        </div>
        {(badHeight || badYear) && (
          <p role="alert" className="profile-form__error">
            {badHeight && 'La taille doit être entre 100 et 250 cm. '}
            {badYear && `L’année de naissance doit être entre 1900 et ${today.slice(0, 4)}, sur 4 chiffres.`}
          </p>
        )}

        <fieldset className="profile-form__choice">
          <legend>Sexe</legend>
          {(['homme', 'femme'] as const).map((s) => (
            <label key={s}>
              <input type="radio" name="sex" checked={sex === s} onChange={() => setSex(s)} />
              {s === 'homme' ? 'Homme' : 'Femme'}
            </label>
          ))}
        </fieldset>

        <label className="profile-form__field">
          Activité
          <select value={activity} onChange={(e) => setActivity(e.target.value as Activity | '')}>
            <option value="">Choisir</option>
            {ACTIVITIES.map((a) => (
              <option key={a} value={a}>
                {ACTIVITY_LABELS[a]}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="profile-form__choice">
          <legend>But</legend>
          <label>
            <input type="radio" name="goal" checked={goal === 'garder'} onChange={() => setGoal('garder')} />
            Garder mon poids
          </label>
          <label>
            <input type="radio" name="goal" checked={goal === 'perdre-un-peu'} onChange={() => setGoal('perdre-un-peu')} />
            Perdre un peu
          </label>
        </fieldset>

        <fieldset className="profile-form__choice profile-form__choice--column">
          <legend>Cible de calories</legend>
          <label>
            <input type="radio" name="target" checked={mode === 'calc'} onChange={() => setMode('calc')} />
            Calculée
            <span className="profile-form__computed" data-testid="computed-target">
              {computed !== undefined
                ? `${formatKcal(computed)} kcal`
                : hasWeight
                  ? 'Remplis taille, année, sexe et activité.'
                  : 'Note ton poids pour calculer ta cible.'}
            </span>
          </label>
          <label>
            <input type="radio" name="target" checked={mode === 'perso'} onChange={() => setMode('perso')} />
            Mon chiffre
          </label>
          {mode === 'perso' && (
            <label className="profile-form__field">
              Ma cible (kcal)
              <input inputMode="numeric" value={ownKcal} onChange={(e) => setOwnKcal(e.target.value)} />
            </label>
          )}
          <label>
            <input type="radio" name="target" checked={mode === 'off'} onChange={() => setMode('off')} />
            Pas de cible
          </label>
        </fieldset>

        <fieldset className="profile-form__choice profile-form__choice--column">
          <legend>Macros par jour (facultatif)</legend>
          <div className="profile-form__trio">
            <label className="profile-form__field">
              Protéines (g)
              <input inputMode="numeric" value={protein} onChange={(e) => setProtein(e.target.value)} />
            </label>
            <label className="profile-form__field">
              Glucides (g)
              <input inputMode="numeric" value={carbs} onChange={(e) => setCarbs(e.target.value)} />
            </label>
            <label className="profile-form__field">
              Lipides (g)
              <input inputMode="numeric" value={fat} onChange={(e) => setFat(e.target.value)} />
            </label>
          </div>
        </fieldset>

        <button type="submit" className="button-primary profile-form__save" disabled={!valid}>
          Enregistrer
        </button>
      </form>
    </main>
  )
}
