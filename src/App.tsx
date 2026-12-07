import { HashRouter, Route, Routes } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { CookingMode } from './pages/CookingMode'
import { Placeholder } from './pages/Placeholder'
import { RecipeDetail } from './pages/RecipeDetail'
import { RecipeEdit } from './pages/RecipeEdit'
import { RecipeList } from './pages/RecipeList'
import { Shopping } from './pages/Shopping'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<RecipeList />} />
        <Route path="/nouvelle" element={<RecipeEdit />} />
        <Route path="/recette/:id" element={<RecipeDetail />} />
        <Route path="/recette/:id/modifier" element={<RecipeEdit />} />
        <Route path="/recette/:id/cuisine" element={<CookingMode />} />
        <Route path="/courses" element={<Shopping />} />
        <Route path="/reglages" element={<Placeholder title="Réglages" />} />
        <Route path="*" element={<Placeholder title="Page introuvable" />} />
      </Routes>
      <BottomNav />
    </HashRouter>
  )
}
