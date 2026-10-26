import { createRoot } from 'react-dom/client'
import Widget from './Widget'
import styles from './widget.css?inline'
import checkboxStyles from './checkboxOverlay.css?inline'

function mount() {
  const host = document.createElement('div')
  host.id = 'vinted-toolkit-root'
  document.body.appendChild(host)

  const shadow = host.attachShadow({ mode: 'open' })

  const styleEl = document.createElement('style')
  styleEl.textContent = styles
  shadow.appendChild(styleEl)

  const mountPoint = document.createElement('div')
  shadow.appendChild(mountPoint)

  createRoot(mountPoint).render(<Widget />)
}

mount()

function injectGlobalStyles() {
  const style = document.createElement('style')
  style.textContent = checkboxStyles
  document.head.appendChild(style)
}

injectGlobalStyles()