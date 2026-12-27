import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ScrollManager } from './components/ScrollManager'
import { CategoryPage } from './pages/CategoryPage'
import { HomePage } from './pages/HomePage'
import { MovementsPage } from './pages/MovementsPage'
import './App.css'

export default function App() {
  return (
    <BrowserRouter>
      <ScrollManager />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/pohyby" element={<MovementsPage />} />
        <Route path="/:slug" element={<CategoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
