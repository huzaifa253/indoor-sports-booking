import { createContext,useContext,useEffect,useMemo,useState } from 'react';
import api from '../utils/api';
const AuthContext = createContext(null);
export function AuthProvider({children}) {
  const [user,setUser] = useState(()=>{ try{return JSON.parse(localStorage.getItem('isa_user'));}catch{return null;} });
  const [ready,setReady] = useState(false);
  useEffect(()=>{ const token=localStorage.getItem('isa_token'); if(token) api.get('/auth/me').then(r=>setUser(r.data.user)).catch(()=>{localStorage.removeItem('isa_token');localStorage.removeItem('isa_user');setUser(null);}).finally(()=>setReady(true)); else setReady(true); },[]);
  const value = useMemo(()=>({user,ready,async login(email,password){const {data}=await api.post('/auth/login',{email,password});localStorage.setItem('isa_token',data.token);localStorage.setItem('isa_user',JSON.stringify(data.user));setUser(data.user);return data.user;},async register(payload){const {data}=await api.post('/auth/register',payload);localStorage.setItem('isa_token',data.token);localStorage.setItem('isa_user',JSON.stringify(data.user));setUser(data.user);return data.user;},logout(){localStorage.removeItem('isa_token');localStorage.removeItem('isa_user');setUser(null);}}),[user,ready]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
