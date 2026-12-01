import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  UploadCloud,
  Users,
  AlertTriangle,
  History,
  Trophy,
  Settings,
  Shield,
  LogOut,
  PackagePlus,
  ClipboardList,
  X,
  Megaphone
} from "lucide-react";
import { cn } from "../../lib/utils";
import { useData } from "../../context/DataContext";

interface SidebarProps {
  isOpen?: boolean;
  onToggle?: () => void;
}

export default function Sidebar({ isOpen, onToggle }: SidebarProps) {
  const { currentUser, setCurrentUser } = useData();
  const location = useLocation();

  // Fechar drawer automaticamente apenas em telas móveis ao mudar de rota
  useEffect(() => {
    if (isOpen && onToggle && window.innerWidth < 1024) {
      onToggle();
    }
  }, [location.pathname]);

  // Travar scroll do fundo quando o menu estiver aberto em telas móveis
  useEffect(() => {
    if (isOpen && window.innerWidth < 1024) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  // Permissões
  const isAdmin = currentUser?.role === "admin";
  const isGerente = currentUser?.role === "gerente";
  const isEstagiario = currentUser?.role === "estagiario_teste";
  const canImport = isAdmin || isGerente;

  // Definição de Menus Completa
  const allMenuItems = [
    { id: "import", path: "/import", label: "Importação", icon: UploadCloud, requireImport: true },
    { id: "monitoring", path: "/dashboard", label: "Monitoramento", icon: Users },
    { id: "comunicados", path: "/comunicados", label: "Comunicados", icon: Megaphone },
    { id: "producao", path: "/producao", label: "Produção", icon: ClipboardList },
    { id: "fechamento", path: "/fechamento", label: "Fechamento Setor", icon: AlertTriangle },
    { id: "rma", path: "/rma", label: "Controle RMA", icon: PackagePlus },
    { id: "attendance", path: "/attendance", label: "Atrasos de Ponto", icon: History },
    { id: "ranking", path: "/ranking", label: "Ranking Geral", icon: Trophy },
  ];

  // RBAC Filter
  const menuItems = allMenuItems.filter(item => {
    if (item.requireImport && !canImport) return false;
    if (isEstagiario) {
      return item.id === "producao" || item.id === "ranking" || item.id === "comunicados";
    }
    return true;
  });

  const handleLogout = () => {
    if (window.confirm("Deseja sair da sua conta?")) {
      localStorage.removeItem("mock_auth_email");
      setCurrentUser(null);
    }
  };

  const isActive = (path: string) => location.pathname.startsWith(path);

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case "admin": return "Administrador";
      case "gerente": return "Gerência";
      case "estagiario_teste": return "Estagiário";
      default: return "Visualizador";
    }
  };

  const drawerState = isOpen ? "open" : "closed";

  return (
    <>
      {/* Overlay mobile — oculto em desktop via CSS (@media min-width: 1024px) */}
      <div
        className="drawer-overlay"
        data-state={drawerState}
        onClick={onToggle}
      />

      {/* Sidebar fixa no desktop e drawer responsivo no mobile */}
      <aside
        className="sidebar-drawer"
        data-state={drawerState}
        aria-label="Menu principal"
      >
        <div className="sidebar-inner">
          {/* Brand Header alinhado à altura da TopBar (h-16) */}
          <div className="h-16 px-5 border-b border-slate-100 dark:border-[#1c2e5e] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 bg-indigo-900 dark:bg-indigo-600 rounded-lg flex items-center justify-center relative shrink-0 shadow-xs">
                <Shield className="text-white w-4 h-4" fill="currentColor" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-brand-orange rounded-full ring-2 ring-white dark:ring-[#0b142b]" />
              </div>
              <div className="leading-tight truncate">
                <h1 className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                  S.L.T
                </h1>
                <p className="text-[9px] uppercase tracking-widest text-slate-400 dark:text-slate-400 font-bold">
                  Laboratório
                </p>
              </div>
            </div>

            {/* Botão de fechar apenas para telas móveis (no desktop o controle fica unificado na TopBar) */}
            <button
              onClick={onToggle}
              className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#162752] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
              aria-label="Fechar menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Links */}
          <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-4 space-y-5">
            <div>
              <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                Navegação
              </p>
              <nav className="space-y-0.5">
                {menuItems.map((item) => {
                  const active = isActive(item.path);
                  return (
                    <Link
                      key={item.id}
                      to={item.path}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-colors group relative",
                        active
                          ? "bg-indigo-50/90 text-indigo-700 font-semibold dark:bg-indigo-500/15 dark:text-indigo-300"
                          : "text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-100/80 dark:hover:bg-[#132247] hover:text-slate-900 dark:hover:text-slate-100"
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand-orange" />
                      )}
                      <item.icon
                        className={cn(
                          "w-[18px] h-[18px] shrink-0 transition-colors",
                          active
                            ? "text-indigo-600 dark:text-indigo-400"
                            : "text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Bottom Admin Link */}
          {isAdmin && (
            <div className="px-3 py-3 border-t border-slate-100 dark:border-[#1c2e5e] shrink-0">
              <Link
                to="/admin"
                onClick={() => {
                  if (window.innerWidth < 1024) onToggle?.();
                }}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-colors relative",
                  isActive("/admin")
                    ? "bg-indigo-50/90 text-indigo-700 font-semibold dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-100/80 dark:hover:bg-[#132247] hover:text-slate-900 dark:hover:text-slate-100"
                )}
              >
                {isActive("/admin") && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand-orange" />
                )}
                <Settings className={cn("w-[18px] h-[18px] shrink-0", isActive("/admin") ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 dark:text-slate-500")} />
                <span className="truncate">Cadastros & API</span>
              </Link>
            </div>
          )}

          {/* Compact User Footer */}
          <div
            className="px-4 py-3.5 border-t border-slate-100 dark:border-[#1c2e5e] flex items-center justify-between gap-2 group cursor-pointer hover:bg-slate-50 dark:hover:bg-[#111f42] transition-colors shrink-0"
            onClick={handleLogout}
            title="Sair da conta"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {currentUser?.photoUrl ? (
                <img
                  src={currentUser.photoUrl}
                  alt="User"
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-[#243b73] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 flex items-center justify-center text-indigo-700 dark:text-indigo-300 text-xs font-bold shrink-0">
                  {currentUser?.name?.substring(0, 2).toUpperCase() || "US"}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {currentUser?.name || "Usuário"}
                </p>
                <p className="text-[9px] text-slate-400 dark:text-slate-400 uppercase tracking-wider font-semibold truncate">
                  {getRoleLabel(currentUser?.role)}
                </p>
              </div>
            </div>
            <LogOut className="w-4 h-4 text-slate-400 group-hover:text-rose-500 transition-colors shrink-0" />
          </div>
        </div>
      </aside>
    </>
  );
}
