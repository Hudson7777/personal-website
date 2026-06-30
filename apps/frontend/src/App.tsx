import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import ErrorBoundary from './components/ErrorBoundary'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'
import ScrollRestoration from './components/ScrollRestoration'
import Home from './pages/Home'
import Articles from './pages/Articles'
import Photography from './pages/Photography'
import ArticleDetail from './pages/ArticleDetail'
import NotFound from './pages/NotFound'
import Search from './pages/Search'
import About from './pages/About'
import Thoughts from './pages/Thoughts'
import ThoughtDetail from './pages/ThoughtDetail'
import AlbumDetail from './pages/AlbumDetail'
import Login from './pages/Login'
import Register from './pages/Register'

// Admin pages are lazy-loaded so TipTap and admin code stay out of the public bundle
const AdminLayout = lazy(() => import('./components/AdminLayout'))
const AdminLogin = lazy(() => import('./pages/AdminLogin'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const AdminArticles = lazy(() => import('./pages/AdminArticles'))
const AdminComments = lazy(() => import('./pages/AdminComments'))
const AdminArticleEditor = lazy(() => import('./pages/AdminArticleEditor'))
const AdminPhotography = lazy(() => import('./pages/AdminPhotography'))
const AdminAlbumEditor = lazy(() => import('./pages/AdminAlbumEditor'))
const AdminAlbumPhotos = lazy(() => import('./pages/AdminAlbumPhotos'))
const AdminThoughts = lazy(() => import('./pages/AdminThoughts'))
const AdminThoughtEditor = lazy(() => import('./pages/AdminThoughtEditor'))
const AdminTags = lazy(() => import('./pages/AdminTags'))

function AdminFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center text-muted-foreground text-sm">
      Loading...
    </div>
  )
}

function App() {
  return (
    <Router>
      <ScrollRestoration />
      <ScrollToTop />
      {/* Top-level catch-all for lazy-load / catastrophic errors. Per-route
          reset lives inside each Layout, around the page Outlet. */}
      <ErrorBoundary>
        <Suspense fallback={<AdminFallback />}>
          <Routes>
            {/* Public Routes */}
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/search" element={<Search />} />
              <Route path="/articles" element={<Articles />} />
              <Route path="/articles/:id" element={<ArticleDetail />} />
              <Route path="/photography" element={<Photography />} />
              <Route path="/photography/:albumId" element={<AlbumDetail />} />
              <Route path="/about" element={<About />} />
              <Route path="/thoughts" element={<Thoughts />} />
              <Route path="/thoughts/:id" element={<ThoughtDetail />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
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
        </Suspense>
      </ErrorBoundary>
    </Router>
  )
}

export default App
