import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './index.css'
import { Layout } from './components/Layout'
import { SmoothScroll } from './components/SmoothScroll'
import { WorkPage } from './pages/WorkPage'

const ExperiencePage = lazy(() => import('./pages/ExperiencePage').then((m) => ({ default: m.ExperiencePage })))
const StackPage = lazy(() => import('./pages/StackPage').then((m) => ({ default: m.StackPage })))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const ContactPage = lazy(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })))
const PortalPage = lazy(() => import('./pages/PortalPage').then((m) => ({ default: m.PortalPage })))

function PageFallback() {
  return <div className="w-full min-h-[60vh] flex items-center justify-center">
    <span className="font-label-tech text-label-tech text-outline">Loading...</span>
  </div>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SmoothScroll>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<WorkPage />} />
            <Route path="/work" element={<WorkPage />} />
            <Route path="/experience" element={<Suspense fallback={<PageFallback />}><ExperiencePage /></Suspense>} />
            <Route path="/stack" element={<Suspense fallback={<PageFallback />}><StackPage /></Suspense>} />
            <Route path="/projects" element={<Suspense fallback={<PageFallback />}><ProjectsPage /></Suspense>} />
            <Route path="/contact" element={<Suspense fallback={<PageFallback />}><ContactPage /></Suspense>} />
            <Route path="/portal" element={<Suspense fallback={<PageFallback />}><PortalPage /></Suspense>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SmoothScroll>
  </StrictMode>,
)
