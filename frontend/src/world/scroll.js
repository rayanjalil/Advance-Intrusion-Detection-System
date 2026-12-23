import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { END } from './journey'

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin)
gsap.ticker.lagSmoothing(0) // stay in step with the scrollbar even if a frame is late
export const STORY = 'polar-story'

// Travels to a chapter by scrolling, so the camera makes the whole trip.
export function goToChapter(f) {
  const st = ScrollTrigger.getById(STORY)
  if (!st) return
  const y = f >= 9 ? st.end + window.innerHeight * 0.9 : st.start + ((st.end - st.start) * f) / END
  const far = Math.abs(y - window.scrollY) / window.innerHeight
  const tween = gsap.to(window, { scrollTo: { y, autoKill: false }, duration: Math.min(1.4 + far * 0.32, 7), ease: 'power2.inOut', overwrite: true, onComplete: release, onInterrupt: release })
  // any manual scroll input takes over immediately
  const events = ['wheel', 'touchstart', 'keydown']
  const stop = () => tween.kill()
  function release() { events.forEach((e) => window.removeEventListener(e, stop)) }
  events.forEach((e) => window.addEventListener(e, stop, { passive: true }))
}
export { gsap, ScrollTrigger }
