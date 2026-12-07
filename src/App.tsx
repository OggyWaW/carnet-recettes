import { useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { SyncBanner } from './components/SyncBanner'
import { CookingMode } from './pages/CookingMode'
import { Placeholder } from './pages/Placeholder'
import { RecipeDetail } from './pages/RecipeDetail'
import { RecipeEdit } from './pages/RecipeEdit'
import { RecipeList } from './pages/RecipeList'
import { Settings } from './pages/Settings'
import { Shopping } from './pages/Shopping'
import { useAppUpdate } from './hooks/useAppUpdate'
import { startSync } from './sync/controller'

function AppUpdate() {
  useAppUpdate()
  return null
}

export default function App() {
  useEffect(() => startSync(), [])

  return (
    <HashRouter>
      <AppUpdate />
      <SyncBanner />
      <Routes>
        <Route path="/" element={<RecipeList />} />
        <Route path="/nouvelle" element={<RecipeEdit />} />
        <Route path="/recette/:id" element={<RecipeDetail />} />
        <Route path="/recette/:id/modifier" element={<RecipeEdit />} />
        <Route path="/recette/:id/cuisine" element={<CookingMode />} />
        <Route path="/courses" element={<Shopping />} />
        <Route path="/reglages" element={<Settings />} />
        <Route path="*" element={<Placeholder title="Page introuvable" />} />
      </Routes>
      <BottomNav />
    </HashRouter>
  )
}
