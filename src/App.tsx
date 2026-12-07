import { HashRouter, Route, Routes } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { Placeholder } from './pages/Placeholder'
import { RecipeDetail } from './pages/RecipeDetail'
import { RecipeList } from './pages/RecipeList'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<RecipeList />} />
        <Route path="/nouvelle" element={<Placeholder title="Nouvelle recette" />} />
        <Route path="/recette/:id" element={<RecipeDetail />} />
        <Route path="/recette/:id/modifier" element={<Placeholder title="Modifier la recette" />} />
        <Route path="/recette/:id/cuisine" element={<Placeholder title="Mode cuisine" />} />
        <Route path="/courses" element={<Placeholder title="Courses" />} />
        <Route path="/reglages" element={<Placeholder title="Réglages" />} />
        <Route path="*" element={<Placeholder title="Page introuvable" />} />
      </Routes>
      <BottomNav />
    </HashRouter>
  )
}
