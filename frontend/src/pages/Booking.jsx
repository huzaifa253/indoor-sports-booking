import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock3 } from 'lucide-react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};
const times = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i/2)).padStart(2,'0')}:${i%2 ? '30' : '00'}`);
const minutes = value => { const [h,m] = String(value).slice(0,5).split(':').map(Number); return h*60+m; };
const timeLabel = value => { const [h,m] = value.split(':').map(Number); return new Date(2000,0,1,h,m).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}); };

export default function Booking() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courts,setCourts] = useState([]);
  const [settings,setSettings] = useState({});
  const [bookedSlots,setBookedSlots] = useState([]);
  const [form,setForm] = useState({courtId:params.get('court')||'',sportLabel:params.get('sport')||'Indoor Cricket',date:today(),startTime:'18:00',durationMinutes:60,customerPhone:user?.phone||'',notes:''});
  const [quote,setQuote] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [created,setCreated] = useState(null);

  useEffect(()=>{ api.get('/courts').then(r=>{setCourts(r.data.courts||[]);setSettings(r.data.settings||{});}).catch(()=>{}); },[]);
  const court = useMemo(()=>courts.find(c=>String(c.id)===String(form.courtId)),[courts,form.courtId]);
  const validTimes = useMemo(()=>times.filter(t=>{
    const open=minutes(settings.facility_open||'08:00');
    const close=minutes(settings.facility_close||'00:00');
    const start=minutes(t),end=start+30;
    return close<=open ? start>=open && end<=1440+close : start>=open && end<=close;
  }),[settings]);

  useEffect(()=>{
    if(!form.courtId||!form.date){setBookedSlots([]);return;}
    api.get('/availability',{params:{courtId:form.courtId,date:form.date}})
      .then(r=>setBookedSlots(r.data.bookedSlots||[])).catch(()=>setBookedSlots([]));
  },[form.courtId,form.date]);

  useEffect(()=>{
    if(!form.courtId||!form.date||!form.startTime)return;
    const timer=setTimeout(()=>api.get('/bookings/quote',{params:{courtId:form.courtId,date:form.date,startTime:form.startTime,durationMinutes:form.durationMinutes}})
      .then(r=>{setQuote(r.data);setError('');})
      .catch(e=>{setQuote(null);setError(e.response?.data?.message||'Unable to calculate this slot.');}),200);
    return ()=>clearTimeout(timer);
  },[form.courtId,form.date,form.startTime,form.durationMinutes]);

  function change(e){setForm({...form,[e.target.name]:e.target.value});setCreated(null);}
  async function submit(e){
    e.preventDefault();
    if(!user){navigate('/login');return;}
    setBusy(true);setError('');
    try{
      const {data}=await api.post('/bookings',{courtId:Number(form.courtId),bookingDate:form.date,startTime:form.startTime,durationMinutes:Number(form.durationMinutes),customerPhone:form.customerPhone,sportLabel:court?.id===4?form.sportLabel:court?.sport_name,notes:form.notes});
      setCreated(data.booking);
    }catch(e){setError(e.response?.data?.message||'Booking could not be completed.');}
    finally{setBusy(false);}
  }
  async function pay(){try{await api.post(`/payments/${created.id}/advance/sandbox`);navigate('/my-bookings');}catch(e){setError(e.response?.data?.message||'Payment could not be recorded.');}}

  return <div className="page-shell booking-page">
    <div className="eyebrow dark"><span/> RESERVE YOUR COURT</div>
    <h1>Let's get you<br/><em>on court.</em></h1>
    <p className="page-lead">Choose your court, date and time. Your price is calculated live.</p>
    {created ? <div className="success-panel"><CheckCircle2 size={36}/><div className="eyebrow dark"><span/> BOOKING CREATED</div><h2>You're nearly there.</h2><p>Booking <strong>{created.booking_code}</strong> is saved. Your 10% advance is Rs. {Number(created.advance_amount).toLocaleString()}.</p><div className="success-actions"><button className="button" onClick={pay}>Record sandbox advance <ArrowUpRight size={16}/></button><Link className="text-link dark-link" to="/my-bookings">Pay later / view booking</Link></div><small>Sandbox only — no real money is charged.</small></div> :
    <form className="booking-layout" onSubmit={submit}>
      <div className="booking-fields">
        <div className="form-section"><div className="step-label">01 <span>CHOOSE YOUR COURT</span></div>
          <label>Sports area<select name="courtId" value={form.courtId} onChange={change} required><option value="">Select a court</option>{courts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          {court&&<div className="selected-court"><span>{court.sport_name}</span><strong>{court.name}</strong><small>Rs. {Number(court.daytime_rate).toLocaleString()} daytime · Rs. {Number(court.lights_rate).toLocaleString()} lights-on / 30 min</small></div>}
          {Number(form.courtId)===4&&<label>Choose sport on the shared ground<select name="sportLabel" value={form.sportLabel} onChange={change}><option>Indoor Cricket</option><option>Futsal</option></select></label>}
        </div>
        <div className="form-section"><div className="step-label">02 <span>WHEN ARE YOU PLAYING?</span></div>
          <label><span><CalendarDays size={14}/> Date</span><input type="date" name="date" min={today()} value={form.date} onChange={change} required/></label>
          <div className="slot-heading"><span><Clock3 size={14}/> Select a start time</span><small>30-minute slots · Asia/Karachi</small></div>
          <div className="slot-legend"><span><i className="legend-free"/> Available</span><span><i className="legend-busy"/> Booked</span><span><i className="legend-selected"/> Selected</span></div>
          <div className="slot-grid">{validTimes.map(t=>{const isBooked=bookedSlots.includes(t);const isPast=new Date(`${form.date}T${t}:00+05:00`).getTime()<Date.now()-30000;const selected=form.startTime===t;return <button type="button" key={t} disabled={isBooked||isPast} className={`slot-option ${isBooked||isPast?'slot-busy':''} ${selected?'slot-selected':''}`} onClick={()=>setForm({...form,startTime:t})}>{timeLabel(t)}</button>;})}</div>
          <label>Duration<select name="durationMinutes" value={form.durationMinutes} onChange={change}><option value="30">30 minutes</option><option value="60">1 hour</option><option value="90">1 hour 30 minutes</option><option value="120">2 hours</option><option value="150">2 hours 30 minutes</option><option value="180">3 hours</option></select></label>
          <p className="field-hint">The selected duration must be available across every 30-minute block. Immediate bookings are allowed if the current slot is free.</p>
        </div>
        <div className="form-section"><div className="step-label">03 <span>YOUR DETAILS</span></div>
          {user?<><div className="signed-in">Booking as <strong>{user.name}</strong> · {user.email}</div><label>Phone number<input name="customerPhone" value={form.customerPhone} onChange={change} placeholder="03XX XXXXXXX" required/></label></>:<div className="notice">Please <Link to="/login">log in</Link> or <Link to="/register">create an account</Link> before confirming your booking.</div>}
          <label>Notes (optional)<textarea name="notes" value={form.notes} onChange={change} rows="2" placeholder="Anything we should know?"/></label>
        </div>
      </div>
      <aside className="booking-summary"><div className="summary-top"><span>YOUR BOOKING</span><span className="summary-dot"/></div><h3>{court?.name||'Choose a court'}</h3>
        {Number(form.courtId)===4&&<div className="summary-line"><span>Sport</span><strong>{form.sportLabel}</strong></div>}
        <div className="summary-line"><span>Date</span><strong>{form.date}</strong></div><div className="summary-line"><span>Start</span><strong>{timeLabel(form.startTime)}</strong></div><div className="summary-line"><span>Duration</span><strong>{form.durationMinutes} minutes</strong></div><div className="summary-divider"/>
        {quote&&<><div className="summary-line"><span>Availability</span><strong className={quote.available?'available-text':'unavailable-text'}>{quote.available?'Available':'Unavailable'}</strong></div><div className="summary-line"><span>Total</span><strong>Rs. {Number(quote.total).toLocaleString()}</strong></div><div className="summary-line"><span>10% advance</span><strong>Rs. {Number(quote.advance).toLocaleString()}</strong></div><div className="summary-line"><span>Cash at facility</span><strong>Rs. {Number(quote.balance).toLocaleString()}</strong></div></>}
        {!quote&&<p className="summary-wait">Select a court and time to see pricing.</p>}{error&&<div className="alert error">{error}</div>}
        <button className="button full-button" disabled={busy||!user||!quote?.available}>{busy?'Saving…':'Confirm booking'} <ArrowUpRight size={16}/></button><small>10% advance online · Remaining 90% in cash</small>
      </aside>
    </form>}
  </div>;
}
