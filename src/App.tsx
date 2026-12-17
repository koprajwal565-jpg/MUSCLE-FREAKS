import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDown, ArrowRight, ArrowUpRight, BadgeCheck, Banknote, CalendarDays, Check,
  Clock3, Dumbbell, MapPin, Menu, Phone, ShieldCheck, Sparkles, Users, X,
} from 'lucide-react'
import { createClient } from '@supabase/supabase-js'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { QRCodeSVG } from 'qrcode.react'
import './App.css'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null
type Role = 'owner' | 'worker' | 'student'
type Profile = { id: string; role: Role; full_name: string; phone: string | null; student_code?: string | null }
type AuthValue = { userId: string | null; profile: Profile | null; loading: boolean; refresh: () => Promise<void>; signOut: () => Promise<void> }
const AuthContext = createContext<AuthValue | null>(null)

function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used within AuthProvider')
  return value
}

function database() {
  if (!supabase) throw new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local.')
  return supabase
}

function gymDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? ''
  return `${value('year')}-${value('month')}-${value('day')}`
}

function gymDayBounds() {
  const localStart = new Date(`${gymDate()}T00:00:00+05:30`)
  const localEnd = new Date(localStart)
  localEnd.setUTCDate(localEnd.getUTCDate() + 1)
  return { start: localStart.toISOString(), end: localEnd.toISOString() }
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = async (id: string | null) => {
    setLoading(true)
    setUserId(id)
    if (!id || !supabase) {
      setProfile(null)
      setLoading(false)
      return
    }
    const { data, error } = await supabase.from('profiles').select('id, role, full_name, phone, student_code').eq('id', id).single()
    if (error) {
      console.error('Unable to load account profile:', error.message)
      setProfile(null)
    } else {
      setProfile(data as Profile)
    }
    setLoading(false)
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    void supabase.auth.getSession().then(({ data }) => loadProfile(data.session?.user.id ?? null))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void loadProfile(session?.user.id ?? null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const value = useMemo<AuthValue>(() => ({
    userId, profile, loading,
    refresh: async () => loadProfile(userId),
    signOut: async () => {
      if (!supabase) return
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setUserId(null)
      setProfile(null)
    },
  }), [userId, profile, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

const plans = [
  { name: 'MONTHLY', price: 2500, duration: '1 month', detail: 'A focused month to build your rhythm.' },
  { name: 'SIX MONTHS', price: 9000, duration: '6 months', detail: 'Consistency that compounds over time.', featured: true },
  { name: 'YEARLY', price: 14000, duration: '12 months', detail: 'Make strength part of your everyday.' },
]

function Brand({ compact = false }: { compact?: boolean }) {
  return <Link className={`brand ${compact ? 'brand-compact' : ''}`} to="/" aria-label="Muscle Freaks home">
    <span className="brand-mark"><Dumbbell size={compact ? 17 : 20} strokeWidth={2.8} /></span>
    <span className="brand-name">MUSCLE <b>FREAKS</b></span>
  </Link>
}

function Header() {
  const [open, setOpen] = useState(false)
  const { profile } = useAuth()
  const nav = [['About', '/about'], ['Memberships', '/memberships'], ['Contact', '/contact']]
  return <header className="site-header">
    <div className="container header-inner">
      <Brand />
      <button className="mobile-menu icon-button" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'}>
        {open ? <X size={21} /> : <Menu size={21} />}
      </button>
      <nav className={`main-nav ${open ? 'nav-open' : ''}`}>
        {nav.map(([label, path]) => <NavLink key={path} to={path} onClick={() => setOpen(false)}>{label}</NavLink>)}
        <a href="/#timings" onClick={() => setOpen(false)}>Hours</a>
        <Link className="nav-login" to={profile ? '/dashboard' : '/login'} onClick={() => setOpen(false)}>
          {profile ? 'My dashboard' : 'Member login'}
        </Link>
        <Link className="button button-red nav-join" to="/memberships" onClick={() => setOpen(false)}>JOIN NOW <ArrowUpRight size={15} /></Link>
      </nav>
    </div>
  </header>
}

function Footer() {
  const settings = useGymSettings()
  const address = settings?.address || 'BB Road, Opposite to Union Bank of India, Vijayapura Cross Signal, Devanahalli Town, Bangalore Rural, Karnataka – 562110.'
  return <footer className="site-footer">
    <div className="container footer-main">
      <div><Brand /><p>Built to be stronger.<br />Be there. Get stronger.</p></div>
      <div><span className="footer-title">EXPLORE</span><Link to="/about">Our gym</Link><Link to="/memberships">Memberships</Link><Link to="/contact">Contact & directions</Link></div>
      <div><span className="footer-title">FIND US</span><p>{address}</p>{settings?.phone && <p><a href={`tel:${settings.phone}`}>{settings.phone}</a></p>}<a href="https://maps.google.com/?q=Muscle+Freaks+Gym+Devanahalli+Karnataka" target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={14} /></a></div>
    </div>
    <div className="container footer-bottom"><span>© {new Date().getFullYear()} Muscle Freaks. Built for the work.</span><span>Devanahalli · Karnataka</span></div>
  </footer>
}

function useGymSettings() {
  const [settings, setSettings] = useState<{ phone: string | null; whatsapp: string | null; opening_hours: string | null; address: string } | null>(null)
  useEffect(() => {
    if (!supabase) return
    void supabase.from('gym_settings').select('phone, whatsapp, opening_hours, address').limit(1).maybeSingle().then(({ data, error }) => {
      if (error) console.error('Unable to load public gym settings:', error.message)
      else if (data) setSettings(data as typeof settings)
    })
  }, [])
  return settings
}

function PublicLayout({ children }: { children: ReactNode }) {
  return <><Header />{children}<Footer /></>
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <span className="section-label"><i />{children}</span>
}

function PlanCards({ compact = false }: { compact?: boolean }) {
  const [availablePlans, setAvailablePlans] = useState<typeof plans | null>(supabase ? null : plans)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.from('membership_plans').select('name, price, duration_months, description').eq('is_active', true).order('duration_months').then(({ data, error: resultError }) => {
      if (!active) return
      if (resultError) {
        setError(resultError.message)
        return
      }
      setAvailablePlans((data ?? []).map((plan) => ({
        name: plan.name,
        price: Number(plan.price),
        duration: `${plan.duration_months} ${plan.duration_months === 1 ? 'month' : 'months'}`,
        detail: plan.description,
        featured: plan.name === 'SIX MONTHS',
      })))
    })
    return () => { active = false }
  }, [])

  if (error) return <ErrorBox message={`Membership pricing could not be loaded: ${error}`} />
  if (!availablePlans) return <LoadingBlock />

  return <div className={`plan-grid ${compact ? 'plan-grid-compact' : ''}`}>
    {availablePlans.map((plan, index) => <article className={`plan-card ${plan.featured ? 'plan-featured' : ''}`} key={plan.name}>
      {plan.featured && <span className="plan-tag">BEST VALUE</span>}
      <div className="plan-number">0{index + 1} / MEMBERSHIP</div>
      <h3>{plan.name}</h3>
      <p className="plan-duration">{plan.duration} access</p>
      <div className="plan-price"><span>₹</span>{plan.price.toLocaleString('en-IN')}<small> / {plan.duration.split(' ')[0]} {plan.duration.split(' ')[1] === 'month' ? 'mo' : 'months'}</small></div>
      <p className="plan-description">{plan.detail}</p>
      <Link to={`/login?next=booking&plan=${encodeURIComponent(plan.name)}`} className={`button ${plan.featured ? 'button-red' : 'button-outline'} plan-action`}>CHOOSE PLAN <ArrowRight size={15} /></Link>
    </article>)}
  </div>
}

function Home() {
  const settings = useGymSettings()
  return <PublicLayout>
    <main>
      <section className="hero">
        <div className="hero-photo" />
        <div className="hero-overlay" />
        <div className="container hero-content">
          <SectionLabel>DEVANAHALLI · BANGALORE RURAL</SectionLabel>
          <h1>BUILT TO BE<br /><span>STRONGER.</span></h1>
          <p>Your fitness journey starts here.<br />Train with purpose. Show up for yourself.</p>
          <div className="hero-actions"><Link className="button button-red" to="/memberships">JOIN THE GYM <ArrowUpRight size={16} /></Link><Link className="button button-glass" to="/about">DISCOVER MUSCLE FREAKS</Link></div>
          <div className="hero-note"><span className="hero-line" /> BE THERE. GET STRONGER.</div>
        </div>
        <a className="scroll-cue" href="#experience"><ArrowDown size={16} /> SCROLL TO EXPLORE</a>
        <div className="hero-index">01 — MUSCLE FREAKS</div>
      </section>

      <section className="intro-section section-pad" id="experience">
        <div className="container intro-grid">
          <div><SectionLabel>YOUR NEXT REP STARTS HERE</SectionLabel><h2>SHOW UP.<br /><span>GET STRONGER.</span></h2></div>
          <div className="intro-copy"><p className="lead">More than a place to train. A place to find out what you’re capable of.</p><p>At Muscle Freaks, every session is a chance to move with intention, build real strength and keep showing up. Your pace. Your progress. Your people.</p><Link className="text-link" to="/about">GET TO KNOW US <ArrowRight size={16} /></Link></div>
        </div>
      </section>

      <section className="facility-section section-pad">
        <div className="container">
          <div className="section-heading"><div><SectionLabel>THE TRAINING FLOOR</SectionLabel><h2>BUILT FOR<br />THE <span>WORK.</span></h2></div><p>Room to move. Equipment to challenge you.<br />A focused atmosphere to keep you coming back.</p></div>
          <div className="facility-grid">
            <article className="facility-card facility-large"><div className="facility-image facility-image-weights" /><div className="facility-caption"><span>01</span><b>STRENGTH TRAINING</b><ArrowUpRight size={16} /></div></article>
            <article className="facility-card"><div className="facility-image facility-image-rack" /><div className="facility-caption"><span>02</span><b>ROOM TO PROGRESS</b><ArrowUpRight size={16} /></div></article>
            <article className="facility-card"><div className="facility-image facility-image-training" /><div className="facility-caption"><span>03</span><b>FOCUSED TRAINING</b><ArrowUpRight size={16} /></div></article>
          </div>
          <Link className="text-link facility-link" to="/about">EXPLORE OUR APPROACH <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="trainer-section section-pad">
        <div className="container trainer-grid"><div className="trainer-photo" /><div className="trainer-copy"><SectionLabel>TRAIN WITH SUPPORT</SectionLabel><h2>GUIDANCE FOR<br /><span>YOUR NEXT REP.</span></h2><p>Looking for one-to-one support? Members can request a personal training session through their dashboard. The gym team confirms availability directly—no made-up trainer profiles, just a clear way to ask.</p><Link className="text-link" to="/login">REQUEST A TRAINING SESSION <ArrowRight size={16} /></Link></div></div>
      </section>

      <section className="membership-section section-pad">
        <div className="container">
          <div className="section-heading"><div><SectionLabel>MEMBERSHIPS</SectionLabel><h2>MAKE ROOM<br />FOR <span>GROWTH.</span></h2></div><p>Choose your commitment.<br />We’ll meet you on the floor.</p></div>
          <PlanCards compact />
          <p className="pricing-footnote">All memberships include access to the gym. Ask our team about training support and availability.</p>
        </div>
      </section>

      <section className="quote-band">
        <div className="quote-image" />
        <div className="container quote-inner"><SectionLabel>THE MUSCLE FREAKS WAY</SectionLabel><p>“Progress doesn’t happen<br />by accident. <span>It happens<br />when you show up.</span>”</p><Link to="/about" className="text-link">OUR PHILOSOPHY <ArrowRight size={16} /></Link></div>
      </section>

      <section id="timings" className="hours-section section-pad">
        <div className="container hours-grid">
          <div><SectionLabel>PLAN YOUR SESSION</SectionLabel><h2>YOUR TIME.<br /><span>YOUR TRAINING.</span></h2><p className="muted-copy">Opening hours are being confirmed. Check back soon or get in touch with the gym team.</p><Link to="/contact" className="text-link">CONTACT THE GYM <ArrowRight size={16} /></Link></div>
          <div className="hours-card"><div className="hours-icon"><Clock3 size={22} /></div><div><span className="footer-title">OPENING HOURS</span><h3>{settings?.opening_hours || 'Coming soon'}</h3><p>{settings?.phone ? `Call ${settings.phone} for the latest updates.` : <>We’re getting the floor ready.<br />Reach out for the latest updates.</>}</p></div><Link to="/contact" aria-label="Contact us"><ArrowUpRight size={20} /></Link></div>
        </div>
      </section>

      <section className="cta-section">
        <div className="container cta-inner"><SectionLabel>YOUR FIRST SESSION IS THE START</SectionLabel><h2>READY TO<br /><span>SHOW UP?</span></h2><div className="cta-actions"><Link className="button button-white" to="/memberships">EXPLORE MEMBERSHIPS <ArrowRight size={16} /></Link><Link className="cta-secondary" to="/contact">ASK US A QUESTION <ArrowUpRight size={15} /></Link></div></div>
      </section>
    </main>
  </PublicLayout>
}

function About() {
  return <PublicLayout><main className="subpage">
    <section className="subpage-hero about-hero"><div className="container"><SectionLabel>ABOUT MUSCLE FREAKS</SectionLabel><h1>BUILT TO BE<br /><span>STRONGER.</span></h1><p>A place for focused training, honest effort<br />and the strength you build one session at a time.</p></div></section>
    <section className="section-pad"><div className="container intro-grid"><div><SectionLabel>OUR PHILOSOPHY</SectionLabel><h2>STRENGTH IS<br /><span>BUILT DAILY.</span></h2></div><div className="intro-copy"><p className="lead">We believe showing up is a powerful thing.</p><p>Muscle Freaks is here for people who want to train with intention, build lasting habits and feel stronger in everyday life. No shortcuts. No noise. Just a supportive training environment and the space to do the work.</p><p>Whether you’re beginning your fitness journey or finding a new routine, our team is here to help you take the next step.</p></div></div></section>
    <section className="about-image-band"><div className="container about-image-copy"><SectionLabel>FIND YOUR NEXT GEAR</SectionLabel><h2>PUT IN THE WORK.<br /><span>OWN THE PROGRESS.</span></h2></div></section>
    <section className="section-pad"><div className="container"><div className="section-heading"><div><SectionLabel>TRAINING ENVIRONMENT</SectionLabel><h2>MADE FOR<br /><span>MOVEMENT.</span></h2></div><p>Strength equipment and space to work at your pace.<br />Get in touch to ask about current facilities.</p></div><div className="about-values"><article><Dumbbell /><h3>TRAIN WITH INTENTION</h3><p>Build a routine around your goals and keep the fundamentals close.</p></article><article><Users /><h3>FIND YOUR PEOPLE</h3><p>A welcoming gym environment where every effort counts.</p></article><article><Sparkles /><h3>KEEP PROGRESSING</h3><p>Celebrate the small wins that add up to meaningful change.</p></article></div></div></section>
  </main></PublicLayout>
}

function Memberships() {
  return <PublicLayout><main className="subpage">
    <section className="subpage-hero membership-hero"><div className="container"><SectionLabel>MEMBERSHIPS</SectionLabel><h1>COMMIT TO<br /><span>YOURSELF.</span></h1><p>Choose a plan that fits your next chapter.<br />Every strong habit starts with one session.</p></div></section>
    <section className="membership-section section-pad"><div className="container"><div className="section-heading"><div><SectionLabel>STRAIGHTFORWARD PRICING</SectionLabel><h2>CHOOSE YOUR<br /><span>COMMITMENT.</span></h2></div><p>Three ways to get started.<br />One place to keep moving forward.</p></div><PlanCards /><p className="pricing-footnote">Membership requests are confirmed by the gym team. Your membership starts on your selected date once approved.</p></div></section>
    <section className="faq-strip"><div className="container faq-inner"><div><SectionLabel>HAVE A QUESTION?</SectionLabel><h2>LET’S TALK<br /><span>TRAINING.</span></h2></div><Link to="/contact" className="button button-red">CONTACT OUR TEAM <ArrowRight size={15} /></Link></div></section>
  </main></PublicLayout>
}

function Contact() {
  const settings = useGymSettings()
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formElement = event.currentTarget
    setError(''); setStatus('')
    const form = new FormData(formElement)
    setBusy(true)
    try {
      const { error: insertError } = await database().from('contact_messages').insert({
        name: String(form.get('name')), email: String(form.get('email')), message: String(form.get('message')),
      })
      if (insertError) throw insertError
      formElement.reset()
      setStatus('Thanks for reaching out. Your message has been sent to the gym team.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not send your message. Please try again.')
    } finally { setBusy(false) }
  }
  const address = settings?.address || 'BB Road, Opposite to Union Bank of India, Vijayapura Cross Signal, Devanahalli Town, Bangalore Rural District, Karnataka – 562110.'
  return <PublicLayout><main className="subpage">
    <section className="subpage-hero contact-hero"><div className="container"><SectionLabel>GET IN TOUCH</SectionLabel><h1>LET’S GET<br /><span>YOU MOVING.</span></h1><p>Questions about memberships or getting started?<br />We’d be glad to hear from you.</p></div></section>
    <section className="section-pad"><div className="container contact-grid">
      <div className="contact-details"><SectionLabel>VISIT THE GYM</SectionLabel><h2>COME FIND<br /><span>YOUR FLOOR.</span></h2><div className="contact-detail"><MapPin /><div><b>ADDRESS</b><p>{address}</p></div></div><div className="contact-detail"><Clock3 /><div><b>OPENING HOURS</b><p>{settings?.opening_hours || 'Hours are being confirmed. Contact us for the latest information.'}</p></div></div>{settings?.phone && <div className="contact-detail"><Phone /><div><b>PHONE</b><p><a href={`tel:${settings.phone}`}>{settings.phone}</a></p></div></div>}<div className="contact-buttons"><a className="button button-outline" href="https://maps.google.com/?q=Muscle+Freaks+Gym+Devanahalli+Karnataka" target="_blank" rel="noreferrer">GET DIRECTIONS <ArrowUpRight size={15} /></a>{settings?.whatsapp && <a className="button button-outline" href={`https://wa.me/${settings.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WHATSAPP <ArrowUpRight size={15} /></a>}</div></div>
      <form className="contact-form" onSubmit={submit}><SectionLabel>DROP US A MESSAGE</SectionLabel><h3>We’ll get back to you.</h3><label>Your name<input name="name" required maxLength={100} placeholder="Name" /></label><label>Email address<input name="email" type="email" required maxLength={254} placeholder="you@example.com" /></label><label>How can we help?<textarea name="message" rows={4} required maxLength={2000} placeholder="Tell us what you’d like to know..." /></label><button className="button button-red" disabled={busy}>{busy ? 'SENDING…' : 'SEND MESSAGE'} <ArrowRight size={15} /></button>{status && <p className="success-message">{status}</p>}{error && <p className="error-message">{error}</p>}</form>
    </div></section>
  </main></PublicLayout>
}

function AuthPage({ register = false }: { register?: boolean }) {
  const [role, setRole] = useState<Role>('student')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const emailInput = useRef<HTMLInputElement>(null)
  const { userId } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const bookingPlan = params.get('plan')
  const dashboardPath = params.get('next') === 'booking'
    ? `/dashboard?section=book-membership${bookingPlan ? `&plan=${encodeURIComponent(bookingPlan)}` : ''}`
    : '/dashboard'
  if (userId) return <Navigate to={dashboardPath} replace />
  const requestPasswordReset = async () => {
    setError(''); setNotice('')
    const email = emailInput.current?.value.trim() ?? ''
    if (!z.string().email().safeParse(email).success) {
      setError('Enter a valid email address first.')
      return
    }
    setBusy(true)
    try {
      const { error: resetError } = await database().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (resetError) throw resetError
      setNotice('If an account exists for that email, a password reset link has been sent.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not request a password reset.')
    } finally { setBusy(false) }
  }
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true); setError(''); setNotice('')
    try {
      const client = database()
      const email = String(form.get('email')).trim()
      const password = String(form.get('password'))
      if (register) {
        const { data, error: signUpError } = await client.auth.signUp({
          email, password,
          options: { data: { full_name: String(form.get('full_name')).trim(), phone: String(form.get('phone') ?? '').trim() } },
        })
        if (signUpError) throw signUpError
        if (data.session) navigate('/dashboard')
        else setNotice('Account created. Check your email to confirm your address, then sign in.')
      } else {
        const { data, error: signInError } = await client.auth.signInWithPassword({ email, password })
        if (signInError) throw signInError
        const { data: account, error: profileError } = await client.from('profiles').select('role').eq('id', data.user.id).single()
        if (profileError) throw profileError
        if (account.role !== role) {
          await client.auth.signOut()
          throw new Error(`This account is registered as ${account.role}. Choose the matching login to continue.`)
        }
        navigate(dashboardPath)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not complete your request.')
    } finally { setBusy(false) }
  }
  return <div className="auth-page">
    <div className="auth-brand"><Brand /></div>
    <div className="auth-photo" />
    <div className="auth-form-wrap">
      <Link className="back-link" to="/">← BACK TO MUSCLE FREAKS</Link>
      <div className="auth-panel"><SectionLabel>YOUR NEXT SESSION STARTS HERE</SectionLabel><h1>{register ? <>CREATE YOUR<br /><span>MEMBER ACCOUNT.</span></> : <>WELCOME<br /><span>BACK.</span></>}</h1><p className="auth-intro">{register ? 'Join the Muscle Freaks community and get started.' : 'Sign in to your Muscle Freaks account.'}</p>
        {!register && <div className="role-selector" aria-label="Choose account type">{(['student', 'worker', 'owner'] as Role[]).map((value) => <button type="button" className={role === value ? 'role-active' : ''} onClick={() => setRole(value)} key={value}>{value === 'student' ? 'MEMBER' : value.toUpperCase()}</button>)}</div>}
        {register && <p className="role-note"><ShieldCheck size={16} /> New registrations create student accounts only.</p>}
        <form onSubmit={submit} className="auth-form">
          {register && <label>Full name<input name="full_name" required maxLength={100} autoComplete="name" placeholder="Your name" /></label>}
          <label>Email address<input ref={register ? undefined : emailInput} name="email" type="email" required autoComplete="email" placeholder="you@example.com" /></label>
          {register && <label>Phone number <span className="optional">(optional)</span><input name="phone" type="tel" maxLength={30} autoComplete="tel" placeholder="+91" /></label>}
          <label>Password<input name="password" type="password" minLength={8} required autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 8 characters' : 'Your password'} /></label>
          <button className="button button-red auth-submit" disabled={busy}>{busy ? 'PLEASE WAIT…' : register ? 'CREATE ACCOUNT' : 'SIGN IN'} <ArrowRight size={16} /></button>
          {error && <p className="error-message">{error}</p>}{notice && <p className="success-message">{notice}</p>}
        </form>
        {!register && <button type="button" className="text-action" disabled={busy} onClick={() => void requestPasswordReset()}>Forgot password?</button>}
        <p className="auth-switch">{register ? 'Already a member?' : 'New to Muscle Freaks?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create a member account'}</Link></p>
        {!register && role !== 'student' && <p className="auth-footnote">Staff accounts are issued by an authorized gym owner.</p>}
      </div>
    </div>
  </div>
}

function PasswordResetPage() {
  const { userId, loading } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(''); setNotice(''); setBusy(true)
    const password = String(new FormData(event.currentTarget).get('password'))
    try {
      const { error: updateError } = await database().auth.updateUser({ password })
      if (updateError) throw updateError
      setNotice('Password updated. Taking you to your dashboard…')
      navigate('/dashboard', { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not update your password.')
    } finally { setBusy(false) }
  }

  if (loading) return <div className="screen-loading"><Dumbbell className="spin" /> Checking your reset link…</div>
  return <div className="auth-page">
    <div className="auth-brand"><Brand /></div>
    <div className="auth-photo" />
    <div className="auth-form-wrap">
      <Link className="back-link" to="/login">← BACK TO SIGN IN</Link>
      <div className="auth-panel"><SectionLabel>SECURE YOUR ACCOUNT</SectionLabel><h1>SET A NEW<br /><span>PASSWORD.</span></h1>
        {!userId
          ? <><p className="auth-intro">This reset link is invalid or has expired. Request a new link to continue.</p><Link className="button button-red auth-submit" to="/login">REQUEST A NEW LINK <ArrowRight size={16} /></Link></>
          : <form onSubmit={submit} className="auth-form"><label>New password<input name="password" type="password" minLength={8} required autoComplete="new-password" placeholder="At least 8 characters" /></label><button className="button button-red auth-submit" disabled={busy}>{busy ? 'UPDATING…' : 'UPDATE PASSWORD'} <ArrowRight size={16} /></button>{error && <p className="error-message">{error}</p>}{notice && <p className="success-message">{notice}</p>}</form>}
      </div>
    </div>
  </div>
}

function Protected({ children }: { children: ReactNode }) {
  const { loading, userId, profile } = useAuth()
  if (loading) return <div className="screen-loading"><Dumbbell className="spin" /> Loading your account…</div>
  if (!userId) return <Navigate to="/login" replace />
  if (!profile) return <div className="screen-loading">Your account profile is not available. Contact the gym owner.</div>
  return <>{children}</>
}

const ownerLinks = ['Overview', 'Students', 'Workers', 'Tasks', 'Memberships', 'Bookings', 'Trainer bookings', 'Payments', 'Attendance', 'Revenue reports', 'Announcements', 'Feedback', 'Contact messages', 'Gym settings']
const workerLinks = ['Dashboard', 'Students', 'Attendance', 'Bookings', 'Workout plans', 'Tasks', 'Profile']
const studentLinks = ['Overview', 'My membership', 'Book membership', 'Attendance', 'Workout plans', 'Trainer booking', 'Payments & receipts', 'Announcements', 'Feedback', 'My profile']

function Dashboard() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const links = profile?.role === 'owner' ? ownerLinks : profile?.role === 'worker' ? workerLinks : studentLinks
  const query = new URLSearchParams(location.search)
  const querySection = query.get('section')
  const initialSection = querySection === 'book-membership'
    ? 'Book membership'
    : links.includes(querySection ?? '') ? querySection! : links[0]
  const [section, setSection] = useState(initialSection)
  const [menuOpen, setMenuOpen] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  useEffect(() => {
    if (querySection === 'book-membership') setSection('Book membership')
    else if (querySection && links.includes(querySection)) setSection(querySection)
  }, [querySection, links])
  const chooseSection = (value: string) => {
    setSection(value)
    setMenuOpen(false)
    navigate('/dashboard', { replace: true })
  }
  if (!profile) return null
  const logout = async () => {
    try { await signOut(); navigate('/') } catch (error) { setSignOutError(error instanceof Error ? error.message : 'Could not sign out.') }
  }
  return <div className="dashboard-shell">
    <aside className={`dashboard-sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><Brand compact /><span className="portal-label">TRAINING PORTAL</span></div>
      <div className="sidebar-account"><div className="avatar">{profile.full_name.slice(0, 1).toUpperCase()}</div><div><b>{profile.full_name}</b><span>{profile.role.toUpperCase()}</span></div></div>
      <div className="sidebar-section-label">MENU</div>
      <nav className="dashboard-nav">{links.map((item, index) => <button className={section === item ? 'dashboard-nav-active' : ''} key={item} onClick={() => chooseSection(item)}>{index < 2 ? <span className="nav-dot">{String(index + 1).padStart(2, '0')}</span> : <span className="nav-dot">—</span>}{item}</button>)}</nav>
      <div className="sidebar-bottom"><Link to="/" className="back-to-site">← Back to website</Link><button className="logout-button" onClick={logout}>Sign out <ArrowUpRight size={14} /></button>{signOutError && <p className="error-message">{signOutError}</p>}</div>
    </aside>
    <main className="dashboard-main">
      <header className="dashboard-topbar"><button className="icon-button dash-menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle dashboard menu">{menuOpen ? <X /> : <Menu />}</button><div className="dash-breadcrumb">MUSCLE FREAKS <span>/</span> {section.toUpperCase()}</div><div className="dash-top-right"><span className="status-live"><i /> ACCOUNT ACTIVE</span><div className="dash-mini-avatar">{profile.full_name.slice(0, 1).toUpperCase()}</div></div></header>
      <div className="dashboard-content"><SectionLabel>{profile.role.toUpperCase()} PORTAL</SectionLabel><h1 className="dashboard-title">{section}<span>.</span></h1><p className="dashboard-greeting">{profile.role === 'student' ? `Welcome back, ${profile.full_name.split(' ')[0]}. Keep showing up.` : `Good to see you, ${profile.full_name.split(' ')[0]}.`}</p>
        {profile.role === 'owner' && <OwnerSection section={section} />}
        {profile.role === 'worker' && <WorkerSection section={section} profile={profile} />}
        {profile.role === 'student' && <StudentSection section={section} profile={profile} />}
      </div>
    </main>
  </div>
}

function OwnerSection({ section }: { section: string }) {
  if (section === 'Overview') return <OwnerOverview />
  if (section === 'Bookings' || section === 'Memberships') return <BookingManager />
  if (section === 'Trainer bookings') return <TrainerBookingManager />
  if (section === 'Students') return <OwnerStudents />
  if (section === 'Workers') return <WorkerManager />
  if (section === 'Tasks') return <TaskManager />
  if (section === 'Payments') return <OwnerPayments />
  if (section === 'Attendance') return <AttendanceList />
  if (section === 'Announcements') return <AnnouncementManager />
  if (section === 'Feedback') return <OwnerFeedback />
  if (section === 'Contact messages') return <ContactMessages />
  if (section === 'Gym settings') return <GymSettings />
  if (section === 'Revenue reports') return <RevenueReport />
  return <OwnerOverview />
}

function OwnerOverview() {
  const [stats, setStats] = useState<{ students: number; active: number; expired: number; pending: number; attendance: number; revenue: number } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const db = database()
        const today = gymDate()
        const dayBounds = gymDayBounds()
        const [students, memberships, expired, bookings, attendance, payments] = await Promise.all([
          db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
          db.from('memberships').select('id', { count: 'exact', head: true }).eq('status', 'active').lte('start_date', today).gte('expiry_date', today),
          db.from('memberships').select('id', { count: 'exact', head: true }).in('status', ['active', 'expired']).lt('expiry_date', today),
          db.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
          db.from('attendance').select('id', { count: 'exact', head: true }).gte('checked_in_at', dayBounds.start).lt('checked_in_at', dayBounds.end),
          db.from('payments').select('amount').eq('status', 'paid'),
        ])
        for (const result of [students, memberships, expired, bookings, attendance, payments]) if (result.error) throw result.error
        if (active) setStats({ students: students.count ?? 0, active: memberships.count ?? 0, expired: expired.count ?? 0, pending: bookings.count ?? 0, attendance: attendance.count ?? 0, revenue: (payments.data ?? []).reduce((sum, payment) => sum + Number(payment.amount), 0) })
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Could not load dashboard data.') }
    })()
    return () => { active = false }
  }, [])
  if (error) return <ErrorBox message={error} />
  if (!stats) return <LoadingBlock />
  const cards = [
    { label: 'REGISTERED STUDENTS', value: stats.students.toLocaleString(), icon: Users },
    { label: 'ACTIVE MEMBERSHIPS', value: stats.active.toLocaleString(), icon: BadgeCheck },
    { label: 'EXPIRED MEMBERSHIPS', value: stats.expired.toLocaleString(), icon: CalendarDays },
    { label: 'PENDING BOOKINGS', value: stats.pending.toLocaleString(), icon: CalendarDays },
    { label: "TODAY'S CHECK-INS", value: stats.attendance.toLocaleString(), icon: Check },
  ]
  return <><div className="stats-grid">{cards.map(({ label, value, icon: Icon }) => <article className="stat-card" key={label}><div className="stat-card-top"><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><span className="stat-caption">Live database total</span></article>)}</div><div className="dashboard-lower-grid"><article className="dash-panel"><div className="panel-heading"><div><SectionLabel>COLLECTED PAYMENTS</SectionLabel><h3>Revenue to date</h3></div><Banknote size={19} /></div><strong className="revenue-value">₹{stats.revenue.toLocaleString('en-IN')}</strong><p>Only payments marked paid are included.</p></article><article className="dash-panel"><div className="panel-heading"><div><SectionLabel>QUICK ACTION</SectionLabel><h3>Keep the floor moving</h3></div><ArrowUpRight size={19} /></div><p>Review membership requests, update your gym details and share important updates with members.</p><div className="quick-action-links"><a href="#bookings">Bookings are under Memberships <ArrowRight size={14} /></a></div></article></div><p className="data-note"><ShieldCheck size={15} /> Dashboard totals are fetched from your Supabase records.</p></>
}

function BookingManager() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const reload = async () => {
    setLoading(true); setError('')
    const { data, error: loadError } = await database().from('bookings').select('id, status, start_date, created_at, details, profiles(full_name, email), membership_plans(name, price, duration_months)').order('created_at', { ascending: false }).limit(100)
    if (loadError) setError(loadError.message)
    else setRows((data ?? []) as unknown as Record<string, unknown>[])
    setLoading(false)
  }
  useEffect(() => { void reload() }, [])
  const decide = async (id: string, decision: 'confirmed' | 'rejected') => {
    setError(''); setMessage('')
    const { error: updateError } = await database().rpc('review_membership_booking', { p_booking_id: id, p_decision: decision })
    if (updateError) setError(updateError.message)
    else { setMessage(`Booking ${decision}.`); await reload() }
  }
  if (loading) return <LoadingBlock />
  return <><div className="table-toolbar"><div><SectionLabel>MEMBERSHIP REQUESTS</SectionLabel><p>{rows.length} recent bookings</p></div><button className="button button-small button-outline" onClick={() => void reload()}>REFRESH</button></div>{error && <ErrorBox message={error} />}{message && <p className="success-message">{message}</p>}<div className="table-wrap"><table><thead><tr><th>MEMBER</th><th>PLAN</th><th>START DATE</th><th>STATUS</th><th>ACTION</th></tr></thead><tbody>{rows.map((row) => {
    const member = row.profiles as { full_name?: string; email?: string } | null
    const plan = row.membership_plans as { name?: string; price?: number } | null
    return <tr key={String(row.id)}><td><b>{member?.full_name ?? 'Member'}</b><small>{(row.details as { email?: string } | null)?.email ?? member?.email ?? '—'}</small></td><td>{plan?.name ?? 'Membership'}<small>₹{Number(plan?.price ?? 0).toLocaleString('en-IN')}</small></td><td>{String(row.start_date)}</td><td><span className={`status-badge status-${String(row.status)}`}>{String(row.status)}</span></td><td>{row.status === 'pending' ? <div className="table-actions"><button onClick={() => void decide(String(row.id), 'confirmed')} title="Confirm paid booking"><Check size={16} /></button><button onClick={() => void decide(String(row.id), 'rejected')} title="Reject booking"><X size={16} /></button></div> : '—'}</td></tr>
  })}</tbody></table>{rows.length === 0 && <EmptyState title="No membership requests yet" text="New member requests will appear here." />}</div></>
}

function TrainerBookingManager() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const load = async () => {
    const { data, error: resultError } = await database().from('trainer_bookings').select('id, requested_at, status, notes, profiles(full_name, student_code)').order('requested_at').limit(200)
    if (resultError) setError(resultError.message)
    else setRows((data ?? []) as unknown as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [])
  const update = async (id: string, status: 'confirmed' | 'rejected') => {
    const { error: updateError } = await database().from('trainer_bookings').update({ status }).eq('id', id)
    if (updateError) setError(updateError.message)
    else await load()
  }
  return <><div className="table-toolbar"><div><SectionLabel>PERSONAL TRAINING REQUESTS</SectionLabel><p>Confirm a requested time or let the member know it is unavailable.</p></div></div>{error && <ErrorBox message={error} />}<DataTable rows={rows.map((row) => ({ id: row.id, full_name: (row.profiles as { full_name?: string })?.full_name, student_code: (row.profiles as { student_code?: string })?.student_code, requested_at: new Date(String(row.requested_at)).toLocaleString('en-IN'), notes: row.notes, status: row.status }))} columns={['full_name', 'student_code', 'requested_at', 'notes', 'status']} labels={['STUDENT', 'MEMBER ID', 'REQUESTED TIME', 'NOTES', 'STATUS']} actions={(row) => row.status === 'pending' ? <div className="table-actions"><button title="Confirm trainer booking" onClick={() => void update(String(row.id), 'confirmed')}><Check size={16} /></button><button title="Reject trainer booking" onClick={() => void update(String(row.id), 'rejected')}><X size={16} /></button></div> : '—'} /></>
}

function OwnerStudents() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null)
  useEffect(() => { void database().from('profiles').select('id, full_name, email, phone, student_code, is_active, created_at').eq('role', 'student').order('created_at', { ascending: false }).limit(200).then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as Record<string, unknown>[]) }) }, [])
  const filtered = rows.filter((row) => `${row.full_name} ${row.email} ${row.student_code}`.toLowerCase().includes(search.toLowerCase()))
  const inviteStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      const { error: inviteError } = await database().functions.invoke('create-student', { body: {
        full_name: String(form.get('full_name')).trim(),
        email: String(form.get('email')).trim(),
        phone: String(form.get('phone')).trim(),
      } })
      if (inviteError) throw inviteError
      setNotice('Student invitation sent. They can set their password from the email invitation.')
      formElement.reset()
      const { data, error: loadError } = await database().from('profiles').select('id, full_name, email, phone, student_code, is_active, created_at').eq('role', 'student').order('created_at', { ascending: false }).limit(200)
      if (loadError) setError(loadError.message)
      else setRows((data ?? []) as Record<string, unknown>[])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not invite student.')
    }
  }
  const saveStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    if (!editing) return
    const form = new FormData(event.currentTarget)
    const fullName = String(form.get('full_name')).trim()
    const phone = String(form.get('phone')).trim() || null
    const { data, error: updateError } = await database().from('profiles').update({ full_name: fullName, phone }).eq('id', String(editing.id)).eq('role', 'student').select('id, full_name, phone').maybeSingle()
    if (updateError) setError(updateError.message)
    else if (!data) setError('Student was not found or could not be updated.')
    else {
      setRows((current) => current.map((row) => row.id === data.id ? { ...row, full_name: data.full_name, phone: data.phone } : row))
      setEditing(null)
      setNotice('Student details updated.')
    }
  }
  const deactivate = async (id: string) => {
    const { error: resultError } = await database().from('profiles').update({ is_active: false }).eq('id', id)
    if (resultError) setError(resultError.message)
    else {
      setRows((current) => current.map((row) => row.id === id ? { ...row, is_active: false } : row))
      setNotice('Student account deactivated.')
    }
  }
  return <><form className="inline-create-form" onSubmit={inviteStudent}><div><SectionLabel>ADD A STUDENT</SectionLabel><h3>Invite a member</h3></div><input name="full_name" required maxLength={100} placeholder="Student name" /><input name="email" type="email" required maxLength={254} placeholder="Student email" /><input name="phone" type="tel" maxLength={30} placeholder="Phone (optional)" /><button className="button button-red button-small">SEND INVITE</button></form>
    {editing && <form className="announcement-form" onSubmit={saveStudent}><SectionLabel>EDIT STUDENT DETAILS</SectionLabel><div className="settings-fields"><label>Full name<input name="full_name" required maxLength={100} defaultValue={String(editing.full_name ?? '')} /></label><label>Phone<input name="phone" maxLength={30} defaultValue={String(editing.phone ?? '')} /></label></div><button className="button button-red button-small">SAVE STUDENT</button> <button type="button" className="button button-outline button-small" onClick={() => setEditing(null)}>CANCEL</button></form>}
    <div className="table-toolbar"><div><SectionLabel>STUDENT DIRECTORY</SectionLabel><p>Student details and account status</p></div><input className="search-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search students" /></div>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<DataTable rows={filtered} columns={['full_name', 'student_code', 'email', 'phone', 'is_active']} labels={['NAME', 'MEMBER ID', 'EMAIL', 'PHONE', 'STATUS']} actions={(row) => row.is_active ? <><button className="text-action" onClick={() => setEditing(row)}>Edit</button><button className="text-action" onClick={() => void deactivate(String(row.id))}>Deactivate</button></> : <span className="status-badge status-rejected">Inactive</span>} /></>
}

function WorkerManager() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [students, setStudents] = useState<{ id: string; full_name: string; student_code: string | null }[]>([])
  const [assignments, setAssignments] = useState<Record<string, unknown>[]>([])
  const [workerId, setWorkerId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingWorker, setEditingWorker] = useState<Record<string, unknown> | null>(null)
  const { profile } = useAuth()
  const load = async () => {
    const [workerResult, studentResult, assignmentResult] = await Promise.all([
      database().from('workers').select('user_id, responsibilities, is_active, profiles(full_name, email)').order('created_at', { ascending: false }),
      database().from('profiles').select('id, full_name, student_code').eq('role', 'student').eq('is_active', true).order('full_name'),
      database().from('worker_assignments').select('id, worker_id, student_id'),
    ])
    if (workerResult.error) setError(workerResult.error.message)
    else {
      const loadedWorkers = (workerResult.data ?? []) as unknown as Record<string, unknown>[]
      setRows(loadedWorkers)
      if (!workerId && loadedWorkers[0]) setWorkerId(String(loadedWorkers[0].user_id))
    }
    if (studentResult.error) setError(studentResult.error.message)
    else {
      const loadedStudents = (studentResult.data ?? []) as { id: string; full_name: string; student_code: string | null }[]
      setStudents(loadedStudents)
      if (!studentId && loadedStudents[0]) setStudentId(loadedStudents[0].id)
    }
    if (assignmentResult.error) setError(assignmentResult.error.message)
    else setAssignments((assignmentResult.data ?? []) as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [])
  const addWorker = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      const { error: invokeError } = await database().functions.invoke('create-worker', { body: { full_name: String(form.get('full_name')).trim(), email: String(form.get('email')).trim(), responsibilities: String(form.get('responsibilities')).trim() } })
      if (invokeError) throw invokeError
      setNotice('Worker invitation sent. They can set their password from the email invitation.')
      formElement.reset()
      await load()
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not invite worker.') }
  }
  const assignStudent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    if (!profile || !workerId || !studentId) return
    const { error: assignmentError } = await database().from('worker_assignments').insert({ worker_id: workerId, student_id: studentId, assigned_by: profile.id })
    if (assignmentError) setError(assignmentError.message)
    else { setNotice('Student assigned to worker.'); await load() }
  }
  const deactivateWorker = async (userId: string) => {
    setError(''); setNotice('')
    const { error: workerError } = await database().from('workers').update({ is_active: false }).eq('user_id', userId)
    if (workerError) { setError(workerError.message); return }
    const { error: profileError } = await database().from('profiles').update({ is_active: false }).eq('id', userId)
    if (profileError) setError(profileError.message)
    else { setNotice('Worker access deactivated.'); await load() }
  }
  const saveWorker = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    if (!editingWorker) return
    const form = new FormData(event.currentTarget)
    const fullName = String(form.get('full_name')).trim()
    const responsibilities = String(form.get('responsibilities')).trim()
    const { error: updateError } = await database().rpc('update_worker_details', {
      p_worker_id: String(editingWorker.user_id),
      p_full_name: fullName,
      p_responsibilities: responsibilities,
    })
    if (updateError) setError(updateError.message)
    else {
      setRows((current) => current.map((row) => row.user_id === editingWorker.user_id
        ? { ...row, responsibilities, profiles: { ...(row.profiles as object ?? {}), full_name: fullName } }
        : row))
      setEditingWorker(null)
      setNotice('Worker details updated.')
    }
  }
  const workerName = (id: unknown) => {
    const row = rows.find((item) => item.user_id === id)
    return String((row?.profiles as { full_name?: string })?.full_name ?? 'Worker')
  }
  const studentName = (id: unknown) => {
    const row = students.find((item) => item.id === id)
    return `${row?.full_name ?? 'Student'}${row?.student_code ? ` · ${row.student_code}` : ''}`
  }
  return <><form className="inline-create-form" onSubmit={addWorker}><div><SectionLabel>AUTHORIZE A TEAM MEMBER</SectionLabel><h3>Invite a worker</h3></div><input name="full_name" required maxLength={100} placeholder="Worker full name" /><input name="email" type="email" required placeholder="Worker email" /><input name="responsibilities" required maxLength={300} placeholder="Responsibilities" /><button className="button button-red button-small">SEND INVITE</button></form><form className="assignment-form" onSubmit={assignStudent}><div><SectionLabel>WORKER ASSIGNMENTS</SectionLabel><h3>Connect a trainer and student</h3></div><select value={workerId} onChange={(event) => setWorkerId(event.target.value)} required><option value="">Select worker</option>{rows.filter((row) => row.is_active).map((row) => <option key={String(row.user_id)} value={String(row.user_id)}>{workerName(row.user_id)}</option>)}</select><select value={studentId} onChange={(event) => setStudentId(event.target.value)} required><option value="">Select student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.full_name} · {student.student_code}</option>)}</select><button className="button button-outline button-small" disabled={!rows.some((row) => row.is_active) || !students.length}>ASSIGN STUDENT</button></form>
    {editingWorker && <form className="announcement-form" onSubmit={saveWorker}><SectionLabel>EDIT WORKER DETAILS</SectionLabel><div className="settings-fields"><label>Full name<input name="full_name" required maxLength={100} defaultValue={String((editingWorker.profiles as { full_name?: string })?.full_name ?? '')} /></label><label>Responsibilities<input name="responsibilities" required maxLength={300} defaultValue={String(editingWorker.responsibilities ?? '')} /></label></div><button className="button button-red button-small">SAVE WORKER</button> <button type="button" className="button button-outline button-small" onClick={() => setEditingWorker(null)}>CANCEL</button></form>}
    {error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<DataTable rows={rows.map((row) => ({ ...(row.profiles as object ?? {}), responsibilities: row.responsibilities, is_active: row.is_active, user_id: row.user_id }))} columns={['full_name', 'email', 'responsibilities', 'is_active']} labels={['NAME', 'EMAIL', 'RESPONSIBILITIES', 'STATUS']} actions={(row) => row.is_active ? <><button className="text-action" onClick={() => { const original = rows.find((item) => item.user_id === row.user_id); if (original) setEditingWorker(original) }}>Edit</button><button className="text-action" onClick={() => void deactivateWorker(String(row.user_id))}>Deactivate</button></> : <span className="status-badge status-rejected">Inactive</span>} /><div className="assignment-list"><SectionLabel>ACTIVE ASSIGNMENTS</SectionLabel>{assignments.length ? assignments.map((assignment) => <div key={String(assignment.id)}>{workerName(assignment.worker_id)} <span>→</span> {studentName(assignment.student_id)}</div>) : <p>No student assignments yet.</p>}</div></>
}

function OwnerPayments() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const load = async () => {
    const { data, error: resultError } = await database().from('payments').select('id, amount, method, status, transaction_reference, created_at, profiles(full_name, email)').order('created_at', { ascending: false }).limit(200)
    if (resultError) setError(resultError.message); else setRows((data ?? []) as unknown as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [])
  const markPaid = async (id: string) => {
    setError('')
    const reference = window.prompt('Enter the verified cash/UPI reference, or leave blank for cash at reception.')
    if (reference === null) return
    const { error: updateError } = await database().rpc('verify_payment', { p_payment_id: id, p_reference: reference })
    if (updateError) setError(updateError.message)
    else await load()
  }
  const recordRefund = async (id: string) => {
    if (!window.confirm('Only continue after the refund has been completed outside this prototype. Record this payment as refunded?')) return
    const reference = window.prompt('Enter the refund transaction reference, or leave blank if unavailable.')
    if (reference === null) return
    const { error: refundError } = await database().rpc('record_payment_refund', { p_payment_id: id, p_reference: reference })
    if (refundError) setError(refundError.message)
    else await load()
  }
  const displayRows = rows.map((row) => ({ ...(row.profiles as object ?? {}), id: row.id, amount: `₹${Number(row.amount).toLocaleString('en-IN')}`, method: row.method, status: row.status, transaction_reference: row.transaction_reference, created_at: new Date(String(row.created_at)).toLocaleDateString('en-IN') }))
  return <><div className="table-toolbar"><div><SectionLabel>PAYMENT RECORDS</SectionLabel><p>Demo submissions and reception payments only count as collected after owner verification.</p></div></div>{error && <ErrorBox message={error} />}<DataTable rows={displayRows} columns={['full_name', 'amount', 'method', 'status', 'transaction_reference', 'created_at']} labels={['MEMBER', 'AMOUNT', 'METHOD', 'STATUS', 'REFERENCE', 'DATE']} actions={(row) => row.status === 'pending' ? <button className="text-action" onClick={() => void markPaid(String(row.id))}>Verify payment</button> : row.status === 'paid' ? <button className="text-action" onClick={() => void recordRefund(String(row.id))}>Record refund</button> : '—'} /></>
}

function AttendanceList() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void database().from('attendance').select('id, checked_in_at, method, profiles(full_name, student_code)').order('checked_in_at', { ascending: false }).limit(200).then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as unknown as Record<string, unknown>[]) }) }, [])
  return <>{error && <ErrorBox message={error} />}<DataTable rows={rows.map((row) => ({ ...(row.profiles as object ?? {}), checked_in_at: new Date(String(row.checked_in_at)).toLocaleString('en-IN'), method: row.method }))} columns={['full_name', 'student_code', 'checked_in_at', 'method']} labels={['MEMBER', 'MEMBER ID', 'CHECK-IN', 'METHOD']} /></>
}

function AnnouncementManager() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = async () => {
    const { data, error: resultError } = await database().from('announcements').select('id, title, body, published_at, is_published').order('created_at', { ascending: false })
    if (resultError) setError(resultError.message); else setRows((data ?? []) as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [])
  const publish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const { error: resultError } = await database().from('announcements').insert({ title: String(form.get('title')), body: String(form.get('body')), is_published: true })
    if (resultError) setError(resultError.message)
    else { setNotice('Announcement published.'); formElement.reset(); await load() }
  }
  return <><form className="announcement-form" onSubmit={publish}><SectionLabel>SHARE A GYM UPDATE</SectionLabel><input name="title" required maxLength={120} placeholder="Announcement title" /><textarea name="body" required maxLength={3000} rows={3} placeholder="Write an update for members and staff..." /><button className="button button-red button-small">PUBLISH ANNOUNCEMENT <ArrowRight size={14} /></button></form>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>{String(row.title)}</h3><span className={`status-badge ${row.is_published ? 'status-confirmed' : 'status-pending'}`}>{row.is_published ? 'Published' : 'Draft'}</span></div><p>{String(row.body)}</p><small>{row.published_at ? new Date(String(row.published_at)).toLocaleDateString('en-IN') : 'Draft'}</small></article>)}</div></>
}

function OwnerFeedback() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    void database().from('feedback').select('id, rating, message, created_at, profiles(full_name, student_code)').order('created_at', { ascending: false }).limit(200)
      .then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as unknown as Record<string, unknown>[]) })
  }, [])
  return <>{error && <ErrorBox message={error} />}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><div><SectionLabel>{(row.profiles as { full_name?: string })?.full_name ?? 'Member'} · {(row.profiles as { student_code?: string })?.student_code ?? ''}</SectionLabel><h3>{row.rating ? `${String(row.rating)} / 5 feedback` : 'Member feedback'}</h3></div><span>{new Date(String(row.created_at)).toLocaleDateString('en-IN')}</span></div><p>{String(row.message)}</p></article>)}{rows.length === 0 && <EmptyState title="No member feedback yet" text="Student feedback will be listed here." />}</div></>
}

function ContactMessages() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    void database().from('contact_messages').select('id, name, email, message, created_at').order('created_at', { ascending: false }).limit(200)
      .then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as Record<string, unknown>[]) })
  }, [])
  return <>{error && <ErrorBox message={error} />}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><div><SectionLabel>{String(row.email)}</SectionLabel><h3>{String(row.name)}</h3></div><span>{new Date(String(row.created_at)).toLocaleDateString('en-IN')}</span></div><p>{String(row.message)}</p></article>)}{rows.length === 0 && <EmptyState title="No messages yet" text="New contact-form messages will appear here." />}</div></>
}

function GymSettings() {
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null)
  const [plansData, setPlansData] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    void Promise.all([
      database().from('gym_settings').select('*').limit(1).maybeSingle(),
      database().from('membership_plans').select('id, name, price, duration_months').order('duration_months'),
    ]).then(([settingsResult, planResult]) => {
      if (settingsResult.error) setError(settingsResult.error.message)
      else setSettings(settingsResult.data as Record<string, unknown> | null)
      if (planResult.error) setError(planResult.error.message)
      else setPlansData((planResult.data ?? []) as Record<string, unknown>[])
    })
  }, [])
  const saveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const form = new FormData(event.currentTarget)
    const payload = {
      phone: String(form.get('phone') || '').trim() || null,
      whatsapp: String(form.get('whatsapp') || '').trim() || null,
      upi_id: String(form.get('upi_id') || '').trim() || null,
      payment_qr_url: String(form.get('payment_qr_url') || '').trim() || null,
      address: String(form.get('address') || '').trim() || 'BB Road, Opposite to Union Bank of India, Vijayapura Cross Signal, Devanahalli Town, Bangalore Rural District, Karnataka – 562110.',
      opening_hours: String(form.get('opening_hours') || '').trim() || null,
    }
    const result = settings?.id
      ? await database().from('gym_settings').update(payload).eq('id', settings.id)
      : await database().from('gym_settings').insert(payload)
    if (result.error) setError(result.error.message)
    else { setSettings({ ...settings, ...payload }); setNotice('Gym settings saved.') }
  }
  const savePrice = async (event: FormEvent<HTMLFormElement>, planId: string) => {
    event.preventDefault(); setError(''); setNotice('')
    const form = new FormData(event.currentTarget)
    const amount = Number(form.get('price'))
    const { error: updateError } = await database().from('membership_plans').update({ price: amount }).eq('id', planId)
    if (updateError) setError(updateError.message)
    else { setPlansData((current) => current.map((plan) => plan.id === planId ? { ...plan, price: amount } : plan)); setNotice('Membership price updated.') }
  }
  return <><form className="settings-form" onSubmit={saveSettings}><SectionLabel>GYM INFORMATION</SectionLabel><div className="settings-fields"><label>Contact phone<input name="phone" defaultValue={String(settings?.phone ?? '')} placeholder="Not set" /></label><label>WhatsApp number<input name="whatsapp" defaultValue={String(settings?.whatsapp ?? '')} placeholder="Not set" /></label><label>UPI ID <span className="optional">reserved for live payments</span><input name="upi_id" defaultValue={String(settings?.upi_id ?? '')} placeholder="Not configured" /></label><label>Payment QR image URL <span className="optional">not used in demo payment</span><input name="payment_qr_url" type="url" defaultValue={String(settings?.payment_qr_url ?? '')} placeholder="https://…" /></label><label>Opening hours<input name="opening_hours" defaultValue={String(settings?.opening_hours ?? '')} placeholder="Enter confirmed hours" /></label><label>Gym address<input name="address" defaultValue={String(settings?.address ?? '')} maxLength={500} required /></label></div><button className="button button-red button-small">SAVE GYM DETAILS</button></form><div className="settings-prices"><SectionLabel>MEMBERSHIP PRICING</SectionLabel>{plansData.map((plan) => <form key={String(plan.id)} className="price-row" onSubmit={(event) => void savePrice(event, String(plan.id))}><b>{String(plan.name)}</b><span>{String(plan.duration_months)} months</span><label>₹ <input name="price" type="number" min="1" defaultValue={String(plan.price)} required /></label><button className="button button-outline button-small">UPDATE</button></form>)}</div>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}</>
}

function RevenueReport() {
  const [payments, setPayments] = useState<{ amount: number; created_at: string }[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void database().from('payments').select('amount, created_at').eq('status', 'paid').order('created_at').then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setPayments((data ?? []) as { amount: number; created_at: string }[]) }) }, [])
  const totals = payments.reduce((result, payment) => {
    const date = new Date(payment.created_at)
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    result.set(month, (result.get(month) ?? 0) + Number(payment.amount))
    return result
  }, new Map<string, number>())
  const chartData = Array.from(totals.entries()).slice(-12).map(([month, amount]) => ({ month, amount }))
  return <><div className="report-summary"><div className="dash-panel"><SectionLabel>ALL-TIME COLLECTED</SectionLabel><strong>₹{payments.reduce((sum, item) => sum + Number(item.amount), 0).toLocaleString('en-IN')}</strong></div><div className="dash-panel"><SectionLabel>PAID TRANSACTIONS</SectionLabel><strong>{payments.length}</strong></div></div>{error && <ErrorBox message={error} />}{chartData.length > 0 && <MonthlyRevenueChart data={chartData} />}<div className="table-wrap"><table><thead><tr><th>MONTH</th><th>COLLECTED REVENUE</th></tr></thead><tbody>{Array.from(totals.entries()).reverse().map(([month, total]) => <tr key={month}><td>{month}</td><td>₹{total.toLocaleString('en-IN')}</td></tr>)}</tbody></table>{payments.length === 0 && <EmptyState title="No paid transactions" text="Revenue reports will appear when payments are recorded as paid." />}</div></>
}

type RechartsModule = Pick<typeof import('recharts'), 'Bar' | 'BarChart' | 'CartesianGrid' | 'ResponsiveContainer' | 'Tooltip' | 'XAxis' | 'YAxis'>

function MonthlyRevenueChart({ data }: { data: { month: string; amount: number }[] }) {
  const [charts, setCharts] = useState<RechartsModule | null>(null)
  useEffect(() => { void import('recharts').then((module) => setCharts(module)) }, [])
  if (!charts) return <LoadingBlock />
  const { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } = charts
  return <div className="dash-panel revenue-chart"><div className="panel-heading"><div><SectionLabel>MONTHLY COLLECTION</SectionLabel><h3>Paid revenue</h3></div><ArrowUpRight size={18} /></div><ResponsiveContainer width="100%" height={230}><BarChart data={data} margin={{ top: 20, right: 12, left: 0, bottom: 4 }}><CartesianGrid stroke="#272727" vertical={false} /><XAxis dataKey="month" stroke="#777" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis stroke="#777" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: '#111', border: '1px solid #333', color: '#fff', fontSize: 10 }} formatter={(value) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Collected']} /><Bar dataKey="amount" fill="#e50914" radius={[2, 2, 0, 0]} /></BarChart></ResponsiveContainer></div>
}

function WorkerSection({ section, profile }: { section: string; profile: Profile }) {
  if (section === 'Attendance') return <AttendanceMarker profile={profile} />
  if (section === 'Students') return <AssignedStudents />
  if (section === 'Bookings') return <WorkerBookings />
  if (section === 'Workout plans') return <WorkoutEditor />
  if (section === 'Tasks') return <WorkerTasks profile={profile} />
  if (section === 'Profile') return <ProfileEditor profile={profile} />
  return <WorkerOverview />
}

function TaskManager() {
  const { profile } = useAuth()
  const [workers, setWorkers] = useState<Record<string, unknown>[]>([])
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = async () => {
    const [workerResult, taskResult] = await Promise.all([
      database().from('workers').select('user_id, profiles(full_name)').eq('is_active', true),
      database().from('worker_tasks').select('id, title, description, status, due_date, created_at, worker_id, workers(profiles(full_name))').order('created_at', { ascending: false }),
    ])
    if (workerResult.error) setError(workerResult.error.message)
    else setWorkers((workerResult.data ?? []) as unknown as Record<string, unknown>[])
    if (taskResult.error) setError(taskResult.error.message)
    else setRows((taskResult.data ?? []) as unknown as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [])
  const createTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    if (!profile) return
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const due = String(form.get('due_date') || '')
    const { error: insertError } = await database().from('worker_tasks').insert({
      worker_id: String(form.get('worker_id')), assigned_by: profile.id,
      title: String(form.get('title')).trim(), description: String(form.get('description')).trim(),
      due_date: due || null,
    })
    if (insertError) setError(insertError.message)
    else { setNotice('Task assigned.'); formElement.reset(); await load() }
  }
  return <><form className="announcement-form" onSubmit={createTask}><SectionLabel>ASSIGN A TEAM TASK</SectionLabel><div className="settings-fields"><label>Worker<select name="worker_id" required defaultValue=""><option value="" disabled>Select worker</option>{workers.map((worker) => <option key={String(worker.user_id)} value={String(worker.user_id)}>{String((worker.profiles as { full_name?: string })?.full_name ?? 'Worker')}</option>)}</select></label><label>Due date<input name="due_date" type="date" /></label><label>Task title<input name="title" required maxLength={120} placeholder="Task title" /></label><label>Description<input name="description" maxLength={1000} placeholder="Details for the worker" /></label></div><button className="button button-red button-small" disabled={!workers.length}>ASSIGN TASK</button></form>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<DataTable rows={rows.map((row) => ({ ...(row.workers as { profiles?: object })?.profiles, title: row.title, description: row.description, status: row.status, due_date: row.due_date, worker_id: (row.workers as { profiles?: { full_name?: string } })?.profiles?.full_name }))} columns={['title', 'worker_id', 'description', 'due_date', 'status']} labels={['TASK', 'WORKER', 'DESCRIPTION', 'DUE DATE', 'STATUS']} /></>
}

function WorkerTasks({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const load = async () => {
    const { data, error: loadError } = await database().from('worker_tasks').select('id, title, description, status, due_date, created_at').eq('worker_id', profile.id).order('created_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else setRows((data ?? []) as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [profile.id])
  const updateStatus = async (id: string, status: 'in_progress' | 'completed') => {
    const { error: updateError } = await database().rpc('set_worker_task_status', { p_task_id: id, p_status: status })
    if (updateError) setError(updateError.message)
    else await load()
  }
  return <>{error && <ErrorBox message={error} />}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>{String(row.title)}</h3><span className={`status-badge status-${String(row.status)}`}>{String(row.status).replace('_', ' ')}</span></div><p>{String(row.description || 'No extra details.')}</p><small className="task-due">Due {row.due_date ? String(row.due_date) : 'date not set'}</small>{row.status !== 'completed' && <div className="task-actions">{row.status === 'assigned' && <button className="button button-outline button-small" onClick={() => void updateStatus(String(row.id), 'in_progress')}>START TASK</button>}<button className="button button-red button-small" onClick={() => void updateStatus(String(row.id), 'completed')}>MARK COMPLETE</button></div>}</article>)}{rows.length === 0 && <EmptyState title="No tasks assigned" text="Your owner-assigned tasks will appear here." />}</div></>
}

function WorkerOverview() {
  const [todayCount, setTodayCount] = useState<number | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { const dayBounds = gymDayBounds(); void database().from('attendance').select('id', { count: 'exact', head: true }).gte('checked_in_at', dayBounds.start).lt('checked_in_at', dayBounds.end).then(({ count, error: resultError }) => { if (resultError) setError(resultError.message); else setTodayCount(count ?? 0) }) }, [])
  if (error) return <ErrorBox message={error} />
  return <><div className="stats-grid worker-stats"><div className="stat-card"><div className="stat-card-top"><span>TODAY'S CHECK-INS</span><Check size={17} /></div><strong>{todayCount === null ? '—' : todayCount}</strong><span className="stat-caption">Assigned member check-ins today</span></div><div className="stat-card"><div className="stat-card-top"><span>YOUR WORKSPACE</span><Dumbbell size={17} /></div><strong>READY</strong><span className="stat-caption">Assigned information only</span></div></div><div className="dash-panel"><SectionLabel>YOUR ROLE</SectionLabel><h3>Support every strong session.</h3><p>Use your dashboard to find assigned members, check membership validity and record attendance. Financial information and pricing are only available to the owner.</p></div></>
}

function AssignedStudents() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void database().from('worker_assignments').select('student_id, student:profiles!worker_assignments_student_id_fkey(full_name, student_code, is_active)').then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as unknown as Record<string, unknown>[]) }) }, [])
  return <>{error && <ErrorBox message={error} />}<DataTable rows={rows.map((row) => row.student as Record<string, unknown>)} columns={['full_name', 'student_code', 'is_active']} labels={['STUDENT', 'MEMBER ID', 'STATUS']} /></>
}

function AttendanceMarker({ profile }: { profile: Profile }) {
  const [studentId, setStudentId] = useState('')
  const [students, setStudents] = useState<{ id: string; full_name: string; student_code: string | null }[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [scanActive, setScanActive] = useState(false)
  const onQrRecorded = useCallback((studentName: string) => {
    setNotice(`QR check-in recorded for ${studentName}.`)
    setError('')
    setScanActive(false)
  }, [])
  const onQrError = useCallback((message: string) => setError(message), [])
  useEffect(() => { void database().from('worker_assignments').select('student_id, student:profiles!worker_assignments_student_id_fkey(id, full_name, student_code)').eq('worker_id', profile.id).then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setStudents((data ?? []).map((item) => item.student as unknown as { id: string; full_name: string; student_code: string | null })) }) }, [profile.id])
  const mark = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const { error: insertError } = await database().rpc('mark_student_attendance', { p_student_id: studentId, p_method: 'staff' })
    if (insertError) setError(insertError.message)
    else setNotice('Attendance recorded.')
  }
  return <><form className="mark-attendance-form" onSubmit={mark}><SectionLabel>RECORD A CHECK-IN</SectionLabel><label>Assigned student<select required value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="">Select a student</option>{students.map((student) => <option value={student.id} key={student.id}>{student.full_name} · {student.student_code}</option>)}</select></label><button className="button button-red button-small" disabled={!students.length}>MARK ATTENDANCE <Check size={15} /></button><button type="button" className="button button-outline button-small" disabled={!students.length} onClick={() => { setError(''); setNotice(''); setScanActive(!scanActive) }}>{scanActive ? 'STOP QR SCANNER' : 'SCAN MEMBER QR'}</button></form>{scanActive && <QrAttendanceScanner students={students} onClose={() => setScanActive(false)} onRecorded={onQrRecorded} onError={onQrError} />}{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<AttendanceHistory /></>
}

function QrAttendanceScanner({ students, onClose, onRecorded, onError }: {
  students: { id: string; full_name: string; student_code: string | null }[]
  onClose: () => void
  onRecorded: (studentName: string) => void
  onError: (message: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (!videoRef.current) return
    let active = true
    let scanned = false
    let controls: { stop: () => void } | null = null
    void import('@zxing/browser').then(({ BrowserQRCodeReader }) => {
      if (!active || !videoRef.current) return null
      const reader = new BrowserQRCodeReader()
      return reader.decodeFromVideoDevice(undefined, videoRef.current, (result, _scanError, scanControls) => {
        if (!result || !active || scanned) return
        scanned = true
        scanControls.stop()
        const code = result.getText().trim().toUpperCase()
        const student = students.find((item) => item.student_code?.toUpperCase() === code)
        if (!student) {
          onError('That QR code does not match a student assigned to your account.')
          return
        }
        void database().rpc('mark_student_attendance', { p_student_id: student.id, p_method: 'qr' }).then(({ error: recordError }) => {
          if (recordError) onError(recordError.message)
          else onRecorded(student.full_name)
        })
      })
    }).then((scanControls) => {
      if (!scanControls) return
      controls = scanControls
      if (!active) controls.stop()
    }).catch((reason: unknown) => {
      if (active) onError(reason instanceof Error ? `Camera could not start: ${reason.message}` : 'Camera could not start. Check camera permissions and try again.')
    })
    return () => { active = false; controls?.stop() }
  }, [students, onError, onRecorded])
  return <div className="qr-scanner"><video ref={videoRef} muted playsInline /><div><SectionLabel>SCAN MEMBER QR</SectionLabel><p>Scan the member ID shown in the student portal. The database verifies your assignment and membership before check-in.</p><button type="button" className="text-action" onClick={onClose}>Close scanner</button></div></div>
}

function AttendanceHistory() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  useEffect(() => { void database().from('attendance').select('id, checked_in_at, profiles(full_name, student_code)').order('checked_in_at', { ascending: false }).limit(30).then(({ data, error }) => { if (!error) setRows((data ?? []) as unknown as Record<string, unknown>[]) }) }, [])
  return <DataTable rows={rows.map((row) => ({ ...(row.profiles as object ?? {}), checked_in_at: new Date(String(row.checked_in_at)).toLocaleString('en-IN') }))} columns={['full_name', 'student_code', 'checked_in_at']} labels={['STUDENT', 'MEMBER ID', 'CHECK-IN']} />
}

function WorkerBookings() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void database().from('trainer_bookings').select('id, requested_at, status, notes, profiles(full_name)').order('requested_at').then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as unknown as Record<string, unknown>[]) }) }, [])
  return <>{error && <ErrorBox message={error} />}<DataTable rows={rows.map((row) => ({ ...(row.profiles as object ?? {}), requested_at: new Date(String(row.requested_at)).toLocaleString('en-IN'), status: row.status, notes: row.notes }))} columns={['full_name', 'requested_at', 'status', 'notes']} labels={['STUDENT', 'REQUESTED TIME', 'STATUS', 'NOTES']} /></>
}

function WorkoutEditor() {
  const { profile } = useAuth()
  const [studentId, setStudentId] = useState('')
  const [students, setStudents] = useState<{ id: string; full_name: string }[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => { void database().from('worker_assignments').select('student_id, student:profiles!worker_assignments_student_id_fkey(id, full_name)').then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setStudents((data ?? []).map((item) => item.student as unknown as { id: string; full_name: string })) }) }, [])
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    if (!profile) return
    const { error: saveError } = await database().from('workout_plans').insert({ student_id: studentId, created_by: profile.id, title: String(form.get('title')), exercises: [{ name: String(form.get('exercise')), sets: String(form.get('sets')), reps: String(form.get('reps')) }], trainer_notes: String(form.get('notes') || '') })
    if (saveError) setError(saveError.message); else { setNotice('Workout session added.'); formElement.reset() }
  }
  return <><form className="announcement-form" onSubmit={save}><SectionLabel>ADD A WORKOUT SESSION</SectionLabel><select required value={studentId} onChange={(e) => setStudentId(e.target.value)}><option value="">Assigned student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.full_name}</option>)}</select><input name="title" required placeholder="Workout title" /><div className="exercise-fields"><input name="exercise" required placeholder="Exercise" /><input name="sets" required placeholder="Sets" /><input name="reps" required placeholder="Reps" /></div><textarea name="notes" rows={2} placeholder="Trainer notes" /><button className="button button-red button-small">SAVE WORKOUT</button></form>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<WorkoutList /></>
}

function WorkoutList() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  useEffect(() => { if (!profile) return; void database().from('workout_plans').select('id, title, exercises, trainer_notes, created_at, profiles(full_name)').order('created_at', { ascending: false }).limit(100).then(({ data, error }) => { if (!error) setRows((data ?? []) as unknown as Record<string, unknown>[]) }) }, [profile])
  return <div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><h3>{String(row.title)} · {(row.profiles as { full_name?: string })?.full_name}</h3><pre>{JSON.stringify(row.exercises, null, 2)}</pre><p>{String(row.trainer_notes ?? '')}</p></article>)}</div>
}

function StudentSection({ section, profile }: { section: string; profile: Profile }) {
  if (section === 'My membership') return <StudentMembership />
  if (section === 'Book membership') return <MembershipBooking profile={profile} />
  if (section === 'Attendance') return <StudentAttendance />
  if (section === 'Workout plans') return <StudentWorkouts />
  if (section === 'Trainer booking') return <TrainerBooking />
  if (section === 'Payments & receipts') return <StudentPayments />
  if (section === 'Announcements') return <StudentAnnouncements />
  if (section === 'Feedback') return <StudentFeedback profile={profile} />
  if (section === 'My profile') return <ProfileEditor profile={profile} />
  return <StudentOverview profile={profile} />
}

function StudentOverview({ profile }: { profile: Profile }) {
  const [membership, setMembership] = useState<Record<string, unknown> | null>(null)
  const [attendance, setAttendance] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    void Promise.all([
      database().from('memberships').select('id, status, start_date, expiry_date, membership_plans(name)').eq('status', 'active').lte('start_date', gymDate()).gte('expiry_date', gymDate()).order('expiry_date', { ascending: false }).limit(1).maybeSingle(),
      database().from('attendance').select('id', { count: 'exact', head: true }),
    ]).then(([membershipResult, attendanceResult]) => {
      if (membershipResult.error) setError(membershipResult.error.message)
      else setMembership(membershipResult.data as unknown as Record<string, unknown> | null)
      if (attendanceResult.error) setError(attendanceResult.error.message)
      else setAttendance(attendanceResult.count ?? 0)
    })
  }, [])
  if (error) return <ErrorBox message={error} />
  const expiryTime = membership ? new Date(`${String(membership.expiry_date)}T00:00:00+05:30`).getTime() : 0
  const todayTime = new Date(`${gymDate()}T00:00:00+05:30`).getTime()
  const days = membership ? Math.max(0, Math.ceil((expiryTime - todayTime) / 86400000)) : 0
  return <><div className="member-welcome"><div><SectionLabel>YOUR MEMBER SPACE</SectionLabel><h2>ONE SESSION<br /><span>AT A TIME.</span></h2><p>Member ID · {profile.student_code || 'Assigned after registration'}</p></div><div className="welcome-mark"><Dumbbell size={48} /></div></div><div className="stats-grid student-stats"><div className="stat-card"><div className="stat-card-top"><span>MEMBERSHIP</span><BadgeCheck size={16} /></div><strong className="text-value">{membership ? String((membership.membership_plans as { name?: string })?.name ?? 'Active') : 'No active plan'}</strong><span className="stat-caption">{membership ? `Expires ${new Date(String(membership.expiry_date)).toLocaleDateString('en-IN')}` : 'Explore plans to get started'}</span></div><div className="stat-card"><div className="stat-card-top"><span>DAYS REMAINING</span><CalendarDays size={16} /></div><strong>{membership ? days : '—'}</strong><span className="stat-caption">Based on your active membership</span></div><div className="stat-card"><div className="stat-card-top"><span>TOTAL CHECK-INS</span><Check size={16} /></div><strong>{attendance}</strong><span className="stat-caption">Your attendance history</span></div></div><div className="dashboard-cta-row"><Link className="button button-red" to="/dashboard?section=book-membership">BOOK A MEMBERSHIP <ArrowRight size={15} /></Link><Link className="text-link" to="/dashboard?section=Attendance">VIEW ATTENDANCE <ArrowRight size={15} /></Link></div></>
}

function StudentMembership() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [bookings, setBookings] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const load = async () => {
    const [membershipResult, bookingResult] = await Promise.all([
      database().from('memberships').select('id, status, start_date, expiry_date, membership_plans(name, price, duration_months)').order('created_at', { ascending: false }),
      database().from('bookings').select('id, status, start_date, created_at, membership_plans(name, price)').order('created_at', { ascending: false }),
    ])
    if (membershipResult.error) setError(membershipResult.error.message)
    else setRows((membershipResult.data ?? []) as unknown as Record<string, unknown>[])
    if (bookingResult.error) setError(bookingResult.error.message)
    else setBookings((bookingResult.data ?? []) as unknown as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [])
  const cancel = async (id: string) => {
    const { error: cancelError } = await database().rpc('cancel_membership_booking', { p_booking_id: id })
    if (cancelError) setError(cancelError.message)
    else { setError(''); await load() }
  }
  return <><div className="table-toolbar"><div><SectionLabel>YOUR MEMBERSHIP HISTORY</SectionLabel><p>Expiry dates are calculated from the selected start date.</p></div><Link className="button button-red button-small" to="/dashboard?section=book-membership">BOOK NEW</Link></div>{error && <ErrorBox message={error} />}<div className="membership-history">{bookings.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>{String((row.membership_plans as { name?: string })?.name ?? 'Membership request')}</h3><span className={`status-badge status-${String(row.status)}`}>{String(row.status)}</span></div><div className="history-dates"><span>REQUESTED<strong>{new Date(String(row.created_at)).toLocaleDateString('en-IN')}</strong></span><span>START DATE<strong>{String(row.start_date)}</strong></span>{row.status === 'pending' && <button className="text-action" onClick={() => void cancel(String(row.id))}>Cancel request</button>}</div></article>)}{rows.map((row) => { const status = row.status === 'active' && String(row.expiry_date) < gymDate() ? 'expired' : String(row.status); return <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>{String((row.membership_plans as { name?: string })?.name ?? 'Membership')}</h3><span className={`status-badge status-${status}`}>{status}</span></div><div className="history-dates"><span>START<strong>{String(row.start_date)}</strong></span><span>EXPIRES<strong>{String(row.expiry_date)}</strong></span></div></article>})}{rows.length === 0 && bookings.length === 0 && <EmptyState title="No membership history yet" text="Choose a plan to start your Muscle Freaks membership." />}</div></>
}

function MembershipBooking({ profile }: { profile: Profile }) {
  const [availablePlans, setAvailablePlans] = useState<Record<string, unknown>[]>([])
  const [startDate, setStartDate] = useState(gymDate)
  const [planId, setPlanId] = useState('')
  const [method, setMethod] = useState<'cash' | 'upi_demo'>('cash')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const requestedPlan = new URLSearchParams(useLocation().search).get('plan')
  useEffect(() => {
    void database().from('membership_plans').select('id, name, price, duration_months, description').eq('is_active', true).order('duration_months').then(({ data, error: resultError }) => {
      if (resultError) setError(resultError.message)
      else {
        const plans = (data ?? []) as Record<string, unknown>[]
        setAvailablePlans(plans)
        const selectedPlan = plans.find((plan) => String(plan.name).toLowerCase() === requestedPlan?.toLowerCase())
        if (selectedPlan ?? plans[0]) setPlanId(String((selectedPlan ?? plans[0]).id))
      }
    })
  }, [requestedPlan])
  const selected = availablePlans.find((plan) => plan.id === planId)
  const book = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice(''); setBusy(true)
    try {
      const form = new FormData(event.currentTarget)
      const client = database()
      const { data, error: bookingError } = await client.rpc('request_membership_booking', {
        p_plan_id: planId, p_start_date: startDate, p_method: method,
        p_details: { full_name: profile.full_name, phone: String(form.get('phone')).trim(), payment_note: method === 'upi_demo' ? 'Demo UPI submission — verification required' : 'Pay at gym reception' },
      })
      if (bookingError) throw bookingError
      setNotice(`Request submitted (ref ${String(data).slice(0, 8)}). Your booking and payment are pending owner confirmation. No payment has been processed.`)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not submit booking.') }
    finally { setBusy(false) }
  }
  return <><form className="booking-form" onSubmit={book}><div className="booking-step"><span>01</span><div><SectionLabel>CHOOSE YOUR PLAN</SectionLabel><div className="booking-plan-options">{availablePlans.map((plan) => <button type="button" className={planId === plan.id ? 'booking-plan-selected' : ''} key={String(plan.id)} onClick={() => setPlanId(String(plan.id))}><b>{String(plan.name)}</b><span>₹{Number(plan.price).toLocaleString('en-IN')} · {String(plan.duration_months)} months</span></button>)}</div></div></div><div className="booking-step"><span>02</span><div><SectionLabel>SELECT A START DATE</SectionLabel><input type="date" min={gymDate()} value={startDate} onChange={(e) => setStartDate(e.target.value)} required /></div></div><div className="booking-step"><span>03</span><div><SectionLabel>CONFIRM YOUR DETAILS</SectionLabel><p className="booking-prefill">{profile.full_name} · Member ID {profile.student_code ?? 'pending'}</p><label>Contact phone<input name="phone" required defaultValue={profile.phone ?? ''} maxLength={30} placeholder="Phone number" /></label></div></div><div className="booking-step"><span>04</span><div><SectionLabel>PAYMENT METHOD</SectionLabel><div className="payment-choice"><label><input type="radio" name="payment" checked={method === 'cash'} onChange={() => setMethod('cash')} /> Cash at reception <small>Pay in person. Owner verifies payment.</small></label><label><input type="radio" name="payment" checked={method === 'upi_demo'} onChange={() => setMethod('upi_demo')} /> UPI demo submission <small>Prototype only. No UPI transaction is made.</small></label></div></div></div><div className="booking-summary"><div><span>BOOKING SUMMARY</span><b>{String(selected?.name ?? 'Select a plan')}</b></div><strong>₹{Number(selected?.price ?? 0).toLocaleString('en-IN')}</strong></div><button className="button button-red" disabled={busy || !selected}>{busy ? 'SUBMITTING…' : 'SUBMIT MEMBERSHIP REQUEST'} <ArrowRight size={15} /></button>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<p className="form-disclaimer"><ShieldCheck size={14} /> Memberships remain pending until payment is verified and the owner confirms the request.</p></form></>
}

function StudentAttendance() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => { if (!profile) return; void database().from('attendance').select('id, checked_in_at, method').eq('student_id', profile.id).order('checked_in_at', { ascending: false }).limit(100).then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as Record<string, unknown>[]) }) }, [profile])
  return <><div className="attendance-summary"><div className="dash-panel"><SectionLabel>YOUR CHECK-INS</SectionLabel><strong>{rows.length}</strong><p>Recorded attendance entries</p></div><div className="dash-panel student-qr-panel"><div><SectionLabel>MEMBER QR ID</SectionLabel><p>Show this to your assigned trainer for a QR check-in. It identifies your account but does not authorize attendance on its own.</p></div>{profile?.student_code ? <div className="qr-code-frame"><QRCodeSVG value={profile.student_code} size={126} level="M" /></div> : <p className="info-message">Your member ID will be available after account setup.</p>}</div></div>{error && <ErrorBox message={error} />}<DataTable rows={rows.map((row) => ({ checked_in_at: new Date(String(row.checked_in_at)).toLocaleString('en-IN'), method: row.method }))} columns={['checked_in_at', 'method']} labels={['CHECK-IN', 'METHOD']} /></>
}

function StudentWorkouts() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void database().from('workout_plans').select('id, title, exercises, trainer_notes, created_at').order('created_at', { ascending: false }).then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as Record<string, unknown>[]) }) }, [])
  return <>{error && <ErrorBox message={error} />}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>{String(row.title)}</h3><span>{new Date(String(row.created_at)).toLocaleDateString('en-IN')}</span></div><div className="exercise-list">{(row.exercises as { name: string; sets: string; reps: string }[]).map((exercise, index) => <div key={`${exercise.name}-${index}`}><b>{exercise.name}</b><span>{exercise.sets} sets × {exercise.reps} reps</span></div>)}</div>{Boolean(row.trainer_notes) && <p className="trainer-note">{String(row.trainer_notes)}</p>}</article>)}{rows.length === 0 && <EmptyState title="No workout plans yet" text="Your trainer will share workout sessions here." />}</div></>
}

function TrainerBooking() {
  const { profile } = useAuth()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const load = async () => { const { data, error: loadError } = await database().from('trainer_bookings').select('id, requested_at, status, notes').order('requested_at', { ascending: false }); if (loadError) setError(loadError.message); else setRows((data ?? []) as Record<string, unknown>[]) }
  useEffect(() => { void load() }, [])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    if (!profile) return
    const { error: insertError } = await database().from('trainer_bookings').insert({ student_id: profile.id, requested_at: new Date(String(form.get('requested_at'))).toISOString(), notes: String(form.get('notes') || '') })
    if (insertError) setError(insertError.message); else { setNotice('Trainer session request sent. The gym team will confirm availability.'); formElement.reset(); await load() }
  }
  return <><form className="announcement-form" onSubmit={submit}><SectionLabel>REQUEST A PERSONAL TRAINING SESSION</SectionLabel><label>Preferred date and time<input type="datetime-local" name="requested_at" min={`${gymDate()}T00:00`} required /></label><textarea name="notes" rows={3} maxLength={1000} placeholder="What would you like to work on?" /><button className="button button-red button-small">REQUEST SESSION <ArrowRight size={14} /></button></form>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>{new Date(String(row.requested_at)).toLocaleString('en-IN')}</h3><span className={`status-badge status-${String(row.status)}`}>{String(row.status)}</span></div><p>{String(row.notes || 'No notes added')}</p></article>)}</div></>
}

function StudentPayments() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void database().from('payments').select('id, amount, method, status, transaction_reference, created_at').order('created_at', { ascending: false }).then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as Record<string, unknown>[]) }) }, [])
  const receipt = (row: Record<string, unknown>) => {
    const body = `MUSCLE FREAKS\\nPAYMENT RECEIPT\\n\\nAmount: ₹${Number(row.amount).toLocaleString('en-IN')}\\nMethod: ${String(row.method)}\\nStatus: ${String(row.status)}\\nReference: ${String(row.transaction_reference ?? 'Not assigned')}\\nDate: ${new Date(String(row.created_at)).toLocaleString('en-IN')}\\n\\nThis receipt reflects the current payment record.`
    const file = new Blob([body], { type: 'text/plain' })
    const url = URL.createObjectURL(file)
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `muscle-freaks-receipt-${String(row.id).slice(0, 8)}.txt`; anchor.click(); URL.revokeObjectURL(url)
  }
  return <>{error && <ErrorBox message={error} />}<div className="table-wrap"><table><thead><tr><th>DATE</th><th>AMOUNT</th><th>METHOD</th><th>STATUS</th><th>REFERENCE</th><th>RECEIPT</th></tr></thead><tbody>{rows.map((row) => <tr key={String(row.id)}><td>{new Date(String(row.created_at)).toLocaleDateString('en-IN')}</td><td>₹{Number(row.amount).toLocaleString('en-IN')}</td><td>{String(row.method)}</td><td><span className={`status-badge status-${String(row.status)}`}>{String(row.status)}</span></td><td>{String(row.transaction_reference ?? '—')}</td><td><button className="text-action" onClick={() => receipt(row)}>Download</button></td></tr>)}</tbody></table>{rows.length === 0 && <EmptyState title="No payment records" text="Membership requests and verified payments will appear here." />}</div><p className="form-disclaimer"><ShieldCheck size={14} /> Downloaded receipts show recorded payment status; pending demo submissions are not payment confirmations.</p></>
}

function StudentAnnouncements() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  useEffect(() => { void database().from('announcements').select('id, title, body, published_at').eq('is_published', true).order('published_at', { ascending: false }).then(({ data, error: resultError }) => { if (resultError) setError(resultError.message); else setRows((data ?? []) as Record<string, unknown>[]) }) }, [])
  return <>{error && <ErrorBox message={error} />}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>{String(row.title)}</h3><span>{new Date(String(row.published_at)).toLocaleDateString('en-IN')}</span></div><p>{String(row.body)}</p></article>)}{rows.length === 0 && <EmptyState title="All caught up" text="Gym updates will be shared here." />}</div></>
}

function StudentFeedback({ profile }: { profile: Profile }) {
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const load = async () => {
    const { data, error: loadError } = await database().from('feedback').select('id, rating, message, created_at').order('created_at', { ascending: false })
    if (loadError) setError(loadError.message)
    else setRows((data ?? []) as Record<string, unknown>[])
  }
  useEffect(() => { void load() }, [])
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('')
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    const rating = Number(form.get('rating'))
    const message = String(form.get('message')).trim()
    if (!message || message.length > 2000) { setError('Write feedback using 1–2,000 characters.'); return }
    const { error: insertError } = await database().from('feedback').insert({ user_id: profile.id, rating, message })
    if (insertError) setError(insertError.message)
    else { setNotice('Thanks for sharing your feedback.'); formElement.reset(); await load() }
  }
  return <><form className="announcement-form" onSubmit={submit}><SectionLabel>HELP US MAKE THE GYM BETTER</SectionLabel><label>How was your experience?<select name="rating" defaultValue="5"><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Needs work</option><option value="1">1 — Poor</option></select></label><textarea name="message" rows={4} maxLength={2000} required placeholder="Share your thoughts with the gym team..." /><button className="button button-red button-small">SEND FEEDBACK</button></form>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}<div className="announcement-list">{rows.map((row) => <article className="dash-panel" key={String(row.id)}><div className="panel-heading"><h3>Your feedback · {String(row.rating)} / 5</h3><span>{new Date(String(row.created_at)).toLocaleDateString('en-IN')}</span></div><p>{String(row.message)}</p></article>)}{rows.length === 0 && <EmptyState title="Your voice matters" text="Share feedback with the gym team when you’re ready." />}</div></>
}

function ProfileEditor({ profile }: { profile: Profile }) {
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const { refresh } = useAuth()
  const profileSchema = z.object({
    full_name: z.string().trim().min(1, 'Enter your name.').max(100),
    phone: z.string().max(30).transform((value) => value.trim()),
  })
  type ProfileValues = z.infer<typeof profileSchema>
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: profile.full_name, phone: profile.phone ?? '' },
  })
  const save = async (values: ProfileValues) => {
    setError(''); setNotice('')
    const { error: updateError } = await database().from('profiles').update({ full_name: values.full_name, phone: values.phone || null }).eq('id', profile.id)
    if (updateError) setError(updateError.message); else { setNotice('Your profile was updated.'); await refresh() }
  }
  return <form className="settings-form profile-form" onSubmit={handleSubmit(save)}><SectionLabel>YOUR ACCOUNT DETAILS</SectionLabel><div className="settings-fields"><label>Full name<input {...register('full_name')} maxLength={100} />{errors.full_name && <span className="field-error">{errors.full_name.message}</span>}</label><label>Phone number<input {...register('phone')} maxLength={30} />{errors.phone && <span className="field-error">{errors.phone.message}</span>}</label><label>Membership ID<input value={profile.student_code ?? 'Not assigned'} disabled readOnly /></label><label>Account role<input value={profile.role.toUpperCase()} disabled readOnly /></label></div><button className="button button-red button-small" disabled={isSubmitting}>{isSubmitting ? 'SAVING…' : 'SAVE PROFILE'}</button>{error && <ErrorBox message={error} />}{notice && <p className="success-message">{notice}</p>}</form>
}

function DataTable({ rows, columns, labels, actions }: { rows: Record<string, unknown>[]; columns: string[]; labels: string[]; actions?: (row: Record<string, unknown>) => ReactNode }) {
  return <div className="table-wrap"><table><thead><tr>{labels.map((label) => <th key={label}>{label}</th>)}{actions && <th>ACTION</th>}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? row.user_id ?? index)}>{columns.map((column) => <td key={column}>{column === 'is_active' ? <span className={`status-badge ${row[column] ? 'status-confirmed' : 'status-rejected'}`}>{row[column] ? 'Active' : 'Inactive'}</span> : String(row[column] ?? '—')}</td>)}{actions && <td>{actions(row)}</td>}</tr>)}</tbody></table>{rows.length === 0 && <EmptyState title="No records yet" text="Records will appear here when available." />}</div>
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div><Dumbbell size={22} /></div><h3>{title}</h3><p>{text}</p></div>
}

function LoadingBlock() {
  return <div className="loading-block"><span className="loader" /> Loading records…</div>
}

function ErrorBox({ message }: { message: string }) {
  return <div className="error-box"><ShieldCheck size={16} /><span>{message}</span></div>
}

function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/about" element={<About />} />
    <Route path="/memberships" element={<Memberships />} />
    <Route path="/contact" element={<Contact />} />
    <Route path="/login" element={<AuthPage />} />
    <Route path="/register" element={<AuthPage register />} />
    <Route path="/reset-password" element={<PasswordResetPage />} />
    <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></AuthProvider></BrowserRouter>
}

export default App
