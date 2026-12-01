import React from "react";
import { Calendar, XCircle } from "lucide-react";
import { DateFilterMode } from "../lib/dateUtils";

interface DateFilterProps {
  mode: DateFilterMode;
  value: string; // ISO format strings
  onChange: (mode: DateFilterMode, value: string) => void;
  className?: string;
}

export default function DateFilter({ mode, value, onChange, className = "" }: DateFilterProps) {
  
  const handleModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newMode = e.target.value as DateFilterMode;
    onChange(newMode, "");
  };

  const clearFilter = () => {
    onChange("Todas", "");
  };

  return (
    <div className={`flex flex-col md:flex-row gap-4 bg-slate-100/80 dark:bg-[#0c1732] p-1.5 rounded-xl border border-slate-200/80 dark:border-[#1e3264] shadow-xs min-w-0 ${className}`}>
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 py-1.5 focus-within:ring-2 focus-within:ring-brand-orange/20 rounded-lg bg-white dark:bg-[#0f1b38] flex-1 min-w-0 group">
        <Calendar className="w-4 h-4 text-primary shrink-0 opacity-80 group-focus-within:opacity-100 transition-opacity" />
        
        <select
          value={mode}
          onChange={handleModeChange}
          className="bg-transparent text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-100 dark:bg-[#0f1b38] outline-none cursor-pointer uppercase pr-2 min-w-0 sm:min-w-[130px]"
        >
          <option value="Todas" className="dark:bg-[#0f1b38] dark:text-slate-100">Todo o Período</option>
          <option value="Ano" className="dark:bg-[#0f1b38] dark:text-slate-100">Apenas Ano</option>
          <option value="Mes" className="dark:bg-[#0f1b38] dark:text-slate-100">Apenas Mês</option>
          <option value="Dia" className="dark:bg-[#0f1b38] dark:text-slate-100">Data Exata</option>
          <option value="Range" className="dark:bg-[#0f1b38] dark:text-slate-100">Intervalo de Datas</option>
        </select>
        
        <div className="flex-1 border-l border-slate-200/70 dark:border-[#1e3264] pl-3 flex items-center min-w-[150px]">
          {mode === "Ano" && (
            <input 
                type="number" 
                placeholder="Ex: 2026" 
                value={value} 
                onChange={(e) => onChange(mode, e.target.value)} 
                className="bg-transparent text-sm font-bold text-slate-700 dark:text-slate-100 outline-none w-full"
                min="2000"
                max="2100"
            />
          )}

          {mode === "Mes" && (
            <input 
                type="month" 
                value={value} 
                onChange={(e) => onChange(mode, e.target.value)} 
                className="bg-transparent text-sm font-bold text-slate-700 dark:text-slate-100 outline-none w-full uppercase"
            />
          )}

          {mode === "Dia" && (
            <input 
                type="date" 
                value={value} 
                onChange={(e) => onChange(mode, e.target.value)} 
                className="bg-transparent text-sm font-bold text-slate-700 dark:text-slate-100 outline-none w-full uppercase"
            />
          )}

          {mode === "Range" && (
             <div className="flex items-center gap-2 w-full text-sm font-bold text-slate-700 dark:text-slate-100">
                <input 
                   type="date"
                   value={value.split("|")[0] || ""}
                   onChange={(e) => onChange(mode, `${e.target.value}|${value.split("|")[1] || ""}`)}
                   className="bg-transparent outline-none w-full text-slate-700 dark:text-slate-100"
                />
                <span className="text-slate-400 font-bold uppercase text-[10px]">Até</span>
                <input 
                   type="date"
                   value={value.split("|")[1] || ""}
                   min={value.split("|")[0] || ""}
                   onChange={(e) => onChange(mode, `${value.split("|")[0] || ""}|${e.target.value}`)}
                   className="bg-transparent outline-none w-full text-slate-700 dark:text-slate-100"
                />
             </div>
          )}
          
          {mode === "Todas" && (
             <span className="text-xs font-bold text-slate-400 dark:text-slate-400 tracking-widest uppercase">
                Exibindo todo histórico
             </span>
          )}
        </div>
        
        {mode !== "Todas" && (
          <button 
            onClick={clearFilter} 
            className="text-slate-400 hover:text-rose-500 transition-colors bg-slate-100 dark:bg-[#162752] hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-full p-1 ml-2 cursor-pointer"
            title="Remover filtro"
          >
            <XCircle className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
