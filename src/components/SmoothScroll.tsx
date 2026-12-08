import type { ReactNode } from 'react'
import { ReactLenis } from 'lenis/react'
import type { LenisOptions } from 'lenis'
import 'lenis/dist/lenis.css'

// A mouse wheel is a series of hard jumps. Lerp glides between them and keeps
// moving briefly after the wheel stops, the way a touch flick coasts. The
// multiplier makes each notch cover more of the page. Touch devices keep the
// browser's own scrolling.
const options: LenisOptions = {
  lerp: 0.08,
  wheelMultiplier: 2,
  smoothWheel: true,
  syncTouch: false,
  allowNestedScroll: true,
  stopInertiaOnNavigate: true,
  overscroll: false,
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  return (
    <ReactLenis root options={options}>
      {children}
    </ReactLenis>
  )
}
