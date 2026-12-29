import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Youtube, Play, ArrowRight, RefreshCw } from 'lucide-react'

const CHANNEL_URL = 'https://www.youtube.com/@mrsa_wealth_properties'

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

function cleanVideoTitle(value) {
  return String(value || '').replace(/(^|\\s)#[\\p{L}\\p{N}_-]+/gu, ' ').replace(/\\s{2,}/g, ' ').trim() || 'MrSa Properties video'
}

function VideoCard({ video }) {
  const title = cleanVideoTitle(video.title)
  return <article className="public-video-card">
    <a className="public-video-thumb" href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`} target="_blank" rel="noopener noreferrer" aria-label={`Watch ${title} on YouTube`}>
      <img src={video.thumbnailUrl} alt={title} loading="lazy"/>
      <span className="public-video-play"><Play size={22} fill="currentColor"/></span>
    </a>
    <div className="public-video-card-copy">
      <h3>{title}</h3>
      <p>{formatDate(video.publishedAt)}</p>
      <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`} target="_blank" rel="noopener noreferrer">Watch on YouTube <ArrowRight size={14}/></a>
    </div>
  </article>
}

async function fetchVideos(pageToken, signal) {
  const query = pageToken ? `?pageToken=${encodeURIComponent(pageToken)}` : ''
  const response = await fetch('/api/public/youtube-videos' + query, { signal, headers: { Accept: 'application/json' } })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'YouTube videos are temporarily unavailable.')
  return data
}

export function LatestVideosPreview() {
  const [videos, setVideos] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    fetchVideos('', controller.signal).then(data => setVideos((data.videos || []).slice(0, 4))).catch(err => {
      if (err.name !== 'AbortError') setError(err.message)
    })
    return () => controller.abort()
  }, [])
  if (!videos.length && !error) return null
  return <section className="section public-videos-preview">
    <div className="section-heading">
      <div><span className="eyebrow">MRSA WEALTH PROPERTIES ON YOUTUBE</span><h2>Latest Property Videos</h2><p className="muted">Explore property walkthroughs and updates from our YouTube channel.</p></div>
      <Link className="text-link" to="/videos">View all videos <ArrowRight size={15}/></Link>
    </div>
    {error ? <p className="muted">Videos are temporarily unavailable. <a href={CHANNEL_URL} target="_blank" rel="noopener noreferrer">Visit our YouTube channel</a>.</p> : <div className="public-videos-grid">{videos.map(video => <VideoCard key={video.id} video={video}/>)}</div>}
  </section>
}

export default function VideosPage() {
  const [videos, setVideos] = useState([])
  const [nextPageToken, setNextPageToken] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(async (token = '', append = false) => {
    if (append) setLoadingMore(true); else setLoading(true)
    setError('')
    try {
      const data = await fetchVideos(token)
      setVideos(current => append ? [...current, ...(data.videos || [])] : (data.videos || []))
      setNextPageToken(data.nextPageToken || '')
    } catch (err) {
      setError(err.message || 'Could not load YouTube videos.')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])
  useEffect(() => { load() }, [load])
  return <section className="section page-section public-videos-page">
    <div className="public-videos-hero">
      <div><span className="eyebrow">MRSA WEALTH PROPERTIES</span><h1><Youtube size={29}/> Property Videos</h1><p>Watch our latest property walkthroughs, plot updates and helpful real-estate videos.</p></div>
      <a className="btn btn-outline" href={CHANNEL_URL} target="_blank" rel="noopener noreferrer"><Youtube size={17}/> Visit YouTube Channel</a>
    </div>
    {loading ? <div className="loading">Loading published videos…</div> : error ? <div className="empty"><h2>Videos could not be loaded</h2><p>{error}</p><button className="btn btn-primary" onClick={() => load()}>Try again <RefreshCw size={15}/></button><p><a href={CHANNEL_URL} target="_blank" rel="noopener noreferrer">Open the MrSa YouTube channel</a></p></div> : videos.length ? <>
      <div className="public-videos-grid">{videos.map(video => <VideoCard key={video.id} video={video}/>)}</div>
      {nextPageToken && <div className="public-videos-more"><button className="btn btn-outline" disabled={loadingMore} onClick={() => load(nextPageToken, true)}>{loadingMore ? 'Loading…' : 'Load more videos'} <ArrowRight size={15}/></button></div>}
    </> : <div className="empty"><h2>No public videos yet</h2><p>New public videos from MrSa Wealth Properties will appear here automatically.</p><a className="btn btn-outline" href={CHANNEL_URL} target="_blank" rel="noopener noreferrer">Visit YouTube Channel</a></div>}
  </section>
}
