import { HashRouter, Route, Routes } from 'react-router-dom'
import { BottomNav } from './components/BottomNav'
import { Placeholder } from './pages/Placeholder'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Placeholder title="Mes recettes" />} />
        <Route path="/nouvelle" element={<Placeholder title="Nouvelle recette" />} />
        <Route path="/recette/:id" element={<Placeholder title="Recette" />} />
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
