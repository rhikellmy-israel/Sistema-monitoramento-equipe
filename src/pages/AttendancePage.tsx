import React, { useMemo, useState } from "react";
import {
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle2,
  TrendingDown,
  Timer,
  AlertTriangle,
  FileX2,
  Plus,
  X,
  Edit2,
  Trash2,
  Users
} from "lucide-react";
import { cn } from "../lib/utils";
import { useData } from "../context/DataContext";
import { AttendanceRecord } from "../types";
import DateFilter from "../components/DateFilter";
import { DateFilterMode, isDateMatch, formatToBR, normalizeDateToISO } from "../lib/dateUtils";

export default function AttendanceView() {
  const { attendanceData, setAttendanceData, auditors, users } = useData();
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Filtros
  const [filterMode, setFilterMode] = useState<DateFilterMode>("Todas");
  const [filterValue, setFilterValue] = useState("");
  const [filterFuncionario, setFilterFuncionario] = useState("Todos");

  // Form State
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    DATA_REGISTRO: "",
    COLABORADOR: "",
    STATUS: "ATRASO",
    MINUTOS_ATRASO: "",
    DIAS_ATESTADO: 1,
    ENTRADA: "",
    ENTRADA_ALMOÇO: "",
    SAIDA_ALMOÇO: "",
    SAIDA: "",
    OBERVAÇÃO: ""
  });

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const clearForm = () => {
    setFormData({
      DATA_REGISTRO: "",
      COLABORADOR: "",
      STATUS: "ATRASO",
      MINUTOS_ATRASO: "",
      DIAS_ATESTADO: 1,
      ENTRADA: "",
      ENTRADA_ALMOÇO: "",
      SAIDA_ALMOÇO: "",
      SAIDA: "",
      OBERVAÇÃO: ""
    });
    setEditingIndex(null);
  };

  const handleEdit = (item: any, originalIndex: number) => {
      setFormData({
          DATA_REGISTRO: normalizeDateToISO(item.DATA_REGISTRO) || "",
          COLABORADOR: item.COLABORADOR,
          STATUS: item.STATUS,
          MINUTOS_ATRASO: item.MINUTOS_ATRASO?.toString() || "",
          DIAS_ATESTADO: item.DIAS_ATESTADO || 1,
          ENTRADA: item.ENTRADA || "",
          ENTRADA_ALMOÇO: item.ENTRADA_ALMOÇO || "",
          SAIDA_ALMOÇO: item.SAIDA_ALMOÇO || "",
          SAIDA: item.SAIDA || "",
          OBERVAÇÃO: item.OBERVAÇÃO || ""
      });
      setEditingIndex(originalIndex);
      setIsModalOpen(true);
  };

  const handleDelete = (originalIndex: number) => {
      if (window.confirm("Tem certeza que deseja apagar este registro de ponto?")) {
          const newData = [...attendanceData];
          newData.splice(originalIndex, 1);
          setAttendanceData(newData);
      }
  };

  const handleSave = () => {
    if (!formData.DATA_REGISTRO || !formData.COLABORADOR || !formData.STATUS) {
        alert("Preencha ao menos Data, Colaborador e Status.");
        return;
    }

    if (formData.STATUS === "ATRASO" && !formData.MINUTOS_ATRASO && !formData.ENTRADA) {
        alert("Preencha os minutos de atraso ou os horários de entrada e saída.");
        return;
    }

    const selectedAuditor = auditors.find(a => a.name.toUpperCase().trim() === formData.COLABORADOR.toUpperCase().trim());
    const linkedUser = users.find(u => 
      (selectedAuditor && u.collaborator_id === selectedAuditor.id) ||
      (selectedAuditor && u.name.toUpperCase().trim() === selectedAuditor.name.toUpperCase().trim())
    );

    const newRecord: AttendanceRecord = {
        DATA_REGISTRO: formData.DATA_REGISTRO,
        COLABORADOR: formData.COLABORADOR,
        STATUS: formData.STATUS,
        MINUTOS_ATRASO: formData.STATUS === "ATRASO" && formData.MINUTOS_ATRASO ? Number(formData.MINUTOS_ATRASO) : undefined,
        DIAS_ATESTADO: formData.STATUS === "ATESTADO" ? Number(formData.DIAS_ATESTADO) : undefined,
        ENTRADA: formData.ENTRADA,
        ENTRADA_ALMOÇO: formData.ENTRADA_ALMOÇO,
        SAIDA_ALMOÇO: formData.SAIDA_ALMOÇO,
        SAIDA: formData.SAIDA,
        OBERVAÇÃO: formData.OBERVAÇÃO,
        user_id: linkedUser?.id
    };

    if (editingIndex !== null) {
        const newData = [...attendanceData];
        newData[editingIndex] = {
            ...attendanceData[editingIndex],
            ...newRecord,
            user_id: linkedUser?.id || attendanceData[editingIndex].user_id
        };
        setAttendanceData(newData);
    } else {
        setAttendanceData([...attendanceData, newRecord]);
    }
    clearForm();
    setIsModalOpen(false);
  };

  const stats = useMemo(() => {
    if (!attendanceData || attendanceData.length === 0) return null;

    let totalDelayMinutes = 0;
    let totalFaltas = 0;
    let totalJustificados = 0;

    const collabStats = new Map<string, { name: string, totalDelay: number, faltas: number, records: any[] }>();
    const enhancedRecords: any[] = [];

    const filteredData = attendanceData.map((d, index) => ({...d, originalIndex: index})).filter(item => {
        let isMatch = true;
        const normDate = normalizeDateToISO(item.DATA_REGISTRO);
        
        if (filterFuncionario && filterFuncionario !== "Todos") {
           if (item.COLABORADOR?.toUpperCase() !== filterFuncionario) isMatch = false;
        }
        
        if (filterMode !== "Todas" && filterValue) {
           if (!normDate || !isDateMatch(normDate, filterMode, filterValue)) isMatch = false;
        }
        
        return isMatch;
    });

    if (filteredData.length === 0) return null;

    filteredData.forEach((r) => {
        const originalIndex = r.originalIndex;
        const collabName = (r.COLABORADOR || "Desconhecido").toUpperCase().trim();
        if (!collabStats.has(collabName)) {
            collabStats.set(collabName, { name: collabName, totalDelay: 0, faltas: 0, records: [] });
        }
        const collabStat = collabStats.get(collabName)!;

        // Verify status
        const status = (r.STATUS || "").toUpperCase();
        if (status === "FALTA") {
            collabStat.faltas += 1;
            totalFaltas += 1;
        }
        const isAtestadoOrDecl = status === "ATESTADO" || status === "DECLARAÇÃO";
        
        if (isAtestadoOrDecl) {
            totalJustificados += 1;
        }

        // Calculate Delay based on expected schema!
        let recordDelay = 0;
        const auditorConfig = auditors.find(a => a.name.toUpperCase().trim() === collabName);
        
        if (status === "ATRASO" && r.MINUTOS_ATRASO) {
            recordDelay = r.MINUTOS_ATRASO;
        } else if (auditorConfig && !isAtestadoOrDecl && status !== "FALTA") {
            let escalaDia: any = auditorConfig.escala; // Fallback

            // 1. Parse REGISTRO date
            const normDate = normalizeDateToISO(r.DATA_REGISTRO);
            // Default to today if parse fails just as a fallback to avoid crash
            const regDate = normDate ? new Date(normDate + "T12:00:00") : new Date(); 
            const regDay = regDate.getDay();

            // 2. Discover target escala for this day
            if (auditorConfig.tipoEscala === "ALTERNADA" && auditorConfig.escalaAlternada) {
                const alt = auditorConfig.escalaAlternada;
                const refParts = alt.dataReferenciaSabadoTrabalhado.split("-");
                const refDate = new Date(parseInt(refParts[0]), parseInt(refParts[1])-1, parseInt(refParts[2]));
                
                const refWeekStart = new Date(refDate);
                refWeekStart.setDate(refDate.getDate() - refDate.getDay());
                
                const regWeekStart = new Date(regDate);
                regWeekStart.setDate(regDate.getDate() - regDate.getDay());
                
                // Diff in weeks
                const diffTime = regWeekStart.getTime() - refWeekStart.getTime();
                const diffWeeks = Math.floor(Math.abs(diffTime) / (1000 * 60 * 60 * 24 * 7));

                const isWeekWithSabado = diffWeeks % 2 === 0;

                escalaDia = null;

                if (isWeekWithSabado) {
                    if (regDay === 6) escalaDia = alt.semanaComSabado.sabado;
                    else if (regDay >= 1 && regDay <= 5) escalaDia = alt.semanaComSabado.segSex;
                } else {
                    if (regDay >= 1 && regDay <= 5) escalaDia = alt.semanaSemSabado.segSex;
                }
            }

            if (escalaDia) {
                const parseTime = (timeStr?: string) => {
                    if (!timeStr) return null;
                    const parts = timeStr.split(":");
                    if (parts.length < 2) return null;
                    return parseInt(parts[0]) * 60 + parseInt(parts[1]);
                };

                const escEntrada = parseTime(escalaDia.entrada);
                const recEntrada = parseTime(r.ENTRADA);
                if (recEntrada && escEntrada && recEntrada > escEntrada) {
                    recordDelay += (recEntrada - escEntrada);
                }

                const escVoltaAlmoco = parseTime(escalaDia.saidaAlmoco); // Volta do almoço
                const recVoltaAlmoco = parseTime(r.SAIDA_ALMOÇO);
                if (recVoltaAlmoco && escVoltaAlmoco && recVoltaAlmoco > escVoltaAlmoco) {
                    recordDelay += (recVoltaAlmoco - escVoltaAlmoco);
                }
            }
        }

        collabStat.totalDelay += recordDelay;
        totalDelayMinutes += recordDelay;

        collabStat.records.push({
            date: r.DATA_REGISTRO,
            status: status,
            delay: recordDelay,
            obs: r.OBERVAÇÃO || "S/ Info"
        });
        
        enhancedRecords.push({ ...r, originalIndex, computedDelay: recordDelay });
    });

    const rankingDecrescente = Array.from(collabStats.values())
        .sort((a, b) => {
            if (b.totalDelay !== a.totalDelay) return b.totalDelay - a.totalDelay;
            return b.faltas - a.faltas;
        });

    return { 
        totalDelayMinutes, 
        totalFaltas, 
        totalJustificados, 
        ranking: rankingDecrescente, 
        tableData: enhancedRecords.reverse().slice(0, 100) 
    };
  }, [attendanceData, auditors, filterMode, filterValue, filterFuncionario]);

  const formatMinutes = (m: number) => {
      if (m < 60) return `${m}m`;
      const h = Math.floor(m / 60);
      const min = m % 60;
      return `${h}h ${min}m`;
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-8">
        <div className="max-w-2xl">
          <h2 className="text-4xl font-extrabold text-primary font-headline tracking-tight mb-3">
            Atrasos de Ponto
          </h2>
          <p className="text-slate-500 dark:text-slate-400 text-lg leading-relaxed">
            Controle de pontualidade e jornada de trabalho.
          </p>
        </div>
        <div className="flex flex-col md:flex-row gap-4">
            <DateFilter 
                mode={filterMode} 
                value={filterValue} 
                onChange={(m, v) => { setFilterMode(m); setFilterValue(v); }} 
            />
            
            <div className="flex items-center gap-2 px-3 py-1.5 focus-within:ring-2 ring-primary/20 rounded-xl bg-white dark:bg-[#0f1b38] border border-slate-200/80 dark:border-[#1e3264] shadow-xs min-w-[200px]">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Auditor</span>
                <select
                    value={filterFuncionario}
                    onChange={(e) => setFilterFuncionario(e.target.value)}
                    className="bg-transparent text-sm font-bold text-slate-700 dark:text-slate-100 dark:bg-[#0f1b38] outline-none cursor-pointer w-full"
                >
                    <option value="Todos" className="dark:bg-[#0f1b38] dark:text-slate-100">Todos</option>
                    {auditors.map(a => (
                        <option key={a.id} value={a.name.toUpperCase()} className="dark:bg-[#0f1b38] dark:text-slate-100">{a.name}</option>
                    ))}
                </select>
            </div>

            <button
                onClick={() => setIsModalOpen(true)}
                className="flex items-center justify-center gap-2 bg-indigo-900 dark:bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-indigo-500/20 hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-all uppercase tracking-widest text-sm cursor-pointer"
            >
                <Plus className="w-5 h-5" /> NOVO REGISTRO
            </button>
        </div>
      </div>

      {!stats ? (
          <div className="flex flex-col items-center justify-center p-20 text-center space-y-6 bg-white dark:bg-[#0f1b38] rounded-3xl border border-slate-100 dark:border-[#1e3264]">
            <div className="w-24 h-24 bg-slate-100 dark:bg-[#132247] rounded-full flex items-center justify-center border border-slate-200 dark:border-[#1e3264] shadow-inner">
               <FileX2 className="w-10 h-10 text-slate-300 dark:text-slate-500" />
            </div>
            <div className="max-w-md">
              <h2 className="text-2xl font-headline font-bold text-slate-700 dark:text-slate-100 mb-2">Base de Ponto Vazia</h2>
              <p className="text-slate-500 dark:text-slate-400 font-medium mb-6">Você não possui nenhum registro de ponto gravado no sistema.</p>
            </div>
          </div>
      ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="bg-white dark:bg-[#0f1b38] p-6 rounded-2xl border border-slate-100 dark:border-[#1e3264] shadow-sm relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-1.5 bg-rose-500"></div>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Volumetria Negativa</p>
                <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-rose-600 dark:text-rose-400 font-headline">{formatMinutes(stats.totalDelayMinutes)}</span>
                </div>
                <p className="text-xs font-bold text-slate-400 mt-2">Em minutos perdidos (Atrasos)</p>
                </div>

                <div className="bg-white dark:bg-[#0f1b38] p-6 rounded-2xl border border-slate-100 dark:border-[#1e3264] shadow-sm relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-1.5 bg-rose-500"></div>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Faltas Computadas</p>
                <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-rose-500 dark:text-rose-400 font-headline">{stats.totalFaltas}</span>
                </div>
                <p className="text-xs font-bold text-slate-400 mt-2">Ausências injustificadas totais</p>
                </div>

                <div className="bg-white dark:bg-[#0f1b38] p-6 rounded-2xl border border-slate-100 dark:border-[#1e3264] shadow-sm relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-1.5 bg-emerald-500"></div>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Ocorrências Justificadas</p>
                <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-emerald-500 dark:text-emerald-400 font-headline">{stats.totalJustificados}</span>
                </div>
                <p className="text-xs font-bold text-slate-400 mt-2">Declarações e Atestados</p>
                </div>

                <div className="bg-white dark:bg-[#0f1b38] p-6 rounded-2xl border border-slate-100 dark:border-[#1e3264] shadow-sm relative overflow-hidden flex flex-col justify-center">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-2">Colaborador mais atrasado</p>
                {stats.ranking[0] ? (
                    <>
                        <span className="text-xl font-black text-slate-800 dark:text-slate-100 font-headline uppercase truncate">{stats.ranking[0].name}</span>
                        <p className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-1">{formatMinutes(stats.ranking[0].totalDelay)} em Atrasos / {stats.ranking[0].faltas} Faltas</p>
                    </>
                ) : (
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-200">Nenhum dado</span>
                )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-white dark:bg-[#0f1b38] rounded-2xl shadow-sm border border-slate-100 dark:border-[#1e3264] flex flex-col overflow-hidden h-full">
                        <div className="p-6 pb-4">
                            <h3 className="text-base font-bold text-rose-600 dark:text-rose-400 font-headline flex items-center gap-2 mb-6 uppercase">
                                <AlertCircle className="w-5 h-5 text-rose-500" /> Top Infratores de Ponto
                            </h3>
                            <div className="space-y-3 pr-2">
                                {stats.ranking.slice(0, 8).map((collab, i) => {
                                    const isWorst = i === 0;
                                    return (
                                        <div key={i} className="flex justify-between items-center p-3 border border-slate-100 dark:border-[#1e3264] bg-slate-50/50 dark:bg-[#132247] rounded-xl hover:bg-slate-100/80 dark:hover:bg-[#172957] transition-colors">
                                            <div className="flex items-center gap-3">
                                                <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-black", isWorst ? "bg-rose-600 text-white" : "bg-slate-200 dark:bg-[#1e3369] text-slate-600 dark:text-slate-200")}>
                                                    #{i+1}
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold uppercase text-slate-700 dark:text-slate-100">{collab.name}</p>
                                                    <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400">{formatMinutes(collab.totalDelay)} Atraso | {collab.faltas} Faltas</p>
                                                </div>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-8">
                    <div className="bg-white dark:bg-[#0f1b38] rounded-2xl border border-slate-100 dark:border-[#1e3264] shadow-sm overflow-hidden h-full flex flex-col">
                        <div className="p-6 border-b border-slate-100 dark:border-[#1c2e5e] flex justify-between items-center bg-slate-50/50 dark:bg-[#0c1732]">
                        <h3 className="text-lg font-bold text-primary font-headline flex items-center gap-2">
                            <Timer className="w-5 h-5" /> Pendência de Ponto
                        </h3>
                        </div>
                        <div className="flex-1 overflow-x-auto text-sm">
                        <table className="w-full text-left border-collapse">
                            <thead>
                            <tr className="bg-slate-50/70 dark:bg-[#0c1732] border-b border-slate-100 dark:border-[#1c2e5e]">
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 whitespace-nowrap">Data</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 whitespace-nowrap">Colaborador</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 whitespace-nowrap">Status</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 whitespace-nowrap">Detalhes / Tempo</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 whitespace-nowrap">Observação</th>
                                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 whitespace-nowrap text-right">Ações</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-[#1c2e5e]">
                            {stats.tableData.map((item, i) => {
                                const isFalta = item.STATUS?.toUpperCase() === 'FALTA';
                                const isAtraso = item.STATUS?.toUpperCase() === 'ATRASO';
                                const dataStr = formatToBR(normalizeDateToISO(item.DATA_REGISTRO));

                                return (
                                    <tr key={i} className="hover:bg-slate-50/60 dark:hover:bg-[#132247] transition-colors">
                                    <td className="px-6 py-4 text-xs font-bold text-slate-500 dark:text-slate-400">{dataStr}</td>
                                    <td className="px-6 py-4 text-xs font-black uppercase text-slate-700 dark:text-slate-100">
                                      <div>{item.COLABORADOR}</div>
                                      {(() => {
                                        const matchedAud = auditors.find(a => a.name.toUpperCase().trim() === item.COLABORADOR?.toUpperCase().trim());
                                        const linked = users.find(u => (item.user_id && u.id === item.user_id) || (matchedAud && u.collaborator_id === matchedAud.id));
                                        return linked ? (
                                          <div className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 normal-case flex items-center gap-1 mt-0.5" title={`Usuário vinculado: ${linked.name}`}>
                                            <Users className="w-3 h-3 text-indigo-500 dark:text-indigo-400 shrink-0" />
                                            <span className="truncate max-w-[150px]">{linked.name}</span>
                                          </div>
                                        ) : null;
                                      })()}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={cn(
                                            "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-tight border",
                                            isFalta ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-200 dark:border-rose-500/30" : isAtraso ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30" : "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30"
                                        )}>
                                        {isFalta || isAtraso ? <AlertTriangle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                                        {item.STATUS}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-xs font-bold text-slate-600 dark:text-slate-300">
                                        {isAtraso ? formatMinutes(item.computedDelay || 0) : 
                                         item.STATUS?.toUpperCase() === 'ATESTADO' && item.DIAS_ATESTADO ? `${item.DIAS_ATESTADO} dia(s)` :
                                         (item.ENTRADA || item.SAIDA) ? `${item.ENTRADA || "--"} às ${item.SAIDA || "--"}` : "--"}
                                    </td>
                                    <td className="px-6 py-4 text-[11px] font-bold text-slate-500 dark:text-slate-400 italic max-w-[200px] truncate">
                                        {item.OBERVAÇÃO || "S/ Info"}
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-end gap-2">
                                            <button 
                                                onClick={() => handleEdit(item, item.originalIndex)}
                                                className="w-7 h-7 rounded bg-slate-100 dark:bg-[#162752] text-slate-500 dark:text-slate-300 hover:bg-indigo-600 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                                title="Editar Registro"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button 
                                                onClick={() => handleDelete(item.originalIndex)}
                                                className="w-7 h-7 rounded bg-rose-50 dark:bg-rose-500/15 text-rose-500 dark:text-rose-400 hover:bg-rose-500 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                                                title="Apagar Registro"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                        </div>
                    </div>
                </div>
            </div>
          </>
      )}

      {/* Modal / Formulario */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white dark:bg-[#0f1b38] rounded-2xl shadow-2xl border border-slate-100 dark:border-[#1e3264] w-full max-w-2xl max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200 overflow-hidden">
                <div className="p-6 border-b border-slate-100 dark:border-[#1c2e5e] flex justify-between items-center shrink-0">
                    <div>
                        <h3 className="text-xl font-black font-headline text-slate-800 dark:text-slate-100 uppercase flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-primary" />
                        {editingIndex !== null ? "Editar Registro" : "Adicionar Registro de Ponto"}
                        </h3>
                    </div>
                    <button 
                        onClick={() => setIsModalOpen(false)} 
                        className="w-8 h-8 flex items-center justify-center bg-slate-100 dark:bg-[#162752] hover:bg-slate-200 dark:hover:bg-[#1e3369] text-slate-600 dark:text-slate-300 rounded-full transition-colors cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                
                <div className="p-6 overflow-y-auto flex-1 space-y-5 bg-slate-50/30 dark:bg-[#0c1732]/50">
                    <div className="grid grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Data do Registro *</label>
                            <input 
                                type="date" 
                                value={formData.DATA_REGISTRO} 
                                onChange={(e) => handleInputChange("DATA_REGISTRO", e.target.value)}
                                className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-4 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Colaborador (Auditor) *</label>
                            <select 
                                value={formData.COLABORADOR}
                                onChange={(e) => handleInputChange("COLABORADOR", e.target.value)}
                                className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-4 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs uppercase font-semibold"
                            >
                                <option value="" className="dark:bg-[#0f1b38]">Selecione...</option>
                                {auditors.map(a => {
                                    const linked = users.find(u => u.collaborator_id === a.id);
                                    return (
                                        <option key={a.id} value={a.name.toUpperCase()} className="dark:bg-[#0f1b38]">
                                            {a.name}{linked ? ` (Usuário: ${linked.name})` : ""}
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Status da Ocorrência *</label>
                        <select 
                            value={formData.STATUS}
                            onChange={(e) => handleInputChange("STATUS", e.target.value)}
                            className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-4 py-2.5 text-sm outline-none focus:border-indigo-500 shadow-xs font-bold text-slate-700 dark:text-slate-100"
                        >
                            <option value="ATRASO" className="dark:bg-[#0f1b38]">Atraso</option>
                            <option value="FALTA" className="dark:bg-[#0f1b38]">Falta</option>
                            <option value="ATESTADO" className="dark:bg-[#0f1b38]">Atestado</option>
                            <option value="DECLARAÇÃO" className="dark:bg-[#0f1b38]">Declaração</option>
                        </select>
                    </div>

                    {formData.STATUS === "ATRASO" && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Entrada</label>
                                    <input 
                                        type="time" 
                                        value={formData.ENTRADA} 
                                        onChange={(e) => handleInputChange("ENTRADA", e.target.value)}
                                        className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Almoço (Ida)</label>
                                    <input 
                                        type="time" 
                                        value={formData.ENTRADA_ALMOÇO} 
                                        onChange={(e) => handleInputChange("ENTRADA_ALMOÇO", e.target.value)}
                                        className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Almoço (Volta)</label>
                                    <input 
                                        type="time" 
                                        value={formData.SAIDA_ALMOÇO} 
                                        onChange={(e) => handleInputChange("SAIDA_ALMOÇO", e.target.value)}
                                        className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Saída</label>
                                    <input 
                                        type="time" 
                                        value={formData.SAIDA} 
                                        onChange={(e) => handleInputChange("SAIDA", e.target.value)}
                                        className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-4">
                                <div className="h-[1px] flex-1 bg-slate-200 dark:bg-[#1e3264]"></div>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">OU CALCULAR MINUTOS MANUALMENTE</span>
                                <div className="h-[1px] flex-1 bg-slate-200 dark:bg-[#1e3264]"></div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Minutos Lançados *</label>
                                <input 
                                    type="number" 
                                    min="1"
                                    value={formData.MINUTOS_ATRASO} 
                                    onChange={(e) => handleInputChange("MINUTOS_ATRASO", e.target.value)}
                                    className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-4 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                                    placeholder="Ex: 15"
                                />
                            </div>
                        </div>
                    )}

                    {formData.STATUS === "ATESTADO" && (
                        <div className="space-y-1.5">
                            <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Dias de Atestado *</label>
                            <input 
                                type="number" 
                                min="1"
                                value={formData.DIAS_ATESTADO} 
                                onChange={(e) => handleInputChange("DIAS_ATESTADO", e.target.value)}
                                className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-4 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                            />
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Observação / Justificativa</label>
                        <input 
                            type="text" 
                            placeholder="Ex: Doente, Sem Justificativa, OK"
                            value={formData.OBERVAÇÃO} 
                            onChange={(e) => handleInputChange("OBERVAÇÃO", e.target.value)}
                            className="w-full bg-white dark:bg-[#0b142b] border border-slate-200 dark:border-[#1e3264] rounded-lg px-4 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 shadow-xs"
                        />
                    </div>
                </div>
                
                <div className="p-6 border-t border-slate-100 dark:border-[#1c2e5e] flex items-center justify-between bg-slate-50/50 dark:bg-[#0c1732] shrink-0">
                    <button 
                        onClick={clearForm}
                        className="px-4 py-2 text-sm font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors uppercase tracking-widest cursor-pointer"
                    >
                        Limpar Formulário
                    </button>
                    <div className="flex items-center gap-3">
                        <button 
                            onClick={() => setIsModalOpen(false)}
                            className="px-6 py-2 border border-slate-200 dark:border-[#1e3264] bg-white dark:bg-[#162752] rounded-lg text-sm font-bold text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1e3369] transition-colors uppercase tracking-widest cursor-pointer"
                        >
                            Cancelar
                        </button>
                        <button 
                            onClick={handleSave}
                            className="px-6 py-2 bg-indigo-900 dark:bg-indigo-600 text-white rounded-lg text-sm font-bold shadow-md hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-all uppercase tracking-widest cursor-pointer"
                        >
                            Salvar Registro
                        </button>
                    </div>
                </div>
            </div>
        </div>
      )}

    </div>
  );
}
