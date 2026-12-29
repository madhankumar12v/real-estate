import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'
import './homepage-upgrades.css'
import './mobile-responsive.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/layouts.css'
import './styles/components.css'
import './styles/responsive.css'
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>)