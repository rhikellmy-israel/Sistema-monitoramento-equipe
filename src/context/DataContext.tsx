import React, { createContext, useContext, useState, ReactNode, useEffect, useRef } from "react";
import { AttendanceRecord, AuditorConfig, TechnicianConfig, UserConfig, RmaRecord, SchedulingRecord, ProductBaseRecord, ProductionEntry, EntradaSetorRecord, SaidaSetorRecord, Announcement } from "../types";
import { supabase } from "../lib/supabase";
import { loadFromCloud, saveToCloud, SaveProgressCallback } from "../lib/cloudStore";
import { normalizeDisplayName } from "../lib/nameAliasMap";
import { normalizeDateToISO } from "../lib/dateUtils";
import { calculateOfficialRanking, generateRankingAnnouncementData, getLatestActiveMonth } from "../lib/rankingCalculator";


export interface MonitoringRecord {
  import_id?: string;
  dia_da_semana: string;
  data_registro: string;
  funcionario: string;
  limpos: number;
  testados: number;
  observacao?: string;
}
export interface FechamentoRecord {
  import_id?: string;
  data_criacao: string;
  produto: string;
  descricao: string;
  mac: string;
  almoxarifado_origem: string;
  almoxarifado_destino: string;
  situacao: string;
  id_almoxarifado: string;
  data_confirmacao?: string;
  observacao?: string;
}
export interface ImportHistoryRecord {
  id: string;
  file_name: string;
  module: string;
  imported_by: string;
  created_at: string;
  users?: { name: string; email: string };
}

interface DataContextType {
  monitoringData: MonitoringRecord[];
  setMonitoringData: (data: MonitoringRecord[] | ((prev: MonitoringRecord[]) => MonitoringRecord[])) => void;
  fechamentoData: FechamentoRecord[];
  setFechamentoData: (data: FechamentoRecord[] | ((prev: FechamentoRecord[]) => FechamentoRecord[])) => void;
  attendanceData: AttendanceRecord[];
  setAttendanceData: (data: AttendanceRecord[] | ((prev: AttendanceRecord[]) => AttendanceRecord[])) => void;
  importHistory: ImportHistoryRecord[];
  setImportHistory: (data: ImportHistoryRecord[] | ((prev: ImportHistoryRecord[]) => ImportHistoryRecord[])) => void;
  
  rmaData: RmaRecord[];
  setRmaData: (data: RmaRecord[] | ((prev: RmaRecord[]) => RmaRecord[])) => void;
  
  schedulingData: SchedulingRecord[];
  setSchedulingData: (data: SchedulingRecord[] | ((prev: SchedulingRecord[]) => SchedulingRecord[])) => void;
  productsBase: ProductBaseRecord[];
  setProductsBase: (data: ProductBaseRecord[] | ((prev: ProductBaseRecord[]) => ProductBaseRecord[])) => void;
  productionEntries: ProductionEntry[];
  setProductionEntries: (data: ProductionEntry[] | ((prev: ProductionEntry[]) => ProductionEntry[])) => void;
  addProductionEntry: (entry: ProductionEntry) => Promise<boolean>;
  deleteProductionEntry: (id: string) => Promise<boolean>;
  updateProductionEntry: (id: string, data: Partial<ProductionEntry>) => void;
  
  entradasSetorData: EntradaSetorRecord[];
  setEntradasSetorData: (data: EntradaSetorRecord[] | ((prev: EntradaSetorRecord[]) => EntradaSetorRecord[])) => void;
  saidasSetorData: SaidaSetorRecord[];
  setSaidasSetorData: (data: SaidaSetorRecord[] | ((prev: SaidaSetorRecord[]) => SaidaSetorRecord[])) => void;
  commitImportBatch: (params: {
    moduleKey: "db_monitoringData" | "db_fechamentoData" | "db_attendanceData" | "db_rmaData" | "db_scheduling" | "db_products_base" | "db_entradasSetor" | "db_saidasSetor";
    historyEntry: ImportHistoryRecord;
    rows: any[];
    onProgress?: SaveProgressCallback;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteImportBatch: (importId: string) => Promise<{ ok: boolean; error?: string }>;

  announcements: Announcement[];
  setAnnouncements: (data: Announcement[] | ((prev: Announcement[]) => Announcement[])) => void;
  addAnnouncement: (ann: Omit<Announcement, "id" | "created_at"> & { id?: string }) => void;
  updateAnnouncement: (id: string, data: Partial<Announcement>) => void;
  deleteAnnouncement: (id: string) => void;
  markAnnouncementAsRead: (id: string, userKey: string) => void;

  users: UserConfig[];
  setUsers: (users: UserConfig[] | ((prev: UserConfig[]) => UserConfig[])) => void;
  technicians: TechnicianConfig[];
  setTechnicians: (techs: TechnicianConfig[] | ((prev: TechnicianConfig[]) => TechnicianConfig[])) => void;
  auditors: AuditorConfig[];
  setAuditors: (auds: AuditorConfig[] | ((prev: AuditorConfig[]) => AuditorConfig[])) => void;
  
  currentUser: UserConfig | null;
  setCurrentUser: (user: UserConfig | null) => void;
  authLoading: boolean;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
  const [monitoringData, setMonitoringData] = useState<MonitoringRecord[]>([]);
  const [fechamentoData, setFechamentoData] = useState<FechamentoRecord[]>([]);
  const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
  const [importHistory, setImportHistory] = useState<ImportHistoryRecord[]>([]);
  const [rmaData, setRmaData] = useState<RmaRecord[]>([]);

  const [schedulingData, setSchedulingData] = useState<SchedulingRecord[]>([]);
  const [productsBase, setProductsBase] = useState<ProductBaseRecord[]>([]);
  const [productionEntries, setProductionEntries] = useState<ProductionEntry[]>([]);

  const [entradasSetorData, setEntradasSetorData] = useState<EntradaSetorRecord[]>([]);
  const [saidasSetorData, setSaidasSetorData] = useState<SaidaSetorRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const addProductionEntry = async (entry: ProductionEntry): Promise<boolean> => {
    try {
      // 1. Busca os registros mais recentes salvos no Supabase app_store (suportando chunks)
      const remoteRes = await loadFromCloud<ProductionEntry[]>("db_production_entries", []);
      const remoteEntries = remoteRes.fromCloud && Array.isArray(remoteRes.data) ? remoteRes.data : [];

      // 2. Executa o merge atômico baseado em ID único para evitar perda/sobrescrita por múltiplos envios simultâneos
      const map = new Map<string, ProductionEntry>();
      productionEntries.forEach(e => map.set(e.id, e));
      remoteEntries.forEach(e => map.set(e.id, e));
      map.set(entry.id, entry);

      const merged = Array.from(map.values()).sort((a, b) => 
        new Date(b.created_at || b.date).getTime() - new Date(a.created_at || a.date).getTime()
      );

      // 3. Grava no banco (com chunking automático se necessário) e valida confirmação real
      const saveRes = await saveToCloud("db_production_entries", merged);

      if (!saveRes.ok) {
        console.error("[addProductionEntry] Erro de gravação no Supabase:", saveRes.error);
        return false;
      }

      // 4. Atualiza estado local e ref de controle
      initialValuesRef.current["db_production_entries"] = JSON.stringify(merged);
      setProductionEntries(merged);

      return true;
    } catch (err) {
      console.error("[addProductionEntry] Exceção durante envio:", err);
      return false;
    }
  };

  const deleteProductionEntry = async (id: string): Promise<boolean> => {
    try {
      // 1. Atualização imediata no estado local para feedback instantâneo na UI
      setProductionEntries(prev => prev.filter(e => e.id !== id));

      // 2. Busca o estado mais recente no Supabase app_store
      const remoteRes = await loadFromCloud<ProductionEntry[]>("db_production_entries", []);
      const remoteEntries = Array.isArray(remoteRes.data) ? remoteRes.data : [];

      // 3. Remove o registro tanto da lista remota quanto local
      const updatedRemote = remoteEntries.filter(e => e.id !== id);

      // 4. Salva a lista filtrada definitivamente no Supabase
      const saveRes = await saveToCloud("db_production_entries", updatedRemote);

      if (!saveRes.ok) {
        console.error("[deleteProductionEntry] Erro ao deletar no Supabase:", saveRes.error);
      }

      // 5. Atualiza o snapshot de controle com a versão limpa
      initialValuesRef.current["db_production_entries"] = JSON.stringify(updatedRemote);

      // 6. Confirma o estado local limpo
      setProductionEntries(prev => prev.filter(e => e.id !== id));
      return true;
    } catch (err) {
      console.error("[deleteProductionEntry] Exceção ao excluir:", err);
      setProductionEntries(prev => prev.filter(e => e.id !== id));
      return false;
    }
  };

  const updateProductionEntry = (id: string, data: Partial<ProductionEntry>) => {
    setProductionEntries(prev => prev.map(e => e.id === id ? { ...e, ...data } : e));
  };

  const addAnnouncement = (ann: Omit<Announcement, "id" | "created_at"> & { id?: string }) => {
    const newAnn: Announcement = {
      ...ann,
      id: ann.id || `ann-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      created_at: new Date().toISOString(),
      published_at: ann.published_at || (ann.status === "ativo" ? new Date().toISOString() : undefined),
      visualizacoes: ann.visualizacoes || 0,
      lido_por: ann.lido_por || [],
    };
    setAnnouncements(prev => [newAnn, ...(Array.isArray(prev) ? prev : [])]);
  };

  const updateAnnouncement = (id: string, data: Partial<Announcement>) => {
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, ...data } : a));
  };

  const deleteAnnouncement = (id: string) => {
    setAnnouncements(prev => prev.filter(a => a.id !== id));
  };

  const markAnnouncementAsRead = (id: string, userKey: string) => {
    if (!userKey) return;
    setAnnouncements(prev => prev.map(a => {
      if (a.id === id) {
        const alreadyRead = (a.lido_por || []).includes(userKey);
        if (!alreadyRead) {
          const updatedLido = [...(a.lido_por || []), userKey];
          return {
            ...a,
            lido_por: updatedLido,
            visualizacoes: (a.visualizacoes || 0) + 1,
          };
        }
      }
      return a;
    }));
  };

  const [users, setUsers] = useState<UserConfig[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianConfig[]>([]);
  const [auditors, setAuditors] = useState<AuditorConfig[]>([]);
  
  const [currentUser, setCurrentUser] = useState<UserConfig | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isLoaded, setIsLoaded] = useState(false);
  const initialValuesRef = useRef<Record<string, string>>({});

  // Inicializa o banco na NUVEM ao ligar o app
  useEffect(() => {
    const loadSafe = async <T,>(key: string, defaultValue: T) => {
      const res = await loadFromCloud<T>(key, defaultValue);
      if (
        res.fromCloud &&
        res.cloudMissing &&
        res.data !== undefined &&
        res.data !== null &&
        (Array.isArray(res.data) ? res.data.length > 0 : true)
      ) {
        await saveToCloud(key, res.data);
      }
      return res;
    };

    const initializeDataSystem = async () => {
        // Carrega o histórico de importações primeiro para validação de lotes
        const historyRes = await loadSafe("db_importHistory", [] as ImportHistoryRecord[]);
        const loadedImportHistory = Array.isArray(historyRes.data) ? historyRes.data : [];
        setImportHistory(loadedImportHistory);
        initialValuesRef.current["db_importHistory"] = JSON.stringify(loadedImportHistory);

        const validHistoryIds = new Set(loadedImportHistory.map((h: any) => h.id));
        const hasFechamentoImport = loadedImportHistory.some((h: any) => h.module === 'fechamento');

        const monitoringRes = await loadSafe("db_monitoringData", [] as MonitoringRecord[]);
        const loadedMonitoring = Array.isArray(monitoringRes.data) ? monitoringRes.data : [];
        setMonitoringData(loadedMonitoring);
        initialValuesRef.current["db_monitoringData"] = JSON.stringify(loadedMonitoring);

        const fechamentoRes = await loadSafe("db_fechamentoData", [] as FechamentoRecord[]);
        const loadedFechamento = Array.isArray(fechamentoRes.data) ? fechamentoRes.data : [];
        // Se não há importação de fechamento no histórico (confirmado pela nuvem), permanece zerado.
        let sanitizedFechamento: FechamentoRecord[] = [];
        if (!historyRes.fromCloud) {
            sanitizedFechamento = loadedFechamento;
        } else if (hasFechamentoImport) {
            sanitizedFechamento = loadedFechamento.filter((r: any) => r.import_id && validHistoryIds.has(r.import_id));
        } else if (fechamentoRes.fromCloud && loadedFechamento.length > 0) {
            await saveToCloud("db_fechamentoData", []);
        }

        setFechamentoData(sanitizedFechamento);
        initialValuesRef.current["db_fechamentoData"] = JSON.stringify(sanitizedFechamento);

        const attendanceRes = await loadSafe("db_attendanceData", [] as AttendanceRecord[]);
        const loadedAttendance = Array.isArray(attendanceRes.data) ? attendanceRes.data : [];
        setAttendanceData(loadedAttendance);
        initialValuesRef.current["db_attendanceData"] = JSON.stringify(loadedAttendance);

        const rmaRes = await loadSafe("db_rmaData", [] as RmaRecord[]);
        const loadedRma = Array.isArray(rmaRes.data) ? rmaRes.data : [];
        setRmaData(loadedRma);
        initialValuesRef.current["db_rmaData"] = JSON.stringify(loadedRma);

        const schedulingRes = await loadSafe("db_scheduling", [] as SchedulingRecord[]);
        const loadedScheduling = Array.isArray(schedulingRes.data) ? schedulingRes.data : [];
        setSchedulingData(loadedScheduling);
        initialValuesRef.current["db_scheduling"] = JSON.stringify(loadedScheduling);

        const productsBaseRes = await loadSafe("db_products_base", [] as ProductBaseRecord[]);
        const loadedProductsBase = Array.isArray(productsBaseRes.data) ? productsBaseRes.data : [];
        setProductsBase(loadedProductsBase);
        initialValuesRef.current["db_products_base"] = JSON.stringify(loadedProductsBase);

        const productionRes = await loadSafe("db_production_entries", [] as ProductionEntry[]);
        const loadedProductionEntries = Array.isArray(productionRes.data) ? productionRes.data : [];
        setProductionEntries(loadedProductionEntries);
        initialValuesRef.current["db_production_entries"] = JSON.stringify(loadedProductionEntries);

        const hasEntradasImport = loadedImportHistory.some((h: any) => h.module === 'entradas_setor');
        const entradasRes = await loadSafe("db_entradasSetor", [] as EntradaSetorRecord[]);
        const loadedEntradas = Array.isArray(entradasRes.data) ? entradasRes.data : [];
        let sanitizedEntradas: EntradaSetorRecord[] = [];
        if (!historyRes.fromCloud) {
            sanitizedEntradas = loadedEntradas;
        } else if (hasEntradasImport) {
            sanitizedEntradas = loadedEntradas.filter((r: any) => r.import_id && validHistoryIds.has(r.import_id));
        } else if (entradasRes.fromCloud && loadedEntradas.length > 0) {
            await saveToCloud("db_entradasSetor", []);
        }

        setEntradasSetorData(sanitizedEntradas);
        initialValuesRef.current["db_entradasSetor"] = JSON.stringify(sanitizedEntradas);

        const hasSaidasImport = loadedImportHistory.some((h: any) => h.module === 'saidas_setor');
        const saidasRes = await loadSafe("db_saidasSetor", [] as SaidaSetorRecord[]);
        const loadedSaidas = Array.isArray(saidasRes.data) ? saidasRes.data : [];
        let sanitizedSaidas: SaidaSetorRecord[] = [];
        if (!historyRes.fromCloud) {
            sanitizedSaidas = loadedSaidas;
        } else if (hasSaidasImport) {
            sanitizedSaidas = loadedSaidas.filter((r: any) => r.import_id && validHistoryIds.has(r.import_id));
            if (saidasRes.fromCloud && sanitizedSaidas.length !== loadedSaidas.length) {
                await saveToCloud("db_saidasSetor", sanitizedSaidas);
            }
        } else if (saidasRes.fromCloud && loadedSaidas.length > 0) {
            await saveToCloud("db_saidasSetor", []);
        }

        setSaidasSetorData(sanitizedSaidas);
        initialValuesRef.current["db_saidasSetor"] = JSON.stringify(sanitizedSaidas);

        const announcementsRes = await loadSafe("db_announcements", [] as Announcement[]);
        const loadedAnnouncements = Array.isArray(announcementsRes.data) ? announcementsRes.data : [];
        setAnnouncements(loadedAnnouncements);
        initialValuesRef.current["db_announcements"] = JSON.stringify(loadedAnnouncements);

        const techniciansRes = await loadSafe("db_technicians", [] as TechnicianConfig[]);
        const loadedTechnicians = Array.isArray(techniciansRes.data) ? techniciansRes.data : [];
        setTechnicians(loadedTechnicians);
        initialValuesRef.current["db_technicians"] = JSON.stringify(loadedTechnicians);

        // Perfil administrativo fake
        const defaultUsers = [{ 
          id: "mock-id-admin", 
          name: "Administrativo Local", 
          email: "rhikellmyisrael28@gmail.com", 
          password: "", 
          role: "admin", 
          active: true, 
          permissions: [] 
        }];
        const usersRes = await loadSafe("db_users", defaultUsers as UserConfig[]);
        const loadedUsers = Array.isArray(usersRes.data) ? usersRes.data : defaultUsers;
        setUsers(loadedUsers);
        initialValuesRef.current["db_users"] = JSON.stringify(loadedUsers);

        // Injeta TESTE COLABORADOR 1 se lista vier vazia
        const auditorsRes = await loadSafe("db_auditors", [] as AuditorConfig[]);
        const loadedAuditors = Array.isArray(auditorsRes.data) ? [...auditorsRes.data] : [];
        if (loadedAuditors.length === 0) {
            loadedAuditors.push({
                id: "colab-teste-1", 
                name: "TESTE COLABORADOR 1", 
                status: "Ativo",
                tipoEscala: "PADRAO",
                escala: { entrada: "08:00", entradaAlmoco: "12:00", saidaAlmoco: "13:00", saida: "18:00" }
            });
        }
        setAuditors(loadedAuditors);
        initialValuesRef.current["db_auditors"] = JSON.stringify(loadedAuditors);

        // Login persistente com validação estrita de status ativo
        const mockEmail = localStorage.getItem("mock_auth_email")?.trim().toLowerCase();
        const foundUser = loadedUsers.find((u: UserConfig) => u.email?.trim().toLowerCase() === mockEmail);
        
        if (foundUser) {
            if (foundUser.active === false) {
                localStorage.removeItem("mock_auth_email");
                setCurrentUser(null);
            } else {
                setCurrentUser(foundUser);
            }
        } else if (mockEmail === "rhikellmyisrael28@gmail.com") {
            const adminConfig = loadedUsers.find((u: UserConfig) => u.email?.trim().toLowerCase() === "rhikellmyisrael28@gmail.com");
            if (adminConfig && adminConfig.active === false) {
                localStorage.removeItem("mock_auth_email");
                setCurrentUser(null);
            } else {
                setCurrentUser(adminConfig || defaultUsers[0]);
            }
        } else {
            setCurrentUser(null);
        }

        setIsLoaded(true);
        setAuthLoading(false);
    };

    initializeDataSystem();
  }, []);

  // Gerador de Comunicados Automáticos de Ranking Mensal (Idempotente & 100% Oficial)
  useEffect(() => {
    if (!isLoaded) return;

    const activeMonth = getLatestActiveMonth(productionEntries, monitoringData);
    if (!activeMonth.monthKey) return;

    const autoId = `auto-ranking-${activeMonth.monthKey}`;
    const alreadyGenerated = announcements.some(
      a => a.id === autoId || (a.is_automatico && a.ranking_ref_date === activeMonth.monthKey)
    );

    const monthlyRanking = calculateOfficialRanking({
      productionEntries,
      monitoringData,
      attendanceData,
      auditors,
      users,
      filterMode: "Mes",
      filterValue: activeMonth.monthKey,
    });

    if (monthlyRanking.length > 0 && monthlyRanking[0].score > 0) {
      const rankData = generateRankingAnnouncementData(monthlyRanking, activeMonth.label);

      if (!alreadyGenerated) {
        const autoAnnouncement: Announcement = {
          id: autoId,
          tipo: "ranking",
          titulo: rankData.titulo,
          mensagem: rankData.mensagem,
          autor: "Sistema SLT",
          autor_foto: rankData.leaderPhoto,
          created_at: new Date().toISOString(),
          published_at: new Date().toISOString(),
          status: "ativo",
          destinatarios: "todos",
          is_automatico: true,
          ranking_ref_date: activeMonth.monthKey,
          prioridade: "alta",
          visualizacoes: 0,
          lido_por: [],
          ranking_leader_name: rankData.firstPlace?.name,
          ranking_leader_photo: rankData.leaderPhoto,
          ranking_leader_score: rankData.firstPlace?.score,
          ranking_runner_up_name: rankData.secondPlace?.name,
          ranking_runner_up_photo: rankData.runnerUpPhoto,
          ranking_runner_up_score: rankData.secondPlace?.score,
          ranking_diff: rankData.diff,
        };

        // Remove any outdated auto-ranking announcements and insert the new official one
        setAnnouncements(prev => [
          autoAnnouncement,
          ...(Array.isArray(prev) ? prev.filter(a => !a.is_automatico) : [])
        ]);
      }
    }
  }, [isLoaded, productionEntries, monitoringData, attendanceData, auditors, users, announcements]);



  // Sincronizadores Dinâmicos para a Nuvem Supabase (suporta lotes automáticos sem estourar timeout/localStorage)
  const saveSafe = async (key: string, value: any) => {
      if (!isLoaded) return;
      const strValue = JSON.stringify(value);
      if (strValue === initialValuesRef.current[key]) {
          return;
      }

      const res = await saveToCloud(key, value);
      if (res.ok) {
          initialValuesRef.current[key] = strValue;
      } else {
          console.error(`[saveSafe] Erro salvando ${key} na nuvem:`, res.error);
      }
  };

  type BatchKey = "db_monitoringData" | "db_fechamentoData" | "db_attendanceData" | "db_rmaData" | "db_scheduling" | "db_products_base" | "db_entradasSetor" | "db_saidasSetor";

  const getDatasetEntry = (moduleKey: BatchKey): { current: any[]; setter: (v: any) => void } => {
      switch (moduleKey) {
          case "db_monitoringData": return { current: monitoringData, setter: setMonitoringData };
          case "db_fechamentoData": return { current: fechamentoData, setter: setFechamentoData };
          case "db_attendanceData": return { current: attendanceData, setter: setAttendanceData };
          case "db_rmaData": return { current: rmaData, setter: setRmaData };
          case "db_scheduling": return { current: schedulingData, setter: setSchedulingData };
          case "db_products_base": return { current: productsBase, setter: setProductsBase };
          case "db_entradasSetor": return { current: entradasSetorData, setter: setEntradasSetorData };
          case "db_saidasSetor": return { current: saidasSetorData, setter: setSaidasSetorData };
      }
  };

  const commitImportBatch: DataContextType["commitImportBatch"] = async ({ moduleKey, historyEntry, rows, onProgress }) => {
      const { current, setter } = getDatasetEntry(moduleKey);
      const nextRows = [...rows, ...(Array.isArray(current) ? current : [])];

      // 1. Grava primeiro os registros da importação e confirma persistência na nuvem
      const dataRes = await saveToCloud(moduleKey, nextRows, onProgress);
      if (!dataRes.ok) {
          return { ok: false, error: dataRes.error || "Falha ao gravar registros no banco de dados." };
      }

      // 2. Só registra no histórico após os dados estarem salvos no banco
      const nextHistory = [historyEntry, ...(Array.isArray(importHistory) ? importHistory : [])];
      const historyRes = await saveToCloud("db_importHistory", nextHistory);
      if (!historyRes.ok) {
          return { ok: false, error: historyRes.error || "Falha ao registrar histórico da importação." };
      }

      initialValuesRef.current[moduleKey] = JSON.stringify(nextRows);
      initialValuesRef.current["db_importHistory"] = JSON.stringify(nextHistory);
      setter(nextRows);
      setImportHistory(nextHistory);
      return { ok: true };
  };

  const deleteImportBatch: DataContextType["deleteImportBatch"] = async (importId) => {
      const targetKeys: BatchKey[] = [
          "db_monitoringData",
          "db_fechamentoData",
          "db_attendanceData",
          "db_scheduling",
          "db_products_base",
          "db_entradasSetor",
          "db_saidasSetor",
      ];

      for (const key of targetKeys) {
          const { current, setter } = getDatasetEntry(key);
          const arr = Array.isArray(current) ? current : [];
          const filtered = arr.filter((r: any) => r.import_id !== importId);
          if (filtered.length !== arr.length) {
              const saveRes = await saveToCloud(key, filtered);
              if (!saveRes.ok) {
                  return { ok: false, error: saveRes.error || `Falha ao limpar registros em ${key}.` };
              }
              initialValuesRef.current[key] = JSON.stringify(filtered);
              setter(filtered);
          }
      }

      const nextHistory = (Array.isArray(importHistory) ? importHistory : []).filter((h) => h.id !== importId);

      if (!nextHistory.some((h) => h.module === "fechamento")) {
          const clearRes = await saveToCloud("db_fechamentoData", []);
          if (!clearRes.ok) return { ok: false, error: clearRes.error || "Falha ao limpar Fechamento Mês." };
          initialValuesRef.current["db_fechamentoData"] = "[]";
          setFechamentoData([]);
      }
      if (!nextHistory.some((h) => h.module === "entradas_setor")) {
          const clearRes = await saveToCloud("db_entradasSetor", []);
          if (!clearRes.ok) return { ok: false, error: clearRes.error || "Falha ao limpar Entradas no Setor." };
          initialValuesRef.current["db_entradasSetor"] = "[]";
          setEntradasSetorData([]);
      }
      if (!nextHistory.some((h) => h.module === "saidas_setor")) {
          const clearRes = await saveToCloud("db_saidasSetor", []);
          if (!clearRes.ok) return { ok: false, error: clearRes.error || "Falha ao limpar Saídas do Setor." };
          initialValuesRef.current["db_saidasSetor"] = "[]";
          setSaidasSetorData([]);
      }

      const historyRes = await saveToCloud("db_importHistory", nextHistory);
      if (!historyRes.ok) {
          return { ok: false, error: historyRes.error || "Falha ao atualizar histórico de importações." };
      }
      initialValuesRef.current["db_importHistory"] = JSON.stringify(nextHistory);
      setImportHistory(nextHistory);
      return { ok: true };
  };

  useEffect(() => { saveSafe("db_monitoringData", monitoringData); }, [monitoringData, isLoaded]);
  useEffect(() => { saveSafe("db_fechamentoData", fechamentoData); }, [fechamentoData, isLoaded]);
  useEffect(() => { saveSafe("db_attendanceData", attendanceData); }, [attendanceData, isLoaded]);
  useEffect(() => { saveSafe("db_importHistory", importHistory); }, [importHistory, isLoaded]);
  useEffect(() => { saveSafe("db_rmaData", rmaData); }, [rmaData, isLoaded]);

  useEffect(() => { saveSafe("db_scheduling", schedulingData); }, [schedulingData, isLoaded]);
  useEffect(() => { saveSafe("db_products_base", productsBase); }, [productsBase, isLoaded]);
  useEffect(() => { saveSafe("db_production_entries", productionEntries); }, [productionEntries, isLoaded]);
  useEffect(() => { saveSafe("db_entradasSetor", entradasSetorData); }, [entradasSetorData, isLoaded]);
  useEffect(() => { saveSafe("db_saidasSetor", saidasSetorData); }, [saidasSetorData, isLoaded]);
  useEffect(() => { saveSafe("db_announcements", announcements); }, [announcements, isLoaded]);
  useEffect(() => { saveSafe("db_users", users); }, [users, isLoaded]);
  useEffect(() => { saveSafe("db_technicians", technicians); }, [technicians, isLoaded]);
  useEffect(() => { saveSafe("db_auditors", auditors); }, [auditors, isLoaded]);

  // Se o usuário logado for desativado, encerra imediatamente a sessão
  useEffect(() => {
    if (currentUser) {
      const refreshed = users.find(u => u.id === currentUser.id || (u.email && u.email.toLowerCase() === currentUser.email?.toLowerCase()));
      if (refreshed) {
        if (refreshed.active === false) {
          localStorage.removeItem("mock_auth_email");
          setCurrentUser(null);
        } else if (JSON.stringify(refreshed) !== JSON.stringify(currentUser)) {
          setCurrentUser(refreshed);
        }
      }
    }
  }, [users, currentUser]);

  // ─── REALTIME + POLLING: Sincronização em Tempo Real de Comunicados ─────────
  // Combina Supabase Realtime (WebSocket) com Polling leve (cada 6s) para garantir
  // que o comunicado chegue instantaneamente em TODAS as telas (mobile, desktop, offline->online)
  // SEM NECESSITAR DE REFRESH / F5 OU RECARREGAMENTO DE PÁGINA.
  useEffect(() => {
    if (!isLoaded) return;

    const fetchLatestAnnouncements = async () => {
      try {
        const { data, error } = await supabase
          .from("app_store")
          .select("value")
          .eq("key", "db_announcements")
          .maybeSingle();

        if (error || !data || data.value === null) return;

        const parsed: Announcement[] = typeof data.value === "string"
          ? JSON.parse(data.value)
          : data.value;

        if (Array.isArray(parsed)) {
          const strParsed = JSON.stringify(parsed);
          setAnnouncements(prev => {
            const strPrev = JSON.stringify(prev);
            if (strParsed === strPrev) return prev;

            const remoteIds = new Set(parsed.map((a: Announcement) => a.id));
            const localAutoOnly = Array.isArray(prev)
              ? prev.filter(a => a.is_automatico && !remoteIds.has(a.id))
              : [];

            const merged = [...parsed, ...localAutoOnly];
            try {
              localStorage.setItem("db_announcements", JSON.stringify(merged));
            } catch (_) {}
            return merged;
          });
        }
      } catch (err) {
        console.warn("[Announcements Sync] Erro no polling de comunicados:", err);
      }
    };

    // 1. Supabase Realtime WebSocket subscription
    const channel = supabase
      .channel("realtime-announcements-sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "app_store",
          filter: "key=eq.db_announcements",
        },
        () => {
          fetchLatestAnnouncements();
        }
      )
      .subscribe();

    // 2. Polling Fallback (a cada 6 segundos)
    const interval = setInterval(fetchLatestAnnouncements, 6000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [isLoaded]);

  // ─── REALTIME + POLLING: Sincronização em Tempo Real de Produção ──────────────
  useEffect(() => {
    if (!isLoaded) return;

    const fetchLatestProductionEntries = async () => {
      try {
        const res = await loadFromCloud<ProductionEntry[]>("db_production_entries", []);
        if (!res.fromCloud || !Array.isArray(res.data)) return;

        const strParsed = JSON.stringify(res.data);
        if (strParsed !== initialValuesRef.current["db_production_entries"]) {
          initialValuesRef.current["db_production_entries"] = strParsed;
          setProductionEntries(res.data);
        }
      } catch (err) {
        console.warn("[Production Sync] Erro no polling de produções:", err);
      }
    };

    const channel = supabase
      .channel("realtime-production-entries-sync")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "app_store",
          filter: "key=eq.db_production_entries",
        },
        () => {
          fetchLatestProductionEntries();
        }
      )
      .subscribe();

    const interval = setInterval(fetchLatestProductionEntries, 5000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [isLoaded]);
  // ────────────────────────────────────────────────────────────────────────────


  // Sync profile edits
  useEffect(() => {
    if (currentUser && isLoaded) {
      const localProfile = users.find(u => u.email === currentUser.email);
      if (localProfile) {
        if (JSON.stringify(currentUser) !== JSON.stringify(localProfile)) {
          setCurrentUser(localProfile);
        }
      }
    }
  }, [users, currentUser, isLoaded]);

  return (
    <DataContext.Provider value={{ 
      monitoringData, setMonitoringData,
      fechamentoData, setFechamentoData,
      attendanceData, setAttendanceData,
      importHistory, setImportHistory,
      rmaData, setRmaData,

      schedulingData, setSchedulingData,
      productsBase, setProductsBase,
      productionEntries, setProductionEntries, addProductionEntry, deleteProductionEntry, updateProductionEntry,
      entradasSetorData, setEntradasSetorData,
      saidasSetorData, setSaidasSetorData,
      commitImportBatch, deleteImportBatch,
      announcements, setAnnouncements, addAnnouncement, updateAnnouncement, deleteAnnouncement, markAnnouncementAsRead,
      users, setUsers,
      technicians, setTechnicians,
      auditors, setAuditors,
      currentUser, setCurrentUser,
      authLoading
    }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error("useData must be used within a DataProvider");
  }
  return context;
}
