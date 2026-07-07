import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import Login from './pages/Login'
import Home from './pages/Home'
import Records from './pages/Records'
import Friends from './pages/Friends'
import FriendPets from './pages/FriendPets'
import DiaryNew from './pages/DiaryNew'
import EntryEdit from './pages/EntryEdit'
import CollectBook from './pages/CollectBook'
import CoverEditor from './pages/CoverEditor'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            {/* 하단 탭이 있는 메인 화면들 */}
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/records" element={<Records />} />
              <Route path="/friends" element={<Friends />} />
              <Route path="/friends/:friendId" element={<FriendPets />} />
            </Route>
            {/* 탭 없이 전체 화면을 쓰는 화면들 */}
            <Route path="/pets/:petId/diary/new" element={<DiaryNew />} />
            <Route path="/pets/:petId/book" element={<CollectBook />} />
            <Route path="/pets/:petId/book/cover" element={<CoverEditor />} />
            <Route path="/entries/:entryId/edit" element={<EntryEdit />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
