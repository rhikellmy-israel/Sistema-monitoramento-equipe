import React, { useState, useEffect, useRef } from "react";
import { Users, UserPlus, Settings, Trash2, Building, ShieldCheck, Wrench, Search, Clock, CalendarDays, Edit2, Image as ImageIcon, UploadCloud, Power, Palette, Moon, Sun } from "lucide-react";
import * as XLSX from "xlsx";
import { useData } from "../context/DataContext";
import { AuditorConfig, HorarioEscala, TechnicianConfig, UserConfig } from "../types";
import { supabase } from "../lib/supabase";
import { setThemeMode, useIsDarkMode } from "../lib/theme";

const compressImage = (base64Str: string, maxWidth = 150, maxHeight = 150): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      } else {
        resolve(base64Str);
      }
    };
    img.onerror = () => {
      resolve(base64Str);
    };
  });
};

type Tab = "techs" | "auditors" | "users" | "theme";

export default function AdminPanel() {
  const { 
    technicians, setTechnicians, 
    auditors, setAuditors, 
    users, setUsers 
  } = useData();

  const [activeTab, setActiveTab] = useState<Tab>("auditors");
  const [searchTerm, setSearchTerm] = useState("");
  const isDark = useIsDarkMode();

  useEffect(() => {
    const handleNav = (e: any) => {
      if (['techs', 'auditors', 'users'].includes(e.detail)) {
        setActiveTab(e.detail);
      }
    };
    window.addEventListener("navigateAdmin", handleNav);
    return () => window.removeEventListener("navigateAdmin", handleNav);
  }, []);

  // States for Technician Form
  const [techName, setTechName] = useState("");
  const [techStatus, setTechStatus] = useState<"Ativo" | "Inativo">("Ativo");
  const [editingTechId, setEditingTechId] = useState<string | null>(null);

  const startEditTech = (tech: TechnicianConfig) => {
    setEditingTechId(tech.id);
    setTechName(tech.name);
    setTechStatus(tech.status);
    setActiveTab('techs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditTech = () => {
    setEditingTechId(null);
    setTechName("");
    setTechStatus("Ativo");
  };

  // States for Colaborador Form
  const [auditorName, setAuditorName] = useState("");
  const [auditorStatus, setAuditorStatus] = useState<"Ativo" | "Inativo">("Ativo");
  const [tipoEscala, setTipoEscala] = useState<"PADRAO" | "ALTERNADA">("PADRAO");
  
  const [escala, setEscala] = useState<HorarioEscala>({
    entrada: "08:00",
    entradaAlmoco: "12:00",
    saidaAlmoco: "13:00",
    saida: "17:00"
  });

  const [escalaAltSabado, setEscalaAltSabado] = useState<HorarioEscala>({
    entrada: "08:00",
    entradaAlmoco: "12:00",
    saidaAlmoco: "13:00",
    saida: "12:00"
  });

  const [escalaSexta, setEscalaSexta] = useState<HorarioEscala>({
    entrada: "08:00",
    entradaAlmoco: "12:00",
    saidaAlmoco: "13:00",
    saida: "16:00"
  });

  const [escalaAltSegSexFolga, setEscalaAltSegSexFolga] = useState<HorarioEscala>({
    entrada: "08:00",
    entradaAlmoco: "12:00",
    saidaAlmoco: "13:00",
    saida: "18:00"
  });

  const [escalaAltSextaFolga, setEscalaAltSextaFolga] = useState<HorarioEscala>({
    entrada: "08:00",
    entradaAlmoco: "12:00",
    saidaAlmoco: "13:00",
    saida: "17:00"
  });

  const [dataReferencia, setDataReferencia] = useState("");

  const [editingAuditorId, setEditingAuditorId] = useState<string | null>(null);

  const startEditAuditor = (auditor: AuditorConfig) => {
    setEditingAuditorId(auditor.id);
    setAuditorName(auditor.name);
    setAuditorStatus(auditor.status);
    setTipoEscala(auditor.tipoEscala || "PADRAO");
    setEscala(auditor.escala);
    if (auditor.escalaSexta) {
        setEscalaSexta(auditor.escalaSexta);
    }
    
    if (auditor.escalaAlternada) {
        if (auditor.escalaAlternada.semanaComSabado.sabado) {
            setEscalaAltSabado(auditor.escalaAlternada.semanaComSabado.sabado);
        }
        if (auditor.escalaAlternada.semanaSemSabado.segSex) {
            setEscalaAltSegSexFolga(auditor.escalaAlternada.semanaSemSabado.segSex);
        }
        if (auditor.escalaAlternada.semanaSemSabado.sexta) {
            setEscalaAltSextaFolga(auditor.escalaAlternada.semanaSemSabado.sexta);
        }
        setDataReferencia(auditor.escalaAlternada.dataReferenciaSabadoTrabalhado || "");
    }
    setActiveTab('auditors');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditAuditor = () => {
    setEditingAuditorId(null);
    setAuditorName("");
    setAuditorStatus("Ativo");
    setTipoEscala("PADRAO");
    setDataReferencia("");
  };

  // States for User Form
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [userRole, setUserRole] = useState<"admin" | "viewer" | "gerente" | "estagiario_teste">("viewer");
  const [userPhotoUrl, setUserPhotoUrl] = useState("");
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [userActive, setUserActive] = useState<boolean>(true);
  const [userCollaboratorId, setUserCollaboratorId] = useState<string>("");

  const togglePermission = (perm: string) => {
      setUserPermissions(prev => prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]);
  };

  const startEditUser = (user: UserConfig) => {
    setEditingUserId(user.id);
    setUserName(user.name);
    setUserEmail(user.email || "");
    setUserPassword(user.password || "");
    setUserRole(user.role);
    setUserPhotoUrl(user.photoUrl || "");
    setUserPermissions(user.permissions || []);
    setUserActive(user.active !== false);
    setUserCollaboratorId(user.collaborator_id || "");
    setActiveTab('users');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEditUser = () => {
    setEditingUserId(null);
    setUserName("");
    setUserEmail("");
    setUserPassword("");
    setUserRole("viewer");
    setUserPhotoUrl("");
    setUserPermissions([]);
    setUserActive(true);
    setUserCollaboratorId("");
  };

  const toggleUserActive = (userId: string) => {
    setUsers((prev: any) => prev.map((u: any) => {
      if (u.id === userId) {
        const nextActive = u.active === false ? true : false;
        return { ...u, active: nextActive };
      }
      return u;
    }));
  };


  const handleAddTech = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techName.trim()) return;
    const newTech: TechnicianConfig = {
      id: editingTechId || String(Date.now()) + Math.random(),
      name: techName,
      status: techStatus
    };

    const targetRow = { id: newTech.id, name: newTech.name, status: newTech.status };

    if (editingTechId) {
        setTechnicians(technicians.map(t => t.id === editingTechId ? newTech : t));
        cancelEditTech();
    } else {
        setTechnicians([...technicians, newTech]);
        setTechName("");
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawData = XLSX.utils.sheet_to_json<any>(firstSheet, { header: 1 });
        
        let newTechs: TechnicianConfig[] = [];
        const existingNames = new Set(technicians.map(t => t.name));
        
        for (let i = 0; i < rawData.length; i++) {
            const row = rawData[i];
            const name = row[0]; 
            
            if (name && typeof name === "string" && name.trim().length > 2) {
                const upperName = name.toUpperCase().trim();
                if (upperName.includes("NOME") || upperName.includes("TÉCNICO") || upperName.includes("TECNICO") || upperName === "N") continue;
                
                if (!existingNames.has(upperName)) {
                    newTechs.push({
                        id: String(Date.now() + i) + Math.random(),
                        name: upperName,
                        status: "Ativo"
                    });
                    existingNames.add(upperName); // prevent duplicates within the same batch
                }
            }
        }
        if (newTechs.length > 0) {
            setTechnicians((prev: any) => [...prev, ...newTechs]);
            alert(`${newTechs.length} técnicos lidos e armazenados na nuvem.\nCadastros duplicados (nomes exatos) foram ignorados por segurança.`);
        } else {
            alert("Nenhum nome válido novo encontrado na planilha.");
        }
    };
    reader.readAsArrayBuffer(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddAuditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auditorName.trim()) return;

    if (tipoEscala === "ALTERNADA" && !dataReferencia) {
        alert("Preencha a 'Data Referência' para uma escala alternada.");
        return;
    }

    const newAud: AuditorConfig = {
      id: editingAuditorId || String(Date.now()) + Math.random(),
      name: auditorName,
      status: auditorStatus,
      escala: { ...escala }, 
      escalaSexta: tipoEscala === "PADRAO" ? { ...escalaSexta } : undefined,
      tipoEscala: tipoEscala,
      escalaAlternada: tipoEscala === "ALTERNADA" ? {
        semanaComSabado: {
          segSex: { ...escala },
          sabado: { ...escalaAltSabado }
        },
        semanaSemSabado: {
          segSex: { ...escalaAltSegSexFolga },
          sexta: { ...escalaAltSextaFolga }
        },
        dataReferenciaSabadoTrabalhado: dataReferencia
      } : undefined
    };

    const targetRow = {
      id: newAud.id,
      name: newAud.name,
      status: newAud.status,
      tipo_escala: newAud.tipoEscala,
      escala: newAud.escala,
      escala_sexta: newAud.escalaSexta,
      escala_alternada: newAud.escalaAlternada
    };

    if (editingAuditorId) {
        setAuditors((prev: any) => prev.map((a: any) => a.id === editingAuditorId ? newAud : a));
        cancelEditAuditor();
    } else {
        setAuditors((prev: any) => [...prev, newAud]);
        setAuditorName("");
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim() || !userEmail.trim()) return;

    if (!editingUserId) {
        if (!userPassword.trim()) {
             alert("Digite a senha provisória.");
             return;
        }
        
        try {
            const newUser: UserConfig = {
               id: "user-" + Date.now().toString(36),
               name: userName.trim(),
               email: userEmail.trim().toLowerCase(),
               role: userRole,
               permissions: userPermissions,
               password: userPassword.trim(),
               active: userActive,
               photoUrl: userPhotoUrl ? userPhotoUrl.trim() : undefined,
               collaborator_id: userCollaboratorId ? userCollaboratorId : undefined
            };
            setUsers((prev: any) => [...prev, newUser]);
            
            alert("Conta criada com sucesso!");
            cancelEditUser();
            return;
        } catch (err) {
            console.error(err);
            alert("Erro na operação.");
            return;
        }
    }

    const existingUser = users.find(u => u.id === editingUserId);

    const newUser: UserConfig = {
      id: editingUserId,
      name: userName.trim(),
      email: userEmail.trim().toLowerCase(),
      password: userPassword.trim() || existingUser?.password || "", 
      role: userRole,
      permissions: userPermissions,
      active: userActive,
      photoUrl: userPhotoUrl ? userPhotoUrl.trim() : undefined,
      collaborator_id: userCollaboratorId ? userCollaboratorId : undefined
    };

    setUsers((prev: any) => prev.map((u: any) => u.id === editingUserId ? newUser : u));
    cancelEditUser();
  };

  const deleteTech = async (id: string) => {
      if (window.confirm("Essa exclusão apaga esse técnico do modelo local. Continuar?")) {
          setTechnicians(technicians.filter(t => t.id !== id));
      }
  };
  const deleteAuditor = async (id: string) => {
      if (window.confirm("Essa exclusão apaga esse colaborador do modelo local. Continuar?")) {
          setAuditors(auditors.filter(a => a.id !== id));
      }
  };
  const deleteUser = async (id: string) => {
      if (window.confirm("Isso excluirá o perfil local. Continuar?")) {
          setUsers(users.filter(u => u.id !== id));
      }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 min-w-0">
      <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-[#1e3264]">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-primary dark:text-indigo-400 font-headline tracking-tight mb-2 flex items-center gap-3">
            <Settings className="w-8 h-8 text-primary dark:text-indigo-400 shrink-0" />
            Configurações e Cadastros
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm sm:text-base leading-relaxed">
            Painel administrativo para gerenciar usuários, escalas de colaboradores e a base mestre de técnicos da operação.
          </p>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* SIDEBAR TABS */}
        <div className="w-full lg:w-64 shrink-0 flex flex-row lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0">
            <button
              onClick={() => setActiveTab("auditors")}
              className={`px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-3 transition-colors text-left shrink-0 cursor-pointer border ${activeTab === 'auditors' ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132247] border-transparent'}`}
            >
              <ShieldCheck className={`w-5 h-5 shrink-0 ${activeTab === 'auditors' ? 'text-indigo-500 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}`} /> Colaboradores
            </button>
            <button
              onClick={() => setActiveTab("users")}
              className={`px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-3 transition-colors text-left shrink-0 cursor-pointer border ${activeTab === 'users' ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-500/30' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132247] border-transparent'}`}
            >
              <Users className={`w-5 h-5 shrink-0 ${activeTab === 'users' ? 'text-blue-500 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`} /> Credenciais Acesso
            </button>
            <div className="hidden lg:block my-2 border-t border-slate-200 dark:border-[#1e3264]"></div>
            <button
              onClick={() => setActiveTab("theme")}
              className={`px-4 py-3 rounded-xl font-bold text-sm flex items-center gap-3 transition-colors text-left shrink-0 cursor-pointer border ${activeTab === 'theme' ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#132247] border-transparent'}`}
            >
              <Palette className={`w-5 h-5 shrink-0 ${activeTab === 'theme' ? 'text-indigo-500 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}`} /> Aparência (Tema)
            </button>
        </div>

        <div className="flex-1 w-full min-w-0">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        
        {/* ADD FORM SECTION */}
        <div className={`${activeTab === 'theme' ? 'xl:col-span-12 max-w-3xl' : 'xl:col-span-5'} space-y-6`}>
          <div className="bg-white dark:bg-[#0f1b38] p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-[#1e3264]">
            
            {activeTab === 'techs' && (
              <form onSubmit={handleAddTech} className="space-y-4">
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 font-headline mb-4 flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-primary dark:text-indigo-400" /> {editingTechId ? "Editar Técnico" : "Novo Técnico"}
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Nome Completo</label>
                  <input type="text" value={techName} onChange={e => setTechName(e.target.value)} required className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium text-slate-700 dark:text-slate-100" placeholder="Ex: João da Silva..." />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Status</label>
                  <select value={techStatus} onChange={e => setTechStatus(e.target.value as any)} className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-primary text-sm font-medium text-slate-700 dark:text-slate-100">
                    <option value="Ativo" className="dark:bg-[#0f1b38]">Ativo</option>
                    <option value="Inativo" className="dark:bg-[#0f1b38]">Inativo</option>
                  </select>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 mt-6">
                    {editingTechId && (
                        <button type="button" onClick={cancelEditTech} className="flex-1 py-3 bg-slate-100 dark:bg-[#132247] hover:bg-slate-200 dark:hover:bg-[#1a2e61] text-slate-600 dark:text-slate-200 rounded-lg font-bold transition-all cursor-pointer">
                            Cancelar Edição
                        </button>
                    )}
                    <button type="submit" className="flex-1 py-3 bg-primary hover:bg-primary/90 text-white rounded-lg font-bold shadow-md transition-all cursor-pointer">
                      {editingTechId ? "Salvar Alterações" : "Salvar Técnico"}
                    </button>
                    {!editingTechId && (
                        <>
                           <input type="file" accept=".xlsx, .xls, .csv" className="hidden" ref={fileInputRef} onChange={handleBulkImport} />
                           <button type="button" onClick={() => fileInputRef.current?.click()} className="flex items-center justify-center gap-2 px-5 py-3 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 rounded-lg font-bold transition-all border border-indigo-200 dark:border-indigo-500/30 cursor-pointer">
                               <UploadCloud className="w-5 h-5" /> Subir Planilha (.xlsx)
                           </button>
                        </>
                    )}
                </div>
              </form>
            )}

            {activeTab === 'auditors' && (
              <form onSubmit={handleAddAuditor} className="space-y-4">
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 font-headline mb-4 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-500 dark:text-indigo-400" /> {editingAuditorId ? "Editar Colaborador" : "Novo Colaborador"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Nome Completo</label>
                    <input type="text" value={auditorName} onChange={e => setAuditorName(e.target.value)} required className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-700 dark:text-slate-100" placeholder="Ex: Maria Oliveira" />
                    </div>
                    <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Status</label>
                    <select value={auditorStatus} onChange={e => setAuditorStatus(e.target.value as any)} className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-700 dark:text-slate-100">
                        <option value="Ativo" className="dark:bg-[#0f1b38]">Ativo</option>
                        <option value="Inativo" className="dark:bg-[#0f1b38]">Inativo</option>
                    </select>
                    </div>
                    <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Tipo de Escala</label>
                    <select value={tipoEscala} onChange={e => setTipoEscala(e.target.value as any)} className="w-full px-4 py-2 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-bold shadow-sm">
                        <option value="PADRAO" className="dark:bg-[#0f1b38] dark:text-slate-100">Padrão Único (Seg a Sex)</option>
                        <option value="ALTERNADA" className="dark:bg-[#0f1b38] dark:text-slate-100">Alternado (Sábado Sim / Não)</option>
                    </select>
                    </div>
                </div>

                {tipoEscala === "PADRAO" && (
                    <div className="pt-4 border-t border-slate-100 dark:border-[#1e3264] space-y-4">
                        <div className="bg-slate-50/70 dark:bg-[#132247] p-4 rounded-xl border border-slate-200 dark:border-[#1e3264]">
                            <label className="block text-xs font-bold text-indigo-500 dark:text-indigo-400 uppercase tracking-wider mb-3 flex items-center gap-1"><Clock className="w-4 h-4"/> Horário (Seg - Qui)</label>
                            <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                <div>
                                    <label className="block text-[10px] uppercase text-slate-400 dark:text-slate-400 font-bold mb-1">ENTRADA</label>
                                    <input type="time" value={escala.entrada} onChange={e => setEscala({...escala, entrada: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-slate-700 dark:text-slate-100" />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase text-slate-400 dark:text-slate-400 font-bold mb-1">E. ALMOÇO</label>
                                    <input type="time" value={escala.entradaAlmoco} onChange={e => setEscala({...escala, entradaAlmoco: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-slate-700 dark:text-slate-100" />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase text-slate-400 dark:text-slate-400 font-bold mb-1">S. ALMOÇO</label>
                                    <input type="time" value={escala.saidaAlmoco} onChange={e => setEscala({...escala, saidaAlmoco: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-slate-700 dark:text-slate-100" />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase text-slate-400 dark:text-slate-400 font-bold mb-1">SAÍDA</label>
                                    <input type="time" value={escala.saida} onChange={e => setEscala({...escala, saida: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-slate-700 dark:text-slate-100" />
                                </div>
                            </div>
                        </div>

                        <div className="bg-teal-50/50 dark:bg-teal-500/10 p-4 rounded-xl border border-teal-100 dark:border-teal-500/25">
                            <label className="block text-xs font-bold text-teal-600 dark:text-teal-300 uppercase tracking-wider mb-3 flex items-center gap-1"><Clock className="w-4 h-4"/> Horário (Sexta)</label>
                            <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                <div>
                                    <label className="block text-[10px] uppercase text-teal-600 dark:text-teal-400 font-bold mb-1">ENTRADA</label>
                                    <input type="time" value={escalaSexta.entrada} onChange={e => setEscalaSexta({...escalaSexta, entrada: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-teal-700 dark:text-teal-200" />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase text-teal-600 dark:text-teal-400 font-bold mb-1">E. ALMOÇO</label>
                                    <input type="time" value={escalaSexta.entradaAlmoco} onChange={e => setEscalaSexta({...escalaSexta, entradaAlmoco: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-teal-700 dark:text-teal-200" />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase text-teal-600 dark:text-teal-400 font-bold mb-1">S. ALMOÇO</label>
                                    <input type="time" value={escalaSexta.saidaAlmoco} onChange={e => setEscalaSexta({...escalaSexta, saidaAlmoco: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-teal-700 dark:text-teal-200" />
                                </div>
                                <div>
                                    <label className="block text-[10px] uppercase text-teal-600 dark:text-teal-400 font-bold mb-1">SAÍDA</label>
                                    <input type="time" value={escalaSexta.saida} onChange={e => setEscalaSexta({...escalaSexta, saida: e.target.value})} className="w-full px-3 py-1.5 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-sm font-medium text-teal-700 dark:text-teal-200" />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {tipoEscala === "ALTERNADA" && (
                    <div className="pt-4 border-t border-slate-100 dark:border-[#1e3264] space-y-4">
                        <div className="bg-indigo-50/50 dark:bg-indigo-500/10 p-4 rounded-xl border border-indigo-100 dark:border-indigo-500/25">
                            <label className="block text-xs font-bold text-indigo-600 dark:text-indigo-300 uppercase tracking-wider mb-3 flex items-center gap-1"><CalendarDays className="w-4 h-4"/> Na semana COM Sábado</label>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="pl-3 border-l-2 border-indigo-200 dark:border-indigo-500/40">
                                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-300 mb-2">Horário Seg a Sex</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">ENTRADA</label>
                                            <input type="time" value={escala.entrada} onChange={e => setEscala({...escala, entrada: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">E. ALMOÇO</label>
                                            <input type="time" value={escala.entradaAlmoco} onChange={e => setEscala({...escala, entradaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">S. ALMOÇO</label>
                                            <input type="time" value={escala.saidaAlmoco} onChange={e => setEscala({...escala, saidaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">SAÍDA</label>
                                            <input type="time" value={escala.saida} onChange={e => setEscala({...escala, saida: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                    </div>
                                </div>

                                <div className="pl-3 border-l-2 border-amber-200 dark:border-amber-500/40">
                                    <label className="block text-[11px] font-bold text-amber-600 dark:text-amber-300 mb-2">Horário Sábado</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">ENTRADA</label>
                                            <input type="time" value={escalaAltSabado.entrada} onChange={e => setEscalaAltSabado({...escalaAltSabado, entrada: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">E. ALMOÇO</label>
                                            <input type="time" value={escalaAltSabado.entradaAlmoco} onChange={e => setEscalaAltSabado({...escalaAltSabado, entradaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">S. ALMOÇO</label>
                                            <input type="time" value={escalaAltSabado.saidaAlmoco} onChange={e => setEscalaAltSabado({...escalaAltSabado, saidaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">SAÍDA</label>
                                            <input type="time" value={escalaAltSabado.saida} onChange={e => setEscalaAltSabado({...escalaAltSabado, saida: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-slate-50/80 dark:bg-[#132247] p-4 rounded-xl border border-slate-200 dark:border-[#1e3264]">
                            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1"><CalendarDays className="w-4 h-4"/> Na semana SEM Sábado (Folga)</label>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="pl-3 border-l-2 border-slate-300 dark:border-slate-600">
                                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-300 mb-2">Horário Seg a Qui (Compensado)</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">ENTRADA</label>
                                            <input type="time" value={escalaAltSegSexFolga.entrada} onChange={e => setEscalaAltSegSexFolga({...escalaAltSegSexFolga, entrada: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">E. ALMOÇO</label>
                                            <input type="time" value={escalaAltSegSexFolga.entradaAlmoco} onChange={e => setEscalaAltSegSexFolga({...escalaAltSegSexFolga, entradaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">S. ALMOÇO</label>
                                            <input type="time" value={escalaAltSegSexFolga.saidaAlmoco} onChange={e => setEscalaAltSegSexFolga({...escalaAltSegSexFolga, saidaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">SAÍDA</label>
                                            <input type="time" value={escalaAltSegSexFolga.saida} onChange={e => setEscalaAltSegSexFolga({...escalaAltSegSexFolga, saida: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                    </div>
                                </div>
                                <div className="pl-3 border-l-2 border-teal-300 dark:border-teal-500/40">
                                    <label className="block text-[11px] font-bold text-teal-600 dark:text-teal-300 mb-2">Horário Sexta</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">ENTRADA</label>
                                            <input type="time" value={escalaAltSextaFolga.entrada} onChange={e => setEscalaAltSextaFolga({...escalaAltSextaFolga, entrada: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">E. ALMOÇO</label>
                                            <input type="time" value={escalaAltSextaFolga.entradaAlmoco} onChange={e => setEscalaAltSextaFolga({...escalaAltSextaFolga, entradaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">S. ALMOÇO</label>
                                            <input type="time" value={escalaAltSextaFolga.saidaAlmoco} onChange={e => setEscalaAltSextaFolga({...escalaAltSextaFolga, saidaAlmoco: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                        <div>
                                            <label className="block text-[9px] uppercase text-slate-400 font-semibold mb-0.5">SAÍDA</label>
                                            <input type="time" value={escalaAltSextaFolga.saida} onChange={e => setEscalaAltSextaFolga({...escalaAltSextaFolga, saida: e.target.value})} className="w-full px-2 py-1 bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded text-[11px] font-medium text-slate-700 dark:text-slate-100" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-rose-50 dark:bg-rose-500/10 p-4 rounded-xl border border-rose-100 dark:border-rose-500/25">
                             <label className="block text-[11px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider mb-2 flex items-center gap-1">Data Referência Inicial</label>
                             <p className="text-[10px] text-rose-600 dark:text-rose-300/80 mb-2">Informe a data de ALGUM SÁBADO que esse colaborador efetivamente trabalhou. O sistema usará essa data para intercalar e descobrir as semanas corretas infinitamente.</p>
                             <input type="date" required value={dataReferencia} onChange={e => setDataReferencia(e.target.value)} className="w-full px-3 py-2 bg-white dark:bg-[#0b142b] border border-rose-200 dark:border-rose-500/30 rounded text-sm font-bold text-rose-900 dark:text-rose-200 shadow-sm" />
                        </div>
                    </div>
                )}


                <div className="flex gap-3 mt-4">
                    {editingAuditorId && (
                        <button type="button" onClick={cancelEditAuditor} className="flex-1 py-3 bg-slate-100 dark:bg-[#132247] hover:bg-slate-200 dark:hover:bg-[#1a2e61] text-slate-600 dark:text-slate-200 rounded-lg font-bold transition-all cursor-pointer">
                            Cancelar Edição
                        </button>
                    )}
                    <button type="submit" className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold shadow-md transition-all cursor-pointer">
                      {editingAuditorId ? "Salvar Alterações" : "Cadastrar colaborador"}
                    </button>
                </div>
              </form>
            )}

            {activeTab === 'users' && (
              <form onSubmit={handleAddUser} className="space-y-4">
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 font-headline mb-4 flex items-center gap-2">
                  <Building className="w-5 h-5 text-blue-500 dark:text-blue-400" /> {editingUserId ? "Editar Acesso" : "Nova Conta de Acesso"}
                </h3>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Nome Completo</label>
                  <input type="text" value={userName} onChange={e => setUserName(e.target.value)} required className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-slate-700 dark:text-slate-100" placeholder="Ex: Gabriel Santos" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">E-mail</label>
                    <input type="email" value={userEmail} onChange={e => setUserEmail(e.target.value)} required className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-slate-700 dark:text-slate-100" placeholder="email@empresa.com" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">{editingUserId ? "Nova Senha (deixe vazio p/ manter)" : "Senha Provisória"}</label>
                    <input type="password" value={userPassword} onChange={e => setUserPassword(e.target.value)} required={!editingUserId} className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-slate-700 dark:text-slate-100" placeholder="******" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Nível de Permissão (Básico)</label>
                  <select value={userRole} onChange={e => setUserRole(e.target.value as any)} className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-slate-700 dark:text-slate-100">
                    <option value="viewer" className="dark:bg-[#0f1b38]">Visualizador Padrão</option>
                    <option value="estagiario_teste" className="dark:bg-[#0f1b38]">Estagiário (Teste)</option>
                    <option value="gerente" className="dark:bg-[#0f1b38]">Gerente</option>
                    <option value="admin" className="dark:bg-[#0f1b38]">Administração Total</option>
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Status da Credencial</label>
                    <select
                      value={userActive ? "ativo" : "inativo"}
                      onChange={e => setUserActive(e.target.value === "ativo")}
                      className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 text-sm font-bold transition-colors ${
                        userActive
                          ? "bg-emerald-50/50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 focus:ring-emerald-500"
                          : "bg-rose-50/50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-300 focus:ring-rose-500"
                      }`}
                    >
                      <option value="ativo" className="dark:bg-[#0f1b38] dark:text-slate-100">Ativo (Acesso Liberado)</option>
                      <option value="inativo" className="dark:bg-[#0f1b38] dark:text-slate-100">Inativo (Acesso Bloqueado)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Vincular Colaborador</label>
                    <select
                      value={userCollaboratorId}
                      onChange={e => setUserCollaboratorId(e.target.value)}
                      className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-semibold text-slate-700 dark:text-slate-100"
                    >
                      <option value="" className="dark:bg-[#0f1b38]">Nenhum vínculo</option>
                      {auditors.map(a => {
                        const isLinkedToOther = users.some(u => u.id !== editingUserId && u.collaborator_id === a.id);
                        return (
                          <option key={a.id} value={a.id} disabled={isLinkedToOther} className="dark:bg-[#0f1b38]">
                            {a.name} ({a.status}){isLinkedToOther ? " — Vinculado a outro usuário" : ""}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Acessos Permitidos (Módulos Específicos)</label>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 dark:bg-[#132247] p-4 rounded-lg border border-slate-200 dark:border-[#1e3264]">
                       {[
                         {id: 'import', label: 'Importação'}, 
                         {id: 'monitoring', label: 'Monitoramento da Equipe'}, 
                         {id: 'discrepancies', label: 'Divergências Técnicas'}, 
                         {id: 'attendance', label: 'Atrasos de Ponto'}, 
                         {id: 'ranking', label: 'Ranking Geral'}, 
                         {id: 'admin', label: 'Configurações e API'}
                       ].map(mod => (
                           <label key={mod.id} className="flex items-center gap-2 cursor-pointer">
                               <input type="checkbox" checked={userPermissions.includes(mod.id)} onChange={() => togglePermission(mod.id)} className="w-4 h-4 text-blue-600 rounded border-slate-300 dark:border-[#2a4585] dark:bg-[#0b142b] focus:ring-blue-500 focus:ring-2" />
                               <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{mod.label}</span>
                           </label>
                       ))}
                   </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2"><ImageIcon className="w-4 h-4"/> Foto de Perfil</label>
                    <label className="cursor-pointer bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 border border-transparent dark:border-blue-500/30 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shadow-sm">
                        + Anexar Foto
                        <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    const reader = new FileReader();
                                    reader.onload = async (ev) => {
                                        if (ev.target?.result) {
                                            const compressed = await compressImage(ev.target.result as string);
                                            setUserPhotoUrl(compressed);
                                        }
                                    };
                                    reader.readAsDataURL(file);
                                }
                                e.target.value = '';
                            }}
                        />
                    </label>
                  </div>
                  <div className="flex gap-4 items-center">
                    {userPhotoUrl ? (
                        <div className="relative w-12 h-12 shrink-0 group rounded-full overflow-hidden border-2 border-blue-100 dark:border-indigo-500/40 shadow-sm">
                            <img src={userPhotoUrl} alt="Preview" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer" onClick={() => setUserPhotoUrl("")} title="Remover Foto">
                                <Trash2 className="w-4 h-4 text-white" />
                            </div>
                        </div>
                    ) : (
                        <div className="w-12 h-12 shrink-0 rounded-full bg-slate-100 dark:bg-[#132247] border border-slate-200 dark:border-[#1e3264] flex items-center justify-center text-slate-400 dark:text-slate-500">
                            <ImageIcon className="w-5 h-5" />
                        </div>
                    )}
                    <input type="text" value={userPhotoUrl} onChange={e => setUserPhotoUrl(e.target.value)} className="w-full px-4 py-2 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-medium text-slate-700 dark:text-slate-100" placeholder="Ou cole a URL de uma imagem aqui..." />
                  </div>
                </div>
                <div className="flex gap-3 mt-4">
                    {editingUserId && (
                        <button type="button" onClick={cancelEditUser} className="flex-1 py-3 bg-slate-100 dark:bg-[#132247] hover:bg-slate-200 dark:hover:bg-[#1a2e61] text-slate-600 dark:text-slate-200 rounded-lg font-bold transition-all cursor-pointer">
                            Cancelar Edição
                        </button>
                    )}
                    <button type="submit" className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-md transition-all cursor-pointer">
                      {editingUserId ? "Salvar Alterações" : "Criar Credencial"}
                    </button>
                </div>
              </form>
            )}

            {activeTab === 'theme' && (
                <div className="space-y-6">
                   <div>
                     <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 font-headline mb-1 flex items-center gap-2">
                        <Palette className="w-5 h-5 text-indigo-600 dark:text-indigo-400" /> Aparência e Tema do Sistema
                     </h3>
                     <p className="text-xs text-slate-500 dark:text-slate-400">
                       Selecione o modo de visualização preferido. As preferências são aplicadas instantaneamente em todo o sistema.
                     </p>
                   </div>

                   <div className="p-5 sm:p-6 bg-slate-50/70 dark:bg-[#132247] border border-slate-200 dark:border-[#1e3264] rounded-2xl space-y-4">
                       <p className="text-xs font-black text-slate-400 dark:text-slate-400 uppercase tracking-widest">Tema Ativo</p>
                       
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                           <button
                             type="button"
                             onClick={() => setThemeMode(false)}
                             className={`p-4 rounded-xl border text-left transition-all flex items-start gap-4 cursor-pointer ${
                               !isDark
                                 ? 'border-indigo-500 bg-white shadow-md ring-2 ring-indigo-500/20'
                                 : 'border-slate-200 dark:border-[#1e3264] bg-white/60 dark:bg-[#0b142b] hover:bg-white dark:hover:bg-[#101e40]'
                             }`}
                           >
                             <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                               <Sun className="w-5 h-5" />
                             </div>
                             <div>
                               <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Modo Claro</p>
                               <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Interface limpa com contrastes nítidos e alta legibilidade diurna.</p>
                             </div>
                           </button>

                           <button
                             type="button"
                             onClick={() => setThemeMode(true)}
                             className={`p-4 rounded-xl border text-left transition-all flex items-start gap-4 cursor-pointer ${
                               isDark
                                 ? 'border-indigo-500 bg-[#0f1b38] shadow-md ring-2 ring-indigo-500/30'
                                 : 'border-slate-200 dark:border-[#1e3264] bg-white/60 dark:bg-[#0b142b] hover:bg-white dark:hover:bg-[#101e40]'
                             }`}
                           >
                             <div className="w-10 h-10 rounded-xl bg-indigo-950/60 border border-indigo-700/50 flex items-center justify-center text-indigo-400 shrink-0">
                               <Moon className="w-5 h-5" />
                             </div>
                             <div>
                               <p className="text-sm font-bold text-slate-800 dark:text-slate-100">Modo Escuro (Azul-Escuro)</p>
                               <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Paleta deep navy moderna, confortável aos olhos com hierarquia harmoniosa.</p>
                             </div>
                           </button>
                       </div>
                   </div>
                </div>
            )}

          </div>
        </div>

        {/* LIST SECTION */}
        {activeTab !== 'theme' && (
          <div className="xl:col-span-7 bg-white dark:bg-[#0f1b38] p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-[#1e3264] flex flex-col min-h-[500px]">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 font-headline">Cadastros Existentes</h3>
            <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                    type="text"
                    placeholder="Filtrar nesta lista..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-1.5 bg-slate-50 dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm text-slate-700 dark:text-slate-100"
                />
            </div>
          </div>

          <div className="overflow-y-auto pr-1 sm:pr-2 space-y-3 flex-1 custom-scrollbar">
            {/* TECH LIST */}
            {activeTab === 'techs' && (
                technicians.length === 0 ? (
                    <div className="text-center text-slate-400 dark:text-slate-500 mt-20"><Wrench className="w-12 h-12 mx-auto mb-3 opacity-20"/>Nenhum técnico cadastrado na base persistente.</div>
                ) : (
                    technicians.filter(t => t.name.toLowerCase().includes(searchTerm.toLowerCase())).map((t) => (
                        <div key={t.id} className="flex items-center justify-between p-4 border border-slate-100 dark:border-[#1e3264] bg-white dark:bg-[#132247]/60 rounded-xl hover:border-slate-300 dark:hover:border-indigo-500/40 hover:shadow-sm transition-all group">
                            <div className="min-w-0">
                                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-100 uppercase truncate">{t.name}</h4>
                                <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full mt-1 inline-block ${t.status === 'Ativo' ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-700/40 text-slate-500 dark:text-slate-400'}`}>{t.status}</span>
                            </div>
                            <div className="flex gap-2 ml-4 shrink-0">
                                <button onClick={() => startEditTech(t)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors cursor-pointer" title="Editar Técnico">
                                    <Edit2 className="w-4 h-4" />
                                </button>
                                <button onClick={() => deleteTech(t.id)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer" title="Remover Técnico">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))
                )
            )}

            {/* AUDITORS LIST */}
            {activeTab === 'auditors' && (
                auditors.length === 0 ? (
                    <div className="text-center text-slate-400 dark:text-slate-500 mt-20"><ShieldCheck className="w-12 h-12 mx-auto mb-3 opacity-20"/>Nenhum colaborador configurado com escala.</div>
                ) : (
                    auditors.filter(a => a.name.toLowerCase().includes(searchTerm.toLowerCase())).map((a) => (
                        <div key={a.id} className="flex items-center justify-between p-4 border border-slate-100 dark:border-[#1e3264] bg-white dark:bg-[#132247]/60 rounded-xl hover:border-slate-300 dark:hover:border-indigo-500/40 hover:shadow-sm transition-all group">
                            <div className="flex-1 min-w-0">
                                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-100 uppercase truncate">{a.name}</h4>
                                <div className="flex gap-2 mt-2 flex-wrap">
                                    <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full ${a.status === 'Ativo' ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' : 'bg-slate-100 dark:bg-slate-700/40 text-slate-500 dark:text-slate-400'}`}>{a.status}</span>
                                    
                                    {!a.tipoEscala || a.tipoEscala === "PADRAO" ? (
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-slate-500 dark:text-slate-300 bg-slate-50 dark:bg-[#0b142b] px-2 py-1 rounded border border-slate-100 dark:border-[#1e3264]">
                                            <Clock className="w-3 h-3 text-slate-400"/> Padrão: {a.escala.entrada} às {a.escala.saida}
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-2 py-1 rounded border border-amber-100 dark:border-amber-500/30">
                                            <CalendarDays className="w-3 h-3 text-amber-500 dark:text-amber-400"/> Escala Alternada (Sab Sim/Não)
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-2 ml-4 shrink-0">
                                <button onClick={() => startEditAuditor(a)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors cursor-pointer" title="Editar Escala">
                                    <Edit2 className="w-4 h-4" />
                                </button>
                                <button onClick={() => deleteAuditor(a.id)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer" title="Remover Escala">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))
                )
            )}

            {/* USERS LIST */}
            {activeTab === 'users' && (
                users.length === 0 ? (
                    <div className="text-center text-slate-400 dark:text-slate-500 mt-20"><Users className="w-12 h-12 mx-auto mb-3 opacity-20"/>Nenhum usuário configurado.</div>
                ) : (
                    users.filter(u => u.name.toLowerCase().includes(searchTerm.toLowerCase())).map((u) => {
                        const linkedAuditor = u.collaborator_id ? auditors.find(a => a.id === u.collaborator_id) : null;
                        const isUserActive = u.active !== false;

                        return (
                        <div key={u.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border rounded-xl hover:shadow-sm transition-all group ${isUserActive ? "border-slate-100 dark:border-[#1e3264] hover:border-slate-300 dark:hover:border-indigo-500/40 bg-white dark:bg-[#132247]/60" : "border-slate-200/80 dark:border-[#1e3264]/60 bg-slate-50/70 dark:bg-[#0b142b]/70 opacity-80"}`}>
                            <div className="flex items-center gap-4 min-w-0">
                                {u.photoUrl ? (
                                    <img src={u.photoUrl} alt="Avatar" className={`w-10 h-10 rounded-full object-cover ring-2 shrink-0 ${isUserActive ? "ring-slate-100 dark:ring-[#1e3264]" : "ring-slate-300 dark:ring-slate-700 grayscale"}`} />
                                ) : (
                                    <div className={`w-10 h-10 rounded-full border flex items-center justify-center font-bold shadow-sm shrink-0 ${isUserActive ? "border-blue-200 dark:border-blue-500/30 bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300" : "border-slate-300 dark:border-slate-600 bg-slate-200 dark:bg-slate-700/40 text-slate-500 dark:text-slate-400"}`}>
                                        {u.name.substring(0, 2).toUpperCase()}
                                    </div>
                                )}
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h4 className={`text-sm font-bold truncate ${isUserActive ? "text-slate-700 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}`}>{u.name}</h4>
                                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${isUserActive ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30" : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30"}`}>
                                        {isUserActive ? "Ativo" : "Inativo"}
                                      </span>
                                    </div>
                                    {u.email && <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{u.email}</p>}
                                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                      <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full inline-block ${u.role === 'admin' ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-100 dark:border-rose-500/30' : u.role === 'gerente' ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-100 dark:border-amber-500/30' : u.role === 'estagiario_teste' ? 'bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300 border border-violet-100 dark:border-violet-500/30' : 'bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-100 dark:border-blue-500/30'}`}>
                                        {u.role === 'estagiario_teste' ? 'Estagiário' : u.role}
                                      </span>
                                      {linkedAuditor ? (
                                        <span className="text-[10px] font-bold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 px-2 py-0.5 rounded-full inline-flex items-center gap-1" title={`Vinculado ao colaborador: ${linkedAuditor.name}`}>
                                          <ShieldCheck className="w-3 h-3 text-indigo-500 dark:text-indigo-400 shrink-0" />
                                          <span className="truncate max-w-[140px]">{linkedAuditor.name}</span>
                                        </span>
                                      ) : (
                                        <span className="text-[10px] text-slate-400 dark:text-slate-500 italic">Sem colaborador</span>
                                      )}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 sm:ml-4 shrink-0">
                                <button
                                  onClick={() => toggleUserActive(u.id)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                                    isUserActive
                                      ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300 hover:border-rose-200 dark:hover:border-rose-500/30"
                                      : "bg-slate-100 dark:bg-[#0b142b] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#1e3264] hover:bg-emerald-50 dark:hover:bg-emerald-500/15 hover:text-emerald-700 dark:hover:text-emerald-300 hover:border-emerald-200 dark:hover:border-emerald-500/30"
                                  }`}
                                  title={isUserActive ? "Clique para desativar credencial" : "Clique para ativar credencial"}
                                >
                                  <Power className="w-3 h-3" />
                                  {isUserActive ? "Desativar" : "Ativar"}
                                </button>
                                <button onClick={() => startEditUser(u)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-blue-50 dark:hover:bg-blue-500/15 hover:text-blue-500 dark:hover:text-blue-400 transition-colors cursor-pointer" title="Editar Usuário">
                                    <Edit2 className="w-4 h-4" />
                                </button>
                                <button onClick={() => deleteUser(u.id)} className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer" title="Remover Usuário">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                        );
                    })
                )
            )}
          </div>
        </div>
        )}

          </div>{/* end inner grid */}
        </div>{/* end flex-1 wrapper */}
      </div>{/* end layout wrapper */}
    </div>
  );
}
