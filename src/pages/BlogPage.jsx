import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, MapPin } from 'lucide-react'

const articles = [
  {
    slug: 'before-buying-a-plot-checklist',
    category: 'Buying Guides',
    title: 'Before Buying a Plot: A Practical Checklist',
    tamil: 'மனை வாங்குவதற்கு முன் சரிபார்க்க வேண்டிய முக்கிய விஷயங்கள்',
    excerpt: 'A clear starting point for checking ownership, documents, approvals, boundaries and site access before you make a decision.',
    date: '14 December 2026',
    readTime: '4 min read',
    sections: [
      ['1. Confirm ownership', 'Ask for the parent documents and current title documents. Check that the person offering the property has the legal authority to sell it.'],
      ['2. Review the Encumbrance Certificate', 'Obtain an up-to-date EC for the relevant survey details and period. An EC is an important check, but it is not a substitute for a full title review.'],
      ['3. Check layout approvals', 'Verify the applicable layout approval and conditions with the relevant authority. Do not rely only on a brochure or verbal assurance.'],
      ['4. Match the site details', 'Compare the survey number, plot number, dimensions and boundaries with the documents. Visit the actual site and confirm road access.'],
      ['5. Get independent legal advice', 'Have a qualified property lawyer review the title and documents before paying an advance or signing an agreement.']
    ]
  },
  {
    slug: 'understanding-encumbrance-certificate-tamil-nadu',
    category: 'Property Knowledge',
    title: 'Understanding an Encumbrance Certificate (EC)',
    tamil: 'வில்லங்கச் சான்றிதழ் (EC) என்றால் என்ன?',
    excerpt: 'Learn what an EC can help you check, what it does not prove, and why the survey details and search period matter.',
    date: '14 December 2026',
    readTime: '3 min read',
    sections: [
      ['What is an EC?', 'An Encumbrance Certificate is a record of registered transactions and encumbrances reflected in the registration records for the property details and period searched.'],
      ['Check the search details', 'Make sure the property identifiers, survey numbers, sub-division details and search period are appropriate for the property being considered.'],
      ['Understand its limits', 'An EC may not show every possible claim, dispute or unregistered arrangement. A clear EC alone does not establish perfect title.'],
      ['Get a professional review', 'Ask a qualified property lawyer to review the EC together with parent documents, current title documents and other relevant records.']
    ]
  },
  {
    slug: 'property-search-in-vellore-region',
    category: 'Local Guides',
    title: 'Planning a Property Search Around Vellore',
    tamil: 'வேலூர் மற்றும் சுற்றியுள்ள பகுதிகளில் சொத்து தேடுவது எப்படி?',
    excerpt: 'Organise your search by preferred town, locality, budget and property type before comparing available listings.',
    date: '14 December 2026',
    readTime: '3 min read',
    sections: [
      ['Start with your preferred area', 'List the towns and localities that work for your commute, family needs and daily travel. MrSa focuses on Vellore and surrounding towns including Katpadi, Gudiyatham, Anaicut, Ranipet, Arcot, Sholinghur, Ambur and Vaniyambadi.'],
      ['Set a realistic budget', 'Decide your approximate purchase budget and keep separate provision for registration, legal review and other transaction expenses.'],
      ['Choose the property type and size', 'Be clear whether you need a plot, land, commercial space or a home, and note the approximate size you require.'],
      ['Compare verified details', 'Check the listing date and current availability with the relevant contact. Visit the property and independently verify all important details before proceeding.']
    ]
  },
  {
    slug: 'how-owners-can-submit-property',
    category: 'Selling Guides',
    title: 'How Property Owners Can Submit a Listing',
    tamil: 'சொத்து உரிமையாளர்கள் எப்படி பதிவு செய்யலாம்?',
    excerpt: 'Prepare accurate property information and genuine photographs before submitting a property for review.',
    date: '14 December 2026',
    readTime: '2 min read',
    sections: [
      ['Prepare accurate details', 'Keep the property title, property type, town, locality, plot dimensions and asking price details ready. Only provide details you can substantiate.'],
      ['Use genuine photographs', 'Share clear, recent photographs of the actual property and make sure you have permission to use them.'],
      ['Submit for review', 'Submit the property through the MrSa website. Every submission is subject to admin review and approval before it appears publicly.'],
      ['Keep availability updated', 'Inform the MrSa team if the property is reserved, sold or otherwise unavailable so the public information can be kept accurate.']
    ]
  }
]

export default function BlogPage() {
  const { slug } = useParams()
  const article = slug ? articles.find(item => item.slug === slug) : null

  if (slug && !article) return <section className="section page-section"><h1>Guide not found</h1><p className="muted">This guide may have moved or is not available.</p><Link className="btn btn-primary" to="/blog">Browse Property Guides</Link></section>

  if (article) return <section className="section page-section blog-detail">
    <Link className="text-link" to="/blog"><ArrowLeft size={16}/> All Property Guides</Link>
    <div className="blog-detail-heading"><span className="eyebrow">{article.category}</span><h1>{article.title}</h1><p className="blog-tamil-title">{article.tamil}</p><div className="blog-meta"><span><CalendarDays size={15}/> {article.date}</span><span>{article.readTime}</span></div></div>
    <div className="blog-article-body">
      <p className="blog-lead">{article.excerpt}</p>
      {article.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
      <div className="blog-notice"><b>Important:</b> This guide is for general information only, not legal advice or a guarantee about any property. Verify documents, approvals and current availability independently with qualified professionals and relevant authorities.</div>
      <div className="blog-cta"><div><h2>Ready to explore properties?</h2><p>Search current listings and confirm details before arranging a visit.</p></div><Link className="btn btn-primary" to="/properties">Explore Properties <ArrowRight size={16}/></Link></div>
    </div>
  </section>

  return <section className="section page-section blog-page">
    <div className="blog-hero"><span className="eyebrow"><BookOpen size={15}/> MRSA PROPERTY KNOWLEDGE</span><h1>Property Guides</h1><p>Learn the basics of buying and selling property, understand important checks, and explore practical local search guidance.</p><p className="blog-tamil-title">சொத்து வாங்குதல், விற்பனை மற்றும் முக்கிய ஆவணங்கள் பற்றிய பயனுள்ள வழிகாட்டிகள்.</p></div>
    <div className="blog-toolbar"><div><h2>Latest guides</h2><p className="muted">Practical information for more informed property decisions.</p></div><Link className="text-link" to="/properties">Browse properties <ArrowRight size={16}/></Link></div>
    <div className="blog-grid">{articles.map(item => <article className="blog-card" key={item.slug}><div className="blog-card-top"><span>{item.category}</span><BookOpen size={20}/></div><h2><Link to={`/blog/${item.slug}`}>{item.title}</Link></h2><p className="blog-tamil-title">{item.tamil}</p><p>{item.excerpt}</p><div className="blog-card-footer"><span>{item.readTime}</span><Link to={`/blog/${item.slug}`}>Read guide <ArrowRight size={15}/></Link></div></article>)}</div>
    <div className="blog-bottom-cta"><div><h2>Looking for a property?</h2><p>Explore listings across Vellore and surrounding towns.</p></div><Link className="btn btn-primary" to="/properties">Find a Property <MapPin size={16}/></Link></div>
  </section>
}
