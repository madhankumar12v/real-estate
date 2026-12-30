import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles.css'
import './homepage-upgrades.css'
import './mobile-responsive.css'
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
// Remove the Worker-provided SEO fallback before mounting the interactive React app.\ndocument.getElementById('mrsa-properties-prerender')?.remove()\nReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>)