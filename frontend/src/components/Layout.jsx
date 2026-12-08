import { Link,NavLink,useNavigate } from 'react-router-dom';
import { ArrowUpRight,CalendarDays,LayoutDashboard,LogIn,LogOut,Menu,UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';
export default function Layout({children}) {
 const {user,logout}=useAuth(); const navigate=useNavigate(); const [open,setOpen]=useState(false);
 const leave=()=>{logout();navigate('/');};
 return <><header className="topbar"><div className="nav-wrap"><Link to="/" className="brand"><span className="brand-mark">C</span><span>COURTSIDE<small>INDOOR SPORTS CLUB</small></span></Link><button className="mobile-menu" onClick={()=>setOpen(!open)}><Menu size={20}/></button><nav className={open?'nav-links open':'nav-links'}><NavLink to="/courts">Courts</NavLink><NavLink to="/book">Book a slot</NavLink>{user&&<NavLink to="/my-bookings">My bookings</NavLink>}{user?.role==='admin'&&<NavLink to="/admin">Admin</NavLink>}</nav><div className="nav-actions">{user?<><span className="nav-user"><UserRound size={15}/>{user.name.split(' ')[0]}</span><button className="icon-button" title="Log out" onClick={leave}><LogOut size={17}/></button></>:<><Link className="login-link" to="/login">Log in</Link><Link className="button button-small" to="/register">Join us <ArrowUpRight size={15}/></Link></>}</div></div></header><main>{children}</main><footer className="footer"><div className="footer-inner"><div className="brand footer-brand"><span className="brand-mark">C</span><span>COURTSIDE<small>INDOOR SPORTS CLUB</small></span></div><p>Make room for one more game.</p><span>© {new Date().getFullYear()} Courtside Arena</span></div></footer></>;
}
