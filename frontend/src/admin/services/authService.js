import {api} from './api';
export async function login(username,password){const t=await api('token/','POST',{username,password});sessionStorage.setItem('access_token',t.access);sessionStorage.setItem('refresh_token',t.refresh);}
export function logout(){sessionStorage.removeItem('access_token');sessionStorage.removeItem('refresh_token');}
export const isLoggedIn=()=>!!sessionStorage.getItem('access_token');
