import React, { useState, useRef, useEffect } from "react";
import { Moon, Sun, LogOut, Menu, KeyRound, PanelLeftOpen, PanelLeftClose } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useData } from "../../context/DataContext";
import { supabase } from "../../lib/supabase";
import { toggleThemeMode, useIsDarkMode } from "../../lib/theme";

interface TopBarProps {
  title: string;
  onMenuToggle?: () => void;
  sidebarOpen?: boolean;
}

export default function TopBar({ title, onMenuToggle, sidebarOpen }: TopBarProps) {
  const { currentUser } = useData();
  const navigate = useNavigate();
  const isDark = useIsDarkMode();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const [isChangePasswordModalOpen, setIsChangePasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleDarkMode = () => {
    toggleThemeMode();
  };

  const handleLogout = async () => {
    localStorage.removeItem("mock_auth_email");
    await supabase.auth.signOut();
    navigate("/login");
  };

  const handleChangePassword = () => {
    if (newPassword.trim().length >= 6) {
      localStorage.setItem("mock_admin_password", newPassword.trim());
      alert("Senha alterada com sucesso!");
      setIsChangePasswordModalOpen(false);
      setNewPassword("");
    } else {
      alert("A senha precisa ter pelo menos 6 caracteres.");
    }
  };

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case "admin": return "Administrador";
      case "gerente": return "Gerente";
      case "estagiario_teste": return "Estagiário";
      default: return "Visualizador";
    }
  };

  return (
    <header className="topbar-header">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {/* Único controle para expandir/recolher o menu lateral */}
        <button
          className="hamburger-btn"
          onClick={onMenuToggle}
          aria-label={sidebarOpen ? "Recolher menu" : "Expandir menu"}
          title={sidebarOpen ? "Recolher menu lateral" : "Expandir menu lateral"}
        >
          <span className="hidden lg:inline-flex">
            {sidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeftOpen className="w-5 h-5" />}
          </span>
          <Menu className="w-5 h-5 lg:hidden" />
        </button>

        {!sidebarOpen && (
          <span className="hidden sm:inline-block text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-400 truncate">
            {title}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        <div className="relative" ref={profileMenuRef}>
          <div
            className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group select-none"
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
          >
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                {currentUser?.name || "Usuário"}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-semibold">
                {getRoleLabel(currentUser?.role)}
              </p>
            </div>
            {currentUser?.photoUrl ? (
              <img
                src={currentUser.photoUrl}
                alt="User"
                className="w-9 h-9 rounded-full object-cover ring-2 ring-slate-200/80 dark:ring-[#1e3264] group-hover:ring-brand-orange transition-all"
              />
            ) : (
              <div className="w-9 h-9 rounded-full border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center text-indigo-700 dark:text-indigo-300 text-xs font-bold transition-all group-hover:border-brand-orange">
                {currentUser?.name?.substring(0, 2).toUpperCase() || "US"}
              </div>
            )}
          </div>

          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2.5 w-52 bg-white dark:bg-[#0f1b38] rounded-2xl shadow-xl border border-slate-200/80 dark:border-[#1e3264] py-1.5 z-50 animate-in fade-in slide-in-from-top-2">
              <div className="px-4 py-2 border-b border-slate-100 dark:border-[#1c2e5e] sm:hidden">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {currentUser?.name || "Usuário"}
                </p>
                <p className="text-[9px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-semibold">
                  {getRoleLabel(currentUser?.role)}
                </p>
              </div>

              <button
                onClick={handleToggleDarkMode}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162752] transition-colors cursor-pointer"
              >
                {isDark ? (
                  <>
                    <Sun className="w-4 h-4 text-amber-400" /> Modo Claro
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-indigo-500" /> Modo Escuro
                  </>
                )}
              </button>

              {currentUser?.email === "rhikellmyisrael28@gmail.com" && (
                <button
                  onClick={() => {
                    setIsProfileMenuOpen(false);
                    setIsChangePasswordModalOpen(true);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#162752] transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-slate-400" /> Mudar Senha
                </button>
              )}

              <div className="h-px bg-slate-100 dark:bg-[#1c2e5e] my-1"></div>

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sair da conta
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MODAL DE TROCA DE SENHA MOCK */}
      {isChangePasswordModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs px-4">
          <div className="bg-white dark:bg-[#0f1b38] rounded-2xl shadow-2xl border border-slate-200 dark:border-[#1e3264] w-full max-w-sm p-6 overflow-hidden relative">
            <h2 className="text-xl font-bold font-headline mb-2 text-slate-800 dark:text-slate-100">Alterar Senha</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4 tracking-tight">Insira sua nova senha de acesso.</p>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nova senha..."
              className="w-full bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] px-4 py-3 rounded-xl mb-6 text-sm font-medium text-slate-700 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
            />
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setIsChangePasswordModalOpen(false)}
                className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#162752] hover:bg-slate-200 dark:hover:bg-[#1e3369] rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleChangePassword}
                className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm cursor-pointer"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
