import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import AdminPanel from './pages/AdminPanel'
import UserPanel from './pages/UserPanel'
import HackPanel from './pages/HackPanel'
import './App.css'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AdminPanel />} />
        <Route path="/user" element={<UserPanel />} />
        <Route path="/hack" element={<HackPanel />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
