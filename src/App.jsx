import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, Check, ChevronDown, Clock3, Heart, HeartPulse, Menu, Moon, ShieldCheck, Sparkles, Stethoscope, Sun, Syringe, UserRound, UsersRound, X } from 'lucide-react'
import { supabase } from './lib/supabase'

const services = [
  { id: 'nurse', icon: HeartPulse, title: 'Điều dưỡng tại nhà', note: 'Chăm sóc tận tâm mỗi ngày', price: 'từ 250.000đ', color: 'mint' },
  { id: 'doctor', icon: Stethoscope, title: 'Bác sĩ thăm khám', note: 'An tâm với bác sĩ giỏi', price: 'từ 450.000đ', color: 'peach' },
  { id: 'test', icon: Syringe, title: 'Lấy mẫu xét nghiệm', note: 'Nhanh chóng, ngay tại nhà', price: 'từ 180.000đ', color: 'blue' },
]

const initialForm = { service: 'nurse', fullName: '', phone: '', address: '', appointmentDate: '', appointmentTime: '', notes: '' }

function App() {
  const [form, setForm] = useState(initialForm)
  const [state, setState] = useState('idle')
  const [menuOpen, setMenuOpen] = useState(false)
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authMode, setAuthMode] = useState('')
  const [authForm, setAuthForm] = useState({ email: '', password: '', fullName: '', phone: '' })
  const [authMessage, setAuthMessage] = useState('')
  const [confirmationPending, setConfirmationPending] = useState(false)
  const [appointments, setAppointments] = useState([])
  const [team, setTeam] = useState([])
  const [inviteForm, setInviteForm] = useState({ email: '', full_name: '', phone: '', role: 'staff' })
  const [theme, setTheme] = useState(() => localStorage.getItem('iris-theme') || 'dark')
  const heroArt = useRef(null)
  const selectedService = services.find((service) => service.id === form.service)
  const today = new Date().toLocaleDateString('en-CA')

  useEffect(() => {
    localStorage.setItem('iris-theme', theme)
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const art = heroArt.current
    if (!art || !window.matchMedia('(pointer:fine)').matches) return
    const move = (event) => {
      const bounds = art.getBoundingClientRect()
      const x = (event.clientX - bounds.left) / bounds.width - .5
      const y = (event.clientY - bounds.top) / bounds.height - .5
      art.style.setProperty('--pointer-x', `${x * 20}px`)
      art.style.setProperty('--pointer-y', `${y * 20}px`)
    }
    const reset = () => { art.style.setProperty('--pointer-x', '0px'); art.style.setProperty('--pointer-y', '0px') }
    art.addEventListener('pointermove', move)
    art.addEventListener('pointerleave', reset)
    return () => { art.removeEventListener('pointermove', move); art.removeEventListener('pointerleave', reset) }
  }, [])

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session?.user) { setProfile(null); setAppointments([]); setTeam([]); return }
    let active = true
    async function loadAccount() {
      const { data } = await supabase.from('profiles').select('id, full_name, phone, role').eq('id', session.user.id).maybeSingle()
      if (!active) return
      setProfile(data)
      const query = supabase.from('appointments').select('*').order('created_at', { ascending: false })
      const { data: bookings } = data?.role === 'customer' ? await query.eq('user_id', session.user.id) : await query
      if (active) setAppointments(bookings || [])
      if (data?.role === 'manager') {
        const { data: people } = await supabase.from('profiles').select('id, full_name, phone, role, created_at').order('created_at', { ascending: false })
        if (active) setTeam(people || [])
      }
    }
    loadAccount()
    return () => { active = false }
  }, [session])

  function update(key, value) { setForm((current) => ({ ...current, [key]: value })) }

  async function submitBooking(event) {
    event.preventDefault()
    setState('loading')
    try {
      if (!supabase) throw new Error('missing_config')
      const { error } = await supabase.from('appointments').insert({
        service_type: form.service, full_name: form.fullName.trim(), phone: form.phone.trim(), address: form.address.trim(),
        appointment_date: form.appointmentDate, appointment_time: form.appointmentTime, notes: form.notes.trim() || null,
        user_id: session?.user?.id || null,
      })
      if (error) throw error
      setState('success')
      setForm(initialForm)
    } catch (error) {
      console.error('Booking could not be saved:', error)
      setState(error.message === 'missing_config' ? 'not-configured' : 'error')
    }
  }

  async function submitAuth(event) {
    event.preventDefault()
    setAuthMessage('')
    const result = authMode === 'signup'
      ? await supabase.auth.signUp({ email: authForm.email, password: authForm.password, options: { emailRedirectTo: window.location.origin, data: { full_name: authForm.fullName.trim(), phone: authForm.phone.trim() } } })
      : await supabase.auth.signInWithPassword({ email: authForm.email, password: authForm.password })
    if (result.error) setAuthMessage(result.error.message)
    else if (authMode === 'signup' && !result.data.session) { setConfirmationPending(true); setAuthMessage('Đăng ký thành công. Hãy mở email mới nhất để xác nhận tài khoản trước khi đăng nhập.') }
    else { setAuthMessage(authMode === 'signup' ? 'Tạo tài khoản thành công.' : 'Đăng nhập thành công.'); setAuthMode('') }
  }

  async function resendConfirmation() {
    const { error } = await supabase.auth.resend({ type: 'signup', email: authForm.email, options: { emailRedirectTo: window.location.origin } })
    setAuthMessage(error ? error.message : 'Đã gửi lại email xác nhận. Hãy dùng email mới nhất; liên kết cũ có thể đã hết hạn.')
  }

  async function changeRole(personId, role) {
    const { error } = await supabase.from('profiles').update({ role }).eq('id', personId)
    if (error) setAuthMessage(error.message)
    else setTeam((people) => people.map((person) => person.id === personId ? { ...person, role } : person))
  }

  async function inviteStaff(event) {
    event.preventDefault()
    const { error } = await supabase.functions.invoke('manage-team', { body: { action: 'invite', ...inviteForm } })
    if (error) { setAuthMessage('Chưa gửi được lời mời: ' + error.message); return }
    setAuthMessage('Đã gửi lời mời qua email.')
    setInviteForm({ email: '', full_name: '', phone: '', role: 'staff' })
    const { data } = await supabase.from('profiles').select('id, full_name, phone, role, created_at').order('created_at', { ascending: false })
    setTeam(data || [])
  }

  async function removeTeamMember(personId) {
    if (!window.confirm('Xóa tài khoản này khỏi hệ thống Iris du paradis?')) return
    const { error } = await supabase.functions.invoke('manage-team', { body: { action: 'delete', user_id: personId } })
    if (error) setAuthMessage('Chưa xóa được tài khoản: ' + error.message)
    else setTeam((people) => people.filter((person) => person.id !== personId))
  }

  async function confirmAppointment(id) {
    const { error } = await supabase.from('appointments').update({ status: 'confirmed' }).eq('id', id)
    if (!error) setAppointments((items) => items.map((item) => item.id === id ? { ...item, status: 'confirmed' } : item))
  }

  return (
    <div className={`site-shell theme-${theme}`}>
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Iris du paradis, trang chủ"><span className="brand-icon"><span className="iris-mark">✳</span></span><span className="brand-wordmark">Iris <span>du paradis</span></span></a>
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Mở menu">{menuOpen ? <X /> : <Menu />}</button>
        <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
          <a href="#dich-vu" onClick={() => setMenuOpen(false)}>Dịch vụ</a><a href="#cach-hoat-dong" onClick={() => setMenuOpen(false)}>Quy trình</a><a href="#cam-ket" onClick={() => setMenuOpen(false)}>Về chúng tôi</a>
        </nav>
        <div className="account-actions"><button className="theme-toggle" aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'} title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={17} /> : <Moon size={16} />}</button>{session ? <><span className="account-name">{profile?.full_name || session.user.email} · {profile?.role || 'khách hàng'}</span><button className="nav-action account-button" onClick={() => supabase.auth.signOut()}>Đăng xuất</button></> : <><button className="account-link" onClick={() => { setAuthMode('login'); setAuthMessage('') }}>Đăng nhập</button><button className="nav-action account-button" onClick={() => { setAuthMode('signup'); setAuthMessage('') }}>Đăng ký</button></>}</div>
      </header>

      <main id="home">
        {session && <section className="account-panel section-pad"><div className="section-heading"><div><div className="eyebrow">KHU VỰC TÀI KHOẢN</div><h2>{profile?.role === 'manager' ? 'Quản lý Iris' : profile?.role === 'staff' ? 'Lịch hẹn cần chăm sóc' : 'Lịch hẹn của bạn'}</h2></div></div>
          <div className="account-bookings">{appointments.length === 0 ? <p>Chưa có lịch hẹn nào.</p> : appointments.map(item => <article className="account-booking" key={item.id}><div><b>{item.full_name}</b><span>{item.service_type} · {item.appointment_date} lúc {String(item.appointment_time).slice(0,5)}</span><small>{item.address} · {item.phone}</small></div><span className={`booking-status ${item.status}`}>{item.status === 'confirmed' ? 'Đã xác nhận' : 'Chờ xác nhận'}</span>{['staff','manager'].includes(profile?.role) && item.status === 'pending' && <button className="small-action" onClick={() => confirmAppointment(item.id)}>Xác nhận</button>}</article>)}</div>
          {profile?.role === 'manager' && <div className="team-panel"><h3>Quản lý nhân viên</h3><p>Mời nhân viên qua email; họ sẽ tự đặt mật khẩu khi kích hoạt tài khoản.</p><form className="invite-form" onSubmit={inviteStaff}><input required type="email" placeholder="Email nhân viên" value={inviteForm.email} onChange={e => setInviteForm({...inviteForm,email:e.target.value})}/><input placeholder="Họ tên" value={inviteForm.full_name} onChange={e => setInviteForm({...inviteForm,full_name:e.target.value})}/><input placeholder="Điện thoại" value={inviteForm.phone} onChange={e => setInviteForm({...inviteForm,phone:e.target.value})}/><select value={inviteForm.role} onChange={e => setInviteForm({...inviteForm,role:e.target.value})}><option value="staff">Nhân viên</option><option value="manager">Quản lý</option></select><button className="small-action">Gửi lời mời</button></form>{team.map(person => <div className="team-row" key={person.id}><span>{person.full_name || person.id.slice(0,8)}<small>{person.phone} · {person.role}</small></span><select value={person.role} onChange={e => changeRole(person.id, e.target.value)}><option value="customer">Khách hàng</option><option value="staff">Nhân viên</option><option value="manager">Quản lý</option></select>{person.id !== session.user.id && <button className="small-action remove-action" onClick={() => removeTeamMember(person.id)}>Xóa</button>}</div>)}</div>}
        </section>}
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> IRIS DU PARADIS · CHĂM SÓC TẬN TÂM</div>
            <h1>Sức khỏe an tâm.<br /><span>Nhà mình</span> chăm lo.</h1>
            <p className="hero-description">Dịch vụ chăm sóc sức khỏe tận tâm, chuyên nghiệp, ngay tại không gian thân thuộc của gia đình bạn.</p>
            <div className="hero-actions"><a className="button button-primary" href="#dat-lich">Đặt lịch tại nhà <ArrowRight size={17} /></a><a className="text-link" href="#dich-vu">Tìm hiểu dịch vụ <ArrowDown size={15} /></a></div>
            <div className="hero-proof"><div className="avatar-stack"><span>👩🏻‍⚕️</span><span>👨🏻‍⚕️</span><span>👩🏽‍⚕️</span><b>+</b></div><div><strong>1.200+</strong><span>gia đình an tâm mỗi tháng</span></div><div className="proof-divider" /><div className="rating"><span>★★★★★</span><strong>4.9/5</strong><small>đánh giá từ khách hàng</small></div></div>
          </div>
          <div className="hero-art" ref={heroArt} aria-label="Hoa iris trên nền đen"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-photo"><img src="https://images.unsplash.com/photo-1723384960692-1c2565e14b18?auto=format&fit=crop&w=1000&q=85" alt="Hoa iris tím nổi bật trên nền tối" /></div><div className="flower-caption"><span>IRIS · 01</span><i>Fleur du paradis</i></div><div className="floating-note note-top"><span className="note-icon note-green"><ShieldCheck size={19} /></span><div><strong>Đội ngũ tận tâm</strong><small>Được xác minh chuyên môn</small></div><BadgeCheck className="note-check" size={17} /></div><div className="floating-note note-bottom"><span className="note-icon note-pink"><Heart size={18} fill="currentColor" /></span><div><strong>Nhẹ nhàng như người thân</strong><small>Chăm sóc bằng cả tấm lòng</small></div></div><div className="sunshine"><Sparkles size={19} /></div></div>
        </section>

        <section className="trust-strip" id="cam-ket"><div className="trust-label">TẠI SAO CÁC GIA ĐÌNH CHỌN IRIS?</div><div className="trust-items"><div><ShieldCheck /><span>Chuyên môn rõ ràng</span></div><div><Heart /><span>Chăm sóc tận tâm</span></div><div><Clock3 /><span>Đặt lịch thật dễ dàng</span></div><div><UsersRound /><span>Phục vụ ngay tại nhà</span></div></div></section>

        <section className="services-section section-pad" id="dich-vu"><div className="section-heading"><div><div className="eyebrow">NHÀ AN Ở ĐÂY VÌ BẠN</div><h2>Chăm sóc đúng điều<br />gia đình <span>đang cần.</span></h2></div><a href="#dat-lich" className="all-services">Khám phá dịch vụ <ArrowRight size={16} /></a></div><div className="service-grid">{services.map(({ id, icon: Icon, title, note, price, color }) => <a href="#dat-lich" onClick={() => update('service', id)} className="service-card" key={id}><div className={`service-icon ${color}`}><Icon size={24} strokeWidth={1.8} /></div><ArrowUpRight className="card-arrow" size={17} /><h3>{title}</h3><p>{note}</p><div className="service-price">{price} <span>/ lần</span></div><div className="card-link">Chọn dịch vụ <ArrowRight size={14} /></div></a>)}</div></section>

        <section className="how-section" id="cach-hoat-dong"><div className="how-inner"><div className="how-copy"><div className="eyebrow eyebrow-light">CHỈ 3 BƯỚC THẬT NHẸ NHÀNG</div><h2>Đặt lịch chỉ<br />mất <span>một phút.</span></h2><p>Để Iris du paradis lo phần chăm sóc. Bạn chỉ cần dành thời gian bên gia đình.</p><div className="steps"><div className="step"><span className="step-num">01</span><div><strong>Chọn dịch vụ phù hợp</strong><small>Điều dưỡng, bác sĩ hoặc xét nghiệm.</small></div></div><div className="step"><span className="step-num">02</span><div><strong>Chọn giờ bạn mong muốn</strong><small>Chúng tôi có mặt đúng giờ hẹn.</small></div></div><div className="step"><span className="step-num">03</span><div><strong>An tâm chăm sóc tại nhà</strong><small>Đội ngũ Iris du paradis sẽ liên hệ xác nhận.</small></div></div></div><a href="#dat-lich" className="button button-white">Đặt lịch của bạn <ArrowRight size={16} /></a></div><div className="how-image"><img src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=750&q=85" alt="Nhân viên chăm sóc sức khỏe mỉm cười thân thiện"/><div className="image-caption"><div className="caption-heart"><Heart size={20} fill="currentColor" /></div><div><strong>Để người thân luôn được chăm sóc</strong><span>Tận tâm từ những điều nhỏ nhất</span></div></div></div></div></section>

        <section className="booking-section section-pad" id="dat-lich"><div className="booking-heading"><div className="eyebrow">CHÚNG TÔI SẴN SÀNG LẮNG NGHE</div><h2>Bắt đầu từ một<br /><span>lịch hẹn nhỏ.</span></h2><p>Để lại thông tin, Iris du paradis sẽ gọi cho bạn để xác nhận và tư vấn miễn phí.</p><div className="booking-assurance"><div><Check size={15} /> Không cần thanh toán trước</div><div><Check size={15} /> Xác nhận lịch qua điện thoại</div><div><Check size={15} /> Đổi lịch linh hoạt</div></div><div className="contact-note"><span className="contact-bubble"><UserRound size={17} /></span><span>Cần tư vấn ngay?<strong> 0901 234 567</strong></span></div></div>
          <form className="booking-card" onSubmit={submitBooking}><div className="form-title"><div className="form-icon"><CalendarDays size={19} /></div><div><h3>Đặt lịch chăm sóc</h3><p>Thông tin của bạn được bảo mật</p></div><span className="secure-label"><ShieldCheck size={14} /> An toàn</span></div><div className="field-label">Bạn cần dịch vụ nào?</div><div className="service-picker">{services.map(({ id, icon: Icon, title }) => <button type="button" key={id} className={form.service === id ? 'service-option selected' : 'service-option'} onClick={() => update('service', id)}><Icon size={17} /><span>{title.split(' ')[0]} {id === 'doctor' ? 'thăm khám' : id === 'test' ? 'xét nghiệm' : 'tại nhà'}</span>{form.service === id && <span className="option-check"><Check size={11} /></span>}</button>)}</div><div className="form-row"><label className="form-field"><span>Họ và tên <i>*</i></span><div className="input-wrap"><UserRound size={16} /><input required autoComplete="name" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} placeholder="Nguyễn Minh Anh" /></div></label><label className="form-field"><span>Số điện thoại <i>*</i></span><div className="input-wrap"><span className="vn-code">+84</span><input required autoComplete="tel" inputMode="tel" pattern="[0-9+() .-]{9,15}" value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="0912 345 678" /></div></label></div><label className="form-field"><span>Địa chỉ chăm sóc <i>*</i></span><div className="input-wrap"><ArrowUpRight size={16} /><input required autoComplete="street-address" value={form.address} onChange={(e) => update('address', e.target.value)} placeholder="Số nhà, đường, phường / xã" /></div></label><div className="form-row"><label className="form-field"><span>Ngày hẹn <i>*</i></span><div className="input-wrap"><CalendarDays size={16} /><input required type="date" min={today} value={form.appointmentDate} onChange={(e) => update('appointmentDate', e.target.value)} /></div></label><label className="form-field"><span>Giờ hẹn <i>*</i></span><div className="input-wrap"><Clock3 size={16} /><select required value={form.appointmentTime} onChange={(e) => update('appointmentTime', e.target.value)}><option value="">Chọn khung giờ</option>{['08:00','09:00','10:00','11:00','13:00','14:00','15:00','16:00','17:00'].map(time => <option key={time} value={time}>{time} {Number(time.slice(0,2)) < 12 ? 'sáng' : 'chiều'}</option>)}</select><ChevronDown className="select-chevron" size={15} /></div></label></div><label className="form-field notes-field"><span>Điều Iris du paradis nên biết? <small>(không bắt buộc)</small></span><textarea rows="2" value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Ví dụ: người thân cần hỗ trợ đi lại..." /></label><div className="selected-service-note"><span><Heart size={14} /> {selectedService.title}</span><strong>{selectedService.price} <small>/ lần</small></strong></div><button type="submit" className="button button-submit" disabled={state === 'loading'}>{state === 'loading' ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu đặt lịch'} <ArrowRight size={17} /></button><p className="form-footnote"><ShieldCheck size={13} /> Thông tin của bạn được bảo mật tuyệt đối</p>{state === 'success' && <div role="status" className="form-alert success-alert">Yêu cầu đã được gửi. Iris du paradis sẽ sớm gọi bạn để xác nhận lịch hẹn.</div>}{state === 'not-configured' && <div role="status" className="form-alert">Biểu mẫu chưa kết nối Supabase. Vui lòng thêm cấu hình dự án trước khi nhận lịch.</div>}{state === 'error' && <div role="alert" className="form-alert">Chưa gửi được yêu cầu. Vui lòng thử lại hoặc gọi 0901 234 567.</div>}</form>
        </section>
      </main>
      {authMode && <div className="auth-backdrop" onClick={() => setAuthMode('')}><form className="auth-card" onSubmit={submitAuth} onClick={e => e.stopPropagation()}><button className="auth-close" type="button" onClick={() => setAuthMode('')}>×</button><div className="eyebrow">TÀI KHOẢN IRIS</div><h2>{authMode === 'signup' ? 'Tạo tài khoản khách hàng' : 'Chào mừng bạn trở lại'}</h2>{authMode === 'signup' && <><input required placeholder="Họ và tên" value={authForm.fullName} onChange={e => setAuthForm({...authForm, fullName:e.target.value})}/><input placeholder="Số điện thoại" value={authForm.phone} onChange={e => setAuthForm({...authForm, phone:e.target.value})}/></>}<input required type="email" autoComplete="email" placeholder="Email" value={authForm.email} onChange={e => setAuthForm({...authForm, email:e.target.value})}/><input required type="password" minLength="8" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} placeholder="Mật khẩu (ít nhất 8 ký tự)" value={authForm.password} onChange={e => setAuthForm({...authForm, password:e.target.value})}/><button className="button button-submit">{authMode === 'signup' ? 'Đăng ký' : 'Đăng nhập'}</button>{authMessage && <p className="auth-message" role="status">{authMessage}</p>}{authMode === 'signup' && <button type="button" className="account-link resend-button" onClick={resendConfirmation}>Gửi lại email xác nhận</button>}<p className="auth-switch">{authMode === 'signup' ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <button type="button" onClick={() => {setAuthMode(authMode === 'signup' ? 'login' : 'signup'); setAuthMessage(''); setConfirmationPending(false)}}>{authMode === 'signup' ? 'Đăng nhập' : 'Đăng ký'}</button></p></form></div>}
      <footer className="footer"><a className="brand footer-brand" href="#home"><span className="brand-icon"><span className="iris-mark">✳</span></span><span className="brand-wordmark">Iris <span>du paradis</span></span></a><p>Chăm sóc tận tâm, an yên mỗi ngày.</p><span className="copyright">© 2026 Iris du paradis · Chăm sóc sức khỏe tại nhà.</span></footer>
    </div>
  )
}

export default App



