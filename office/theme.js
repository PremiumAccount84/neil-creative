(() => {
  'use strict'
  const root = document.documentElement
  const { portal: surface, light: lightColor, dark: darkColor } = document.currentScript.dataset
  if (surface === 'booking' && !/^\/admin\/|\/admin$/.test(location.pathname)) return
  root.dataset.portal = surface
  const key = 'nc-portal-theme'
  const system = matchMedia('(prefers-color-scheme: dark)')
  let preference
  try { preference = localStorage.getItem(key) } catch {}
  function apply() {
    const dark = preference === 'dark' || (preference !== 'light' && system.matches)
    root.dataset.theme = dark ? 'dark' : 'light'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.content = dark ? (darkColor || '#0b0d0b') : (lightColor || '#f5f6f3')
    document.querySelectorAll('nc-theme').forEach(el => el.render?.())
  }
  apply()
  system.addEventListener?.('change', apply)
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) {
      preference = e.newValue
      apply()
    }
  })
  customElements.define('nc-theme', class extends HTMLElement {
    connectedCallback() {
      if (this.button) return this.render()
      this.button = document.createElement('button')
      this.button.type = 'button'
      this.button.addEventListener('click', () => {
        preference = root.dataset.theme === 'dark' ? 'light' : 'dark'
        apply()
        try { localStorage.setItem(key, preference) } catch {}
      })
      this.append(this.button)
      this.render()
    }
    render() {
      const dark = root.dataset.theme === 'dark'
      const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
      this.button.title = label
      this.button.setAttribute('aria-label', label)
      const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>'
      const moon = '<path d="M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z"/>'
      this.button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none">'+(dark ? sun : moon)+'</svg>'
    }
  })
})()
