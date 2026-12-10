export function transitionPage(direction: 'enter' | 'enter-from-left' | 'fade-in' | 'exit' | 'exit-to-left' | 'fade-out', navigate: (snapshot: boolean) => void) {
  const root = document.documentElement
  const entering = direction === 'enter' || direction === 'enter-from-left' || direction === 'fade-in'
  const transitionClass = entering ? 'home-cover-transition' : 'page-exit-transition'
  if (root.classList.contains('home-cover-transition') || root.classList.contains('page-exit-transition')) return

  const outgoing = entering ? null : root.querySelector<HTMLElement>('[data-page-exit]')
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    navigate(false)
    return
  }

  const cleanup = () => {
    outgoing?.removeAttribute('data-page-exit-active')
    root.classList.remove(transitionClass, 'page-enter-from-left', 'page-exit-to-left', 'page-fade-in', 'page-fade-out')
  }
  if (!document.startViewTransition) {
    if (outgoing?.animate) {
      root.classList.add(transitionClass)
      const distance = direction === 'exit-to-left' ? '-100%' : '100%'
      const fade = direction === 'fade-out'
      const keyframes = fade ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: `translateX(${distance})` }]
      const animation = outgoing.animate(keyframes, {
        duration: fade ? 350 : 300, easing: fade ? 'ease-in' : 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards',
      })
      void animation.finished.then(() => {
        cleanup()
        navigate(false)
      }, cleanup)
    } else {
      navigate(false)
    }
    return
  }

  root.classList.add(transitionClass)
  // The destination can also support exit transitions. Capture only the current screen as outgoing.
  outgoing?.setAttribute('data-page-exit-active', '')
  if (direction === 'enter-from-left') root.classList.add('page-enter-from-left')
  if (direction === 'fade-in') root.classList.add('page-fade-in')
  if (direction === 'fade-out') root.classList.add('page-fade-out')
  if (direction === 'exit-to-left') root.classList.add('page-exit-to-left')
  const transition = document.startViewTransition(() => new Promise<void>((resolve) => {
    // BrowserRouter commits asynchronously. Wait for the destination before capturing it.
    const observer = new MutationObserver(() => {
      const committed = entering ? root.querySelector('[data-home-cover]') : !outgoing?.isConnected
      if (committed) finish()
    })
    const timeout = window.setTimeout(finish, 500)
    function finish() {
      observer.disconnect()
      window.clearTimeout(timeout)
      resolve()
    }
    observer.observe(root, { childList: true, subtree: true })
    navigate(true)
  }))
  void transition.finished.then(cleanup, cleanup)
}
