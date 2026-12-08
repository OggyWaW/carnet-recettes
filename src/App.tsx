import { useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { SyncBanner } from './components/SyncBanner'
import { CookingMode } from './pages/CookingMode'
import { Day } from './pages/Day'
import { Fridge } from './pages/Fridge'
import { Placeholder } from './pages/Placeholder'
import { ProfileForm } from './pages/ProfileForm'
import { RecipeDetail } from './pages/RecipeDetail'
import { RecipeEdit } from './pages/RecipeEdit'
import { RecipeList } from './pages/RecipeList'
import { Settings } from './pages/Settings'
import { SharedRecipe } from './pages/SharedRecipe'
import { Shopping } from './pages/Shopping'
import { Tracking } from './pages/Tracking'
import { Week } from './pages/Week'
import { useAppUpdate } from './hooks/useAppUpdate'
import { useJournalCopy } from './hooks/useJournalCopy'
import { startSync } from './sync/controller'

/** Tâches de fond qui ont besoin des hooks : mise à jour de l'appli, recopie du planning dans le journal. */
function Background() {
  useAppUpdate()
  useJournalCopy()
  return null
}

export default function App() {
  useEffect(() => startSync(), [])

  return (
    <HashRouter>
      <Background />
      <SyncBanner />
      <Routes>
        {/* key : changer d'onglet repart d'une recherche vide. */}
        <Route path="/" element={<RecipeList key="mes-recettes" status="approuvee" />} />
        <Route path="/catalogue" element={<RecipeList key="catalogue" status="a-tester" />} />
        <Route path="/frigo" element={<Fridge />} />
        <Route path="/semaine" element={<Week />} />
        <Route path="/nouvelle" element={<RecipeEdit />} />
        <Route path="/recette/:id" element={<RecipeDetail />} />
        <Route path="/recette/:id/modifier" element={<RecipeEdit />} />
        <Route path="/recette/:id/cuisine" element={<CookingMode />} />
        <Route path="/courses" element={<Shopping />} />
        <Route path="/reglages" element={<Settings />} />
        <Route path="/suivi" element={<Tracking />} />
        <Route path="/suivi/profil" element={<ProfileForm />} />
        <Route path="/journee/:date" element={<Day />} />
        <Route path="/partage/:data" element={<SharedRecipe />} />
        <Route path="/partage/:data/cuisine" element={<SharedRecipe cooking />} />
        <Route path="*" element={<Placeholder title="Page introuvable" />} />
      </Routes>
      <BottomNav />
    </HashRouter>
  )
}
