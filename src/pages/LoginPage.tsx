import React, { useState } from "react";
import { UserCircle2, Lock, ShieldAlert, KeyRound, Loader2, CheckCircle2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useData } from "../context/DataContext";

export default function LoginView() {
  const { users, setCurrentUser } = useData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
        setError("Preencha o e-mail e a senha.");
        return;
    }
    
    setLoading(true);
    setError("");

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPassword = password.trim();

    // Verifica se o usuário existe nas credenciais cadastradas (Aba Admin)
    const user = users.find(u => u.email?.trim().toLowerCase() === trimmedEmail && u.password?.trim() === trimmedPassword);
    
    if (user) {
        if (!user.active) {
            setError("Usuário inativo. Procure a administração.");
            setLoading(false);
            return;
        }
        localStorage.setItem("mock_auth_email", trimmedEmail);
        setCurrentUser(user);
        window.location.href = "/";
        return;
    }

    // --- MOCK AUTH BYPASS (Fallback) ---
    if (trimmedEmail === "rhikellmyisrael28@gmail.com") {
        const adminUser = users.find(u => u.email?.trim().toLowerCase() === "rhikellmyisrael28@gmail.com");
        if (adminUser && adminUser.active === false) {
            setError("Usuário inativo. Procure a administração.");
            setLoading(false);
            return;
        }
        const storedPassword = localStorage.getItem("mock_admin_password") || "admin123";
        if (trimmedPassword === storedPassword.trim()) {
            localStorage.setItem("mock_auth_email", trimmedEmail);
            window.location.href = "/";
            return;
        }
    }
    // ------------------------

    setError("E-mail ou senha incorretos.");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#0f1b38] rounded-3xl shadow-xl border border-slate-100 dark:border-[#1e3264] overflow-hidden relative">
        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-indigo-600 via-indigo-500 to-brand-orange"></div>
        
        <div className="p-10 pt-12">
            <div className="flex flex-col items-center justify-center mb-8">
                <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-100 dark:border-indigo-500/30 rounded-2xl flex items-center justify-center text-primary mb-4 shadow-sm">
                   <KeyRound className="w-8 h-8" />
                </div>
                <h1 className="text-2xl font-black text-slate-800 dark:text-slate-100 font-headline">The Architect</h1>
                <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-1 text-center">
                    Acesse sua conta para continuar
                </p>
            </div>

            <form onSubmit={handleAuth} className="space-y-6">
                {error && (
                    <div className="bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-2 animate-in fade-in zoom-in-95">
                        <ShieldAlert className="w-5 h-5 shrink-0" />
                        {error}
                    </div>
                )}

                <div className="space-y-4">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">E-mail corporativo</label>
                        <div className="relative">
                            <UserCircle2 className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="email"
                                value={email}
                                onChange={(e) => {
                                    setEmail(e.target.value);
                                    setError("");
                                }}
                                placeholder="nome@empresa.com"
                                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm font-medium text-slate-700 dark:text-slate-100 placeholder:text-slate-400 transition-colors"
                                disabled={loading}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Senha de Acesso</label>
                        <div className="relative">
                            <Lock className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input 
                                type="password"
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                    setError("");
                                }}
                                placeholder="******"
                                className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 text-sm font-medium text-slate-700 dark:text-slate-100 placeholder:text-slate-400 transition-colors"
                                disabled={loading}
                            />
                        </div>
                    </div>
                </div>

                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full py-4 bg-indigo-900 dark:bg-indigo-600 hover:bg-indigo-800 dark:hover:bg-indigo-500 text-white rounded-xl font-black font-headline tracking-widest uppercase transition-all shadow-lg flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                >
                    {loading ? (
                       <><Loader2 className="w-5 h-5 animate-spin" /> AUTENTICANDO...</>
                    ) : (
                       <><Lock className="w-4 h-4 text-white/80 group-hover:text-white transition-colors" /> ACESSAR PLATAFORMA</>
                    )}
                </button>
            </form>
        </div>
        
        <div className="p-6 bg-slate-50 dark:bg-[#0c1732] border-t border-slate-100 dark:border-[#1c2e5e] text-center">
            <p className="text-xs font-bold text-slate-400">Ambiente Restrito &copy; 2026</p>
        </div>
      </div>
    </div>
  );
}
