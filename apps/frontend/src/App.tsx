import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import Layout from './components/Layout'
import AdminLayout from './components/AdminLayout'
import ProtectedRoute from './components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'
import Home from './pages/Home'
import Articles from './pages/Articles'
import Travel from './pages/Travel'
import Photography from './pages/Photography'
import ArticleDetail from './pages/ArticleDetail'
import NotFound from './pages/NotFound'
import AdminLogin from './pages/AdminLogin'
import AdminDashboard from './pages/AdminDashboard'
import AdminArticles from './pages/AdminArticles'
import AdminComments from './pages/AdminComments'
import AdminArticleEditor from './pages/AdminArticleEditor'
import Search from './pages/Search'
import About from './pages/About'
import Thoughts from './pages/Thoughts'
import AlbumDetail from './pages/AlbumDetail'
import AdminPhotography from './pages/AdminPhotography'
import AdminAlbumEditor from './pages/AdminAlbumEditor'
import AdminAlbumPhotos from './pages/AdminAlbumPhotos'
import AdminThoughts from './pages/AdminThoughts'
import AdminThoughtEditor from './pages/AdminThoughtEditor'
import AdminTags from './pages/AdminTags'

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <ScrollToTop />
        <Routes>
          {/* Public Routes */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<Search />} />
            <Route path="/articles" element={<Articles />} />
            <Route path="/articles/:id" element={<ArticleDetail />} />
            <Route path="/travel" element={<Travel />} />
            <Route path="/travel/:id" element={<ArticleDetail />} />
            <Route path="/photography" element={<Photography />} />
            <Route path="/photography/:albumId" element={<AlbumDetail />} />
            <Route path="/about" element={<About />} />
            <Route path="/thoughts" element={<Thoughts />} />
            <Route path="/thoughts/:id" element={<ArticleDetail />} />
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/articles" element={<AdminArticles />} />
            <Route path="/admin/articles/new" element={<AdminArticleEditor />} />
            <Route path="/admin/articles/:id/edit" element={<AdminArticleEditor />} />
            <Route path="/admin/comments" element={<AdminComments />} />
            <Route path="/admin/photography" element={<AdminPhotography />} />
            <Route path="/admin/photography/new" element={<AdminAlbumEditor />} />
            <Route path="/admin/photography/:id/edit" element={<AdminAlbumEditor />} />
            <Route path="/admin/photography/:id/photos" element={<AdminAlbumPhotos />} />
            <Route path="/admin/thoughts" element={<AdminThoughts />} />
            <Route path="/admin/thoughts/new" element={<AdminThoughtEditor />} />
            <Route path="/admin/thoughts/:id/edit" element={<AdminThoughtEditor />} />
            <Route path="/admin/tags" element={<AdminTags />} />
          </Route>
        </Routes>
      </Router>
    </ErrorBoundary>
  )
}

export default App
