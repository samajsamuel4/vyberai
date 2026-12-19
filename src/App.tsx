import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom'
import { getLandingBySlug } from './data/landings'
import { CategoryPage } from './pages/CategoryPage'
import { HomePage } from './pages/HomePage'
import { MovementsPage } from './pages/MovementsPage'
import { NotFoundPage } from './pages/NotFoundPage'
import './App.css'

function CategoryOrNotFound() {
  const { slug = '' } = useParams()
  if (!getLandingBySlug(slug)) return <NotFoundPage />
  return <CategoryPage />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/pohyby" element={<MovementsPage />} />
        <Route path="/:slug" element={<CategoryOrNotFound />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}
