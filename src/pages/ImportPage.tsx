import React, { useState } from "react";
import {
  FileText,
  Info,
  Upload,
  CheckCircle2,
  ChevronRight,
  Users,
  AlertTriangle,
  Clock,
  XCircle,
  Loader2,
  Trash2,
  PenTool,
  Calendar,
  Database,
  ArrowRightLeft,
  Inbox
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import { useData } from "../context/DataContext";
import { supabase } from "../lib/supabase";
import { normalizeDateToISO } from "../lib/dateUtils";

const MONITORING_COLUMNS = [
  "DIA DA SEMANA",
  "DATA",
  "FUNCIONÁRIO",
  "LIMPOS",
  "TESTADOS",
  "OBSERVAÇÃO"
];

const FECHAMENTO_COLUMNS = [
  "DATA DA CRIAÇÃO",
  "PRODUTO",
  "DESCRIÇÃO",
  "MAC",
  "ALMOXARIFADO ORIGEM",
  "ALMOXARIFADO DESTINO",
  "SITUAÇÃO",
  "ID ALMOXARIFADO",
  "DATA DE CONFIRMAÇÃO",
  "OBSERVAÇÃO"
];

const ATTENDANCE_COLUMNS = [
  "DATA_REGISTRO",
  "COLABORADOR",
  "STATUS",
  "ENTRADA",
  "ENTRADA_ALMOÇO",
  "SAIDA_ALMOÇO",
  "SAIDA",
  "OBERVAÇÃO"
];




const PRODUCTS_BASE_COLUMNS = [
  "ID",
  "DESCRIÇÃO PRODUTO"
];

const ENTRADAS_SETOR_COLUMNS = [
  "DATA DA CRIAÇÃO",
  "NOME",
  "ALMOXARIFADO ORIGEM",
  "DESCRIÇÃO",
  "ALMOXARIFADO DESTINO",
  "DESCRIÇÃO PRODUTO",
  "QUANTIDADE"
];

const SAIDAS_SETOR_COLUMNS = [
  "ID",
  "DATA DA CRIAÇÃO",
  "PRODUTO",
  "DESCRIÇÃO PRODUTO",
  "QUANTIDADE",
  "ALMOXARIFADO ORIGEM",
  "ALMOXARIFADO DESTINO",
  "OBSERVAÇÃO",
  "NOME"
];

const GLOBAL_HEADER_ALIASES: Record<string, string[]> = {
  "DATA DA CRIAÇÃO": [
    "DATA DA CRIAÇÃO", "DATA DA CRIACAO", "DATA DA CRIAÇÃOO", "DATA DA CRIAÇAOO", "DATA CRIAÇÃO", "DATA CRIACAO", "DATA CRIAÇÃOO", "DATA CRIAÇAOO",
    "DATA DE CRIAÇÃO", "DATA DE CRIACAO", "DATA DE CRIAÇÃOO", "DATA DE CRIAÇAOO", "DATA_CRIACAO",
    "DT CRIAÇÃO", "DT CRIACAO", "DT. CRIAÇÃO", "DT. CRIACAO", "DT DA CRIAÇÃO", "DT DE CRIAÇÃO",
    "DATA DE CONFIRMAÇÃO", "DATA DE CONFIRMACAO", "DATA DA CONFIRMAÇÃO", "DATA DA CONFIRMACAO", "DATA CONFIRMAÇÃO", "DATA CONFIRMACAO", "DT CONFIRMAÇÃO", "DT. CONFIRMAÇÃO",
    "DATA DE SAÍDA", "DATA DE SAIDA", "DATA DA SAÍDA", "DATA DA SAIDA", "DATA SAÍDA", "DATA SAIDA", "DATA_SAIDA", "DT SAÍDA", "DT SAIDA", "DT. SAÍDA",
    "DATA DA MOVIMENTAÇÃO", "DATA DA MOVIMENTACAO", "DATA DE MOVIMENTAÇÃO", "DATA DE MOVIMENTACAO", "DATA MOVIMENTAÇÃO", "DATA MOVIMENTACAO", "DATA_MOVIMENTACAO", "DATA MOV", "DATA MOV.",
    "DATA DO REGISTRO", "DATA REGISTRO", "DATA_REGISTRO", "DATA LANÇAMENTO", "DATA LANCAMENTO", "CRIADO EM", "CONFIRMADO EM",
    "DATA", "DATA/HORA", "DATA HORA", "DADOS/HORA", "DATA/HORA CRIAÇÃO", "DATA HORA CRIAÇÃO", "DATA/HORA CRIACAO", "DATA HORA CRIACAO"
  ],
  "PRODUTO": ["PRODUTO", "PROD", "ID PRODUTO", "CODIGO", "CÓDIGO", "EQUIPAMENTO", "COD. PRODUTO"],
  "DESCRIÇÃO PRODUTO": ["DESCRIÇÃO PRODUTO", "DESCRICAO PRODUTO", "DESCRIÇÃO DO PRODUTO", "DESCRICAO DO PRODUTO", "DESC. PRODUTO", "DESC PRODUTO", "DESCRIÇÃO", "DESCRICAO", "MODELO", "EQUIPAMENTO", "PRODUTO", "NOME PRODUTO", "NOME DO PRODUTO", "ITEM", "DISPOSITIVO"],
  "DESCRIÇÃO": ["DESCRIÇÃO", "DESCRICAO", "DESCRIÇÃO PRODUTO", "DESCRICAO PRODUTO", "PRODUTO", "MODELO", "EQUIPAMENTO", "DESC. PRODUTO"],
  "QUANTIDADE": ["QUANTIDADE", "QTD", "QUANT", "QTDE", "UNIDADES", "UN", "QTD.", "QTDE.", "QTD MOVIMENTADA", "QUANTIDADE MOVIMENTADA", "TOTAL", "SALDO"],
  "ALMOXARIFADO ORIGEM": ["ALMOXARIFADO ORIGEM", "ALMOXARIFADO_ORIGEM", "ORIGEM", "ALMOX ORIGEM", "ALMOX. ORIGEM", "ALMOXARIFADO DE ORIGEM", "DE"],
  "ALMOXARIFADO DESTINO": ["ALMOXARIFADO DESTINO", "ALMOXARIFADO_DESTINO", "DESTINO", "ALMOX DESTINO", "ALMOX. DESTINO", "ALMOX DE DESTINO", "ALMOXARIFADO DE DESTINO", "DESTINO ALMOXARIFADO", "ALMOX DEST", "PARA", "DESTINO FINAL"],
  "OBSERVAÇÃO": ["OBSERVAÇÃO", "OBSERVACAO", "OBSERVAÇÕES", "OBSERVACOES", "OBS", "MOTIVO", "NOTAS"],
  "NOME": ["NOME", "TÉCNICO", "TECNICO", "COLABORADOR", "FUNCIONÁRIO", "FUNCIONARIO", "RESPONSÁVEL", "RESPONSAVEL", "USUÁRIO", "USUARIO"],
  "ID": ["ID", "ID SAIDA", "ID_SAIDA", "CÓDIGO", "CODIGO", "ID ENTRADA", "ID_ENTRADA", "ID REGISTRO"],
  "SITUAÇÃO": ["SITUAÇÃO", "SITUACAO", "STATUS", "ESTADO"],
  "MAC": ["MAC", "ENDEREÇO MAC", "ENDEREC MAC", "MAC ADDRESS"],
  "ID ALMOXARIFADO": ["ID ALMOXARIFADO", "ID_ALMOXARIFADO", "ID ALMOX"]
};

const parseNumericQty = (rawQty: any): number => {
  if (typeof rawQty === "number") {
    return !isNaN(rawQty) && rawQty > 0 ? Math.round(rawQty) : 1;
  }
  if (!rawQty) return 1;
  let str = String(rawQty).trim();
  if (str.includes(",") && str.includes(".")) {
    str = str.replace(/\./g, "").replace(",", ".");
  } else if (str.includes(",")) {
    str = str.replace(",", ".");
  }
  const parsed = parseFloat(str);
  return !isNaN(parsed) && parsed > 0 ? Math.round(parsed) : 1;
};

type ImportType = "fechamento" | "attendance" | "products_base" | "entradas_setor" | "saidas_setor" | "monitoring" | "scheduling";

const MODULE_SAVE_CONFIG: Record<ImportType, {
  moduleKey: "db_monitoringData" | "db_fechamentoData" | "db_attendanceData" | "db_scheduling" | "db_products_base" | "db_entradasSetor" | "db_saidasSetor";
  route: string;
}> = {
  monitoring: { moduleKey: "db_monitoringData", route: "/dashboard" },
  fechamento: { moduleKey: "db_fechamentoData", route: "/fechamento" },
  products_base: { moduleKey: "db_products_base", route: "/import" },
  entradas_setor: { moduleKey: "db_entradasSetor", route: "/fechamento" },
  saidas_setor: { moduleKey: "db_saidasSetor", route: "/fechamento" },
  attendance: { moduleKey: "db_attendanceData", route: "/attendance" },
  scheduling: { moduleKey: "db_scheduling", route: "/dashboard" },
};

export default function ImportPage() {
  const navigate = useNavigate();
  const { currentUser, importHistory, commitImportBatch, deleteImportBatch } = useData();
  const [importType, setImportType] = useState<ImportType>("fechamento");
  const [uploadStatus, setUploadStatus] = useState<
    "idle" | "validating" | "saving" | "success" | "error"
  >("idle");
  const [errorDetails, setErrorDetails] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string>("");
  const [saveProgress, setSaveProgress] = useState<{ done: number; total: number } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [tempParsedData, setTempParsedData] = useState<any[]>([]);
  const [detectedDateHeader, setDetectedDateHeader] = useState<string | null>(null);
  const [showStructure, setShowStructure] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setUploadStatus("validating");
    setErrorDetails([]);
    setSaveError("");
    setSaveProgress(null);
    setDetectedDateHeader(null);
    setShowStructure(false);

    const reader = new FileReader();
    reader.onload = (evt) => {
      setTimeout(() => {
        try {
          const data = new Uint8Array(evt.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];

          const rawJsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
          const rawHeaders = rawJsonData[0] as string[];

          if (!rawHeaders || rawHeaders.length === 0) {
            setUploadStatus("error");
            setErrorDetails([
              "O arquivo está vazio ou não possui cabeçalhos na primeira linha.",
            ]);
            return;
          }

          const normalizeStr = (str: string) => {
            if (!str || typeof str !== 'string') return '';
            return str
              .toUpperCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "") // remove accents
              .replace(/[\u00A0\s]+/g, " ")
              .trim()
              .replace("DADOS/HORA", "DATA/HORA"); // Map user's spreadsheet typo "DADOS" safely to internal "DATA" expectation
          };

          let expectedColumns: string[] = [];
          if (importType === "monitoring") expectedColumns = MONITORING_COLUMNS;
          else if (importType === "fechamento")
            expectedColumns = FECHAMENTO_COLUMNS;
          else if (importType === "attendance")
            expectedColumns = ATTENDANCE_COLUMNS;
          else if (importType === "products_base")
            expectedColumns = PRODUCTS_BASE_COLUMNS;
          else if (importType === "entradas_setor")
            expectedColumns = ENTRADAS_SETOR_COLUMNS;
          else if (importType === "saidas_setor")
            expectedColumns = SAIDAS_SETOR_COLUMNS;

          // Build a mapping from normalized Excel header to original Raw Excel header
          const normalizedExcelHeadersMap = new Map<string, string>();
          rawHeaders.forEach(h => {
             normalizedExcelHeadersMap.set(normalizeStr(h), h);
          });

          // Validação flexível: exige apenas colunas vitais para os módulos de setor
          let requiredCheckColumns = expectedColumns;
          if (importType === "saidas_setor") {
             requiredCheckColumns = ["ALMOXARIFADO DESTINO", "DESCRIÇÃO PRODUTO"];
          } else if (importType === "entradas_setor") {
             requiredCheckColumns = ["DATA DA CRIAÇÃO", "ALMOXARIFADO DESTINO"];
          }

          const missingColumns: string[] = [];
          
          requiredCheckColumns.forEach(col => {
             const aliases = GLOBAL_HEADER_ALIASES[col] || [col];
             const found = aliases.some(alias => normalizedExcelHeadersMap.has(normalizeStr(alias)));
             if (!found) {
                missingColumns.push(col);
             }
          });

          if (missingColumns.length > 0 && requiredCheckColumns.length > 0) {
            setUploadStatus("error");
            setErrorDetails(missingColumns);
          } else {
            setUploadStatus("success");
            if (["monitoring", "fechamento", "attendance", "products_base", "entradas_setor", "saidas_setor"].includes(importType)) {
              const dataObjects = XLSX.utils.sheet_to_json(worksheet, {
                raw: false,
                dateNF: "dd/mm/yyyy",
              });
              
              // Mapeamento com aliases: resolve o cabeçalho Excel real para cada coluna padrão esperada
              const aliasColumnMap = new Map<string, string>(); // stdColumnName → originalExcelHeader
              expectedColumns.forEach(col => {
                 // Tenta match direto normalizado
                 const normCol = normalizeStr(col);
                 if (normalizedExcelHeadersMap.has(normCol)) {
                    aliasColumnMap.set(col, normalizedExcelHeadersMap.get(normCol)!);
                    return;
                 }
                 // Tenta via aliases
                 const aliases = GLOBAL_HEADER_ALIASES[col] || [];
                 for (const alias of aliases) {
                    const normAlias = normalizeStr(alias);
                    if (normalizedExcelHeadersMap.has(normAlias)) {
                       aliasColumnMap.set(col, normalizedExcelHeadersMap.get(normAlias)!);
                       return;
                    }
                 }
              });

              // Fallback inteligente para coluna de data caso o nome venha diferente na planilha
              if (expectedColumns.includes("DATA DA CRIAÇÃO") && !aliasColumnMap.has("DATA DA CRIAÇÃO")) {
                 const dateHeaderCandidate = rawHeaders.find(h => {
                    const nh = normalizeStr(String(h || ""));
                    if (!nh || nh.includes("ID")) return false;
                    if (!(nh.includes("DATA") || nh.startsWith("DT ") || nh.startsWith("DT.") || nh.startsWith("DT/"))) return false;
                    return dataObjects.slice(0, 20).some((r: any) => normalizeDateToISO(r?.[h]) !== null);
                 });
                 if (dateHeaderCandidate) {
                    aliasColumnMap.set("DATA DA CRIAÇÃO", dateHeaderCandidate);
                 }
              }

              setDetectedDateHeader(aliasColumnMap.get("DATA DA CRIAÇÃO") || null);

              // Mapeia objetos: converte chaves do Excel para nomes padrão do sistema
              const mappedObjects = dataObjects.map((row: any) => {
                 const newRow: any = {};
                 // Mapeia colunas esperadas usando o alias map
                 aliasColumnMap.forEach((excelHeader, stdName) => {
                    if (row[excelHeader] !== undefined && row[excelHeader] !== null) {
                       newRow[stdName] = row[excelHeader];
                    }
                 });
                 // Copia colunas extras não mapeadas
                 const mappedExcelHeaders = new Set(aliasColumnMap.values());
                 Object.keys(row).forEach(k => {
                    if (!mappedExcelHeaders.has(k)) {
                       // Verifica se já não foi mapeada por normalização
                       const normK = normalizeStr(k);
                       const alreadyMapped = Array.from(aliasColumnMap.entries()).some(
                          ([_, v]) => normalizeStr(v) === normK
                       );
                       if (!alreadyMapped) newRow[k] = row[k];
                    }
                 });
                 return newRow;
              });

              setTempParsedData(mappedObjects);
            }
          }
        } catch (error) {
          setUploadStatus("error");
          setErrorDetails([
            "Erro ao processar o arquivo. Certifique-se de que é um Excel válido (.xlsx)",
          ]);
        }
      }, 150);
    };
    reader.readAsArrayBuffer(file);
    // Reset input
    e.target.value = "";
  };

  const findValByAlias = (row: any, stdColumn: string): any => {
    if (!row || typeof row !== "object") return undefined;
    if (row[stdColumn] !== undefined && row[stdColumn] !== null && row[stdColumn] !== "") {
      return row[stdColumn];
    }
    const aliases = GLOBAL_HEADER_ALIASES[stdColumn] || [stdColumn];
    for (const alias of aliases) {
      if (row[alias] !== undefined && row[alias] !== null && row[alias] !== "") {
        return row[alias];
      }
    }
    const normTarget = stdColumn.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u00A0\s]+/g, " ").trim();
    for (const key of Object.keys(row)) {
      const normKey = key.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u00A0\s]+/g, " ").trim();
      if (normKey === normTarget || aliases.some(a => a.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u00A0\s]+/g, " ").trim() === normKey)) {
        if (row[key] !== undefined && row[key] !== null && row[key] !== "") {
          return row[key];
        }
      }
    }
    return undefined;
  };

  const handleSaveAndStart = async () => {
    if (uploadStatus !== "success") return;

    setSaveError("");
    setSaveProgress(null);
    setUploadStatus("saving");

    // Aguarda um frame para renderizar o estado de salvamento antes de transformar grandes planilhas
    await new Promise((r) => setTimeout(r, 30));

    try {
      const importId = "imp-" + Date.now() + "-" + Math.random().toString(36).substr(2, 5);
      const historyEntry = {
        id: importId,
        file_name: fileName,
        module: importType,
        imported_by: currentUser?.id || "local",
        created_at: new Date().toISOString(),
      };

      const payload = tempParsedData.map((row, idx) => {
        if (importType === "monitoring") {
          return {
            import_id: importId,
            dia_da_semana: findValByAlias(row, "DIA DA SEMANA") ? String(findValByAlias(row, "DIA DA SEMANA")) : null,
            data_registro: findValByAlias(row, "DATA") ? normalizeDateToISO(findValByAlias(row, "DATA")) : null,
            funcionario: findValByAlias(row, "FUNCIONÁRIO") ? String(findValByAlias(row, "FUNCIONÁRIO")) : null,
            limpos: Number(findValByAlias(row, "LIMPOS")) || 0,
            testados: Number(findValByAlias(row, "TESTADOS")) || 0,
            observacao: findValByAlias(row, "OBSERVAÇÃO") ? String(findValByAlias(row, "OBSERVAÇÃO")) : null,
          };
        }
        if (importType === "scheduling") {
          return {
            import_id: importId,
            data: findValByAlias(row, "DATA") ? normalizeDateToISO(findValByAlias(row, "DATA")) : null,
            tecnico: findValByAlias(row, "TÉCNICO") || "",
            horario: findValByAlias(row, "HORÁRIO") || "",
            status: findValByAlias(row, "STATUS") || "",
            observacao: findValByAlias(row, "OBSERVAÇÃO") || "",
          };
        }
        if (importType === "products_base") {
          return {
            import_id: importId,
            id_produto: String(findValByAlias(row, "ID") || `prod-${idx}`),
            descricao: String(findValByAlias(row, "DESCRIÇÃO PRODUTO") || findValByAlias(row, "DESCRIÇÃO") || ""),
          };
        }
        if (importType === "entradas_setor") {
          const rawDate = findValByAlias(row, "DATA DA CRIAÇÃO");
          const rawQty = findValByAlias(row, "QUANTIDADE");
          const validQty = parseNumericQty(rawQty);
          const rawDesc = findValByAlias(row, "DESCRIÇÃO") || "";
          const rawDescProd = findValByAlias(row, "DESCRIÇÃO PRODUTO") || rawDesc || "PRODUTO DIVERSO";

          return {
            import_id: importId,
            data_criacao: rawDate ? (normalizeDateToISO(rawDate) || String(rawDate)) : new Date().toISOString().split("T")[0],
            nome: String(findValByAlias(row, "NOME") || "Geral"),
            almoxarifado_origem: String(findValByAlias(row, "ALMOXARIFADO ORIGEM") || ""),
            descricao: String(rawDesc),
            almoxarifado_destino: String(findValByAlias(row, "ALMOXARIFADO DESTINO") || ""),
            descricao_produto: String(rawDescProd),
            quantidade: validQty,
          };
        }
        if (importType === "saidas_setor") {
          const rawDate = findValByAlias(row, "DATA DA CRIAÇÃO");
          const rawQty = findValByAlias(row, "QUANTIDADE");
          const validQty = parseNumericQty(rawQty);
          const rawId = findValByAlias(row, "ID");
          const rawProd = findValByAlias(row, "PRODUTO") || "";
          const rawDesc = findValByAlias(row, "DESCRIÇÃO PRODUTO") || findValByAlias(row, "DESCRIÇÃO") || rawProd || "PRODUTO DIVERSO";

          return {
            id: rawId ? String(rawId) : `said-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
            import_id: importId,
            data_criacao: rawDate ? (normalizeDateToISO(rawDate) || String(rawDate)) : new Date().toISOString().split("T")[0],
            produto: String(rawProd || rawDesc),
            descricao_produto: String(rawDesc),
            quantidade: validQty,
            almoxarifado_origem: String(findValByAlias(row, "ALMOXARIFADO ORIGEM") || ""),
            almoxarifado_destino: String(findValByAlias(row, "ALMOXARIFADO DESTINO") || ""),
            observacao: String(findValByAlias(row, "OBSERVAÇÃO") || ""),
            nome: String(findValByAlias(row, "NOME") || "Geral"),
          };
        }
        const rawDataCriacao = findValByAlias(row, "DATA DA CRIAÇÃO");
        const rawDataConf = findValByAlias(row, "DATA DE CONFIRMAÇÃO");
        return {
          import_id: importId,
          data_criacao: (rawDataCriacao ? normalizeDateToISO(rawDataCriacao) : null)
            || (rawDataConf ? normalizeDateToISO(rawDataConf) : null)
            || (rawDataCriacao ? String(rawDataCriacao) : null),
          produto: String(findValByAlias(row, "PRODUTO") || ""),
          descricao: String(findValByAlias(row, "DESCRIÇÃO") || ""),
          mac: String(findValByAlias(row, "MAC") || ""),
          almoxarifado_origem: String(findValByAlias(row, "ALMOXARIFADO ORIGEM") || ""),
          almoxarifado_destino: String(findValByAlias(row, "ALMOXARIFADO DESTINO") || ""),
          situacao: String(findValByAlias(row, "SITUAÇÃO") || ""),
          id_almoxarifado: String(findValByAlias(row, "ID ALMOXARIFADO") || ""),
          data_confirmacao: rawDataConf ? normalizeDateToISO(rawDataConf) : null,
          observacao: String(findValByAlias(row, "OBSERVAÇÃO") || ""),
        };
      });

      const target = MODULE_SAVE_CONFIG[importType];
      const saveResult = await commitImportBatch({
        moduleKey: target.moduleKey,
        historyEntry,
        rows: payload,
        onProgress: (done, total) => setSaveProgress({ done, total }),
      });

      if (!saveResult.ok) {
        setSaveError(saveResult.error || "Não foi possível confirmar a gravação dos dados no banco.");
        setUploadStatus("error");
        setSaveProgress(null);
        return;
      }

      setSaveProgress(null);
      if (target.route === "/import") {
        setUploadStatus("idle");
        setTempParsedData([]);
        setFileName("");
      }
      navigate(target.route);
    } catch (e: any) {
      console.error(e);
      setSaveError(e?.message || "Erro inesperado ao persistir os dados da importação.");
      setUploadStatus("error");
      setSaveProgress(null);
    }
  };

  const handleDeleteHistory = async (id: string, fileNameDelete: string) => {
    const confirm = window.confirm(`Tem certeza que deseja excluir em lote o arquivo "${fileNameDelete}"? Isso removerá os registros importados desta carga instantaneamente e afetará as visualizações de todos os usuários.`);
    if (!confirm) return;

    setDeletingId(id);
    const res = await deleteImportBatch(id);
    setDeletingId(null);
    if (!res.ok) {
      alert(`Falha ao excluir lote do banco de dados: ${res.error || "tente novamente."}`);
    }
  };

  const renderStatusIcon = () => {
    switch (uploadStatus) {
      case "idle":
        return <Upload className="w-6 h-6 text-slate-400" />;
      case "validating":
      case "saving":
        return <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />;
      case "success":
        return <CheckCircle2 className="w-6 h-6 text-tertiary" />;
      case "error":
        return <XCircle className="w-6 h-6 text-error" />;
    }
  };

  const renderStatusText = () => {
    switch (uploadStatus) {
      case "idle":
        return "Aguardando...";
      case "validating":
        return "Validando...";
      case "saving":
        return saveProgress && saveProgress.total > 1
          ? `Salvando (${saveProgress.done}/${saveProgress.total})...`
          : "Salvando na Nuvem...";
      case "success":
        return "Sucesso!";
      case "error":
        return saveError ? "Falha na Gravação" : "Falha na Validação";
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
            <FileText className="w-4 h-4" /> Auditoria Ativa
          </p>
          <h1 className="text-4xl font-headline font-extrabold text-primary tracking-tight">
            Importação de Dados
          </h1>
        </div>

        <div
          className={`bg-surface-container-lowest px-6 py-4 rounded-xl shadow-sm border flex items-center gap-4 transition-colors ${
            uploadStatus === "success"
              ? "border-emerald-300 dark:border-emerald-500/40"
              : uploadStatus === "error"
                ? "border-rose-300 dark:border-rose-500/40"
                : "border-slate-200/80 dark:border-[#1e3264]"
          }`}
        >
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
              uploadStatus === "success"
                ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : uploadStatus === "error"
                  ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400"
                  : uploadStatus === "validating" || uploadStatus === "saving"
                    ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-500 dark:text-indigo-400"
                    : "bg-slate-100 dark:bg-[#162752] text-slate-400"
            }`}
          >
            {renderStatusIcon()}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-tighter text-slate-500 dark:text-slate-400">
              Status da Carga
            </p>
            <p
              className={`text-2xl font-headline font-bold ${
                uploadStatus === "success"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : uploadStatus === "error"
                    ? "text-rose-600 dark:text-rose-400"
                    : "text-slate-700 dark:text-slate-100"
              }`}
            >
              {renderStatusText()}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-12 lg:col-span-4 space-y-6">
          <section className="bg-surface-container-lowest p-8 rounded-xl shadow-sm border border-slate-200/80 dark:border-[#1e3264] flex flex-col gap-6">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-headline font-bold text-primary">
                  Configuração
                </h2>
                <Info className="w-5 h-5 text-primary cursor-help" />
              </div>
              <FileText className="w-6 h-6 text-slate-300 dark:text-slate-600" />
            </div>

            <div className="space-y-3">
              <label className="text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 block">
                Tipo de Importação
              </label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => setImportType("fechamento")}
                  className={`flex items-center gap-3 p-3 rounded-lg text-left transition-all cursor-pointer ${
                    importType === "fechamento"
                      ? "border-2 border-primary bg-indigo-50/50 dark:bg-indigo-500/15"
                      : "border border-slate-200/80 dark:border-[#1e3264] hover:border-indigo-400/60 group"
                  }`}
                >
                  <AlertTriangle
                    className={`w-5 h-5 ${importType === "fechamento" ? "text-primary" : "text-slate-400 group-hover:text-primary"}`}
                  />
                  <div>
                    <p
                      className={`text-xs font-bold uppercase tracking-tight ${importType === "fechamento" ? "text-primary" : "text-slate-700 dark:text-slate-200"}`}
                    >
                      Fechamento Mês
                    </p>
                    <p
                      className={`text-[10px] ${importType === "fechamento" ? "text-slate-500 dark:text-slate-400 italic" : "text-slate-400"}`}
                    >
                      Movimentação Setorial
                    </p>
                  </div>
                  <div
                    className={`ml-auto w-4 h-4 rounded-full ${importType === "fechamento" ? "border-4 border-primary" : "border border-slate-300 dark:border-[#29407a]"}`}
                  />
                </button>

                <button
                  onClick={() => setImportType("products_base")}
                  className={`flex items-center gap-3 p-3 rounded-lg text-left transition-all cursor-pointer ${
                    importType === "products_base"
                      ? "border-2 border-primary bg-indigo-50/50 dark:bg-indigo-500/15"
                      : "border border-slate-200/80 dark:border-[#1e3264] hover:border-indigo-400/60 group"
                  }`}
                >
                  <Database
                    className={`w-5 h-5 ${importType === "products_base" ? "text-primary" : "text-slate-400 group-hover:text-primary"}`}
                  />
                  <div>
                    <p className={`text-xs font-bold uppercase tracking-tight ${importType === "products_base" ? "text-primary" : "text-slate-700 dark:text-slate-200"}`}>
                      Dicionário de Produtos
                    </p>
                  </div>
                  <div className={`ml-auto w-4 h-4 rounded-full ${importType === "products_base" ? "border-4 border-primary" : "border border-slate-300 dark:border-[#29407a]"}`} />
                </button>

                <button
                  onClick={() => setImportType("entradas_setor")}
                  className={`flex items-center gap-3 p-3 rounded-lg text-left transition-all cursor-pointer ${
                    importType === "entradas_setor"
                      ? "border-2 border-primary bg-indigo-50/50 dark:bg-indigo-500/15"
                      : "border border-slate-200/80 dark:border-[#1e3264] hover:border-indigo-400/60 group"
                  }`}
                >
                  <Inbox
                    className={`w-5 h-5 ${importType === "entradas_setor" ? "text-primary" : "text-slate-400 group-hover:text-primary"}`}
                  />
                  <div>
                    <p className={`text-xs font-bold uppercase tracking-tight ${importType === "entradas_setor" ? "text-primary" : "text-slate-700 dark:text-slate-200"}`}>
                      Entradas no Setor
                    </p>
                  </div>
                  <div className={`ml-auto w-4 h-4 rounded-full ${importType === "entradas_setor" ? "border-4 border-primary" : "border border-slate-300 dark:border-[#29407a]"}`} />
                </button>

                <button
                  onClick={() => setImportType("saidas_setor")}
                  className={`flex items-center gap-3 p-3 rounded-lg text-left transition-all cursor-pointer ${
                    importType === "saidas_setor"
                      ? "border-2 border-primary bg-indigo-50/50 dark:bg-indigo-500/15"
                      : "border border-slate-200/80 dark:border-[#1e3264] hover:border-indigo-400/60 group"
                  }`}
                >
                  <ArrowRightLeft
                    className={`w-5 h-5 ${importType === "saidas_setor" ? "text-primary" : "text-slate-400 group-hover:text-primary"}`}
                  />
                  <div>
                    <p className={`text-xs font-bold uppercase tracking-tight ${importType === "saidas_setor" ? "text-primary" : "text-slate-700 dark:text-slate-200"}`}>
                      Saídas do Setor
                    </p>
                  </div>
                  <div className={`ml-auto w-4 h-4 rounded-full ${importType === "saidas_setor" ? "border-4 border-primary" : "border border-slate-300 dark:border-[#29407a]"}`} />
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-[#1c2e5e]">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3">
                Upload do Arquivo
              </h3>
              <div className="group relative bg-slate-100/70 dark:bg-[#132247] border-2 border-dashed border-slate-300 dark:border-[#29407a] rounded-xl p-8 text-center transition-all hover:bg-indigo-50 dark:hover:bg-[#172957] hover:border-indigo-300 dark:hover:border-indigo-500/50">
                <Upload className="w-10 h-10 text-slate-400 group-hover:text-primary transition-colors mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Arraste a planilha (.xls, .xlsx)
                </p>
                <div className="mt-2 flex flex-col items-center gap-2">
                  <button className="px-4 py-1.5 bg-white dark:bg-[#0f1b38] text-primary text-[10px] font-bold border border-indigo-200 dark:border-[#1e3264] rounded shadow-xs hover:bg-indigo-50 dark:hover:bg-[#162752] transition-colors uppercase tracking-wider relative">
                    <input
                      type="file"
                      accept=".xlsx, .xls"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    SELECIONAR PLANILHA
                  </button>
                  {fileName && (
                    <span
                      className="text-[10px] font-medium text-primary mt-2 truncate w-full px-2"
                      title={fileName}
                    >
                      {fileName}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        <div className="col-span-12 lg:col-span-8 space-y-6">
          <section className="bg-surface-container-lowest rounded-xl shadow-sm border border-slate-200/80 dark:border-[#1e3264] overflow-hidden h-full flex flex-col">
            <div className="p-6 border-b border-slate-100 dark:border-[#1c2e5e] flex justify-between items-center bg-slate-50/50 dark:bg-[#0c1732]">
              <h2 className="text-lg font-headline font-bold text-primary">
                Status e Prévia
              </h2>
              <button 
                onClick={() => setShowStructure(!showStructure)}
                className="flex items-center gap-2 px-4 py-1.5 border border-primary/30 text-primary text-[10px] font-bold rounded hover:bg-primary/10 transition-all uppercase tracking-widest cursor-pointer"
              >
                {showStructure ? "Ocultar Estrutura Padrão" : "Ver Estrutura Padrão"}
              </button>
            </div>

            <div className="flex-1 overflow-x-auto custom-scrollbar p-6 bg-slate-50/30 dark:bg-[#0c1732]/40 flex flex-col">
              {showStructure ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-700 dark:text-slate-200 p-10 text-center animate-in fade-in zoom-in-95 duration-200">
                  <h3 className="text-xl font-headline font-bold mb-6 text-primary">
                    Estrutura Exigida
                  </h3>
                  <div className="bg-white dark:bg-[#0f1b38] p-4 rounded-lg shadow-sm border border-slate-200/80 dark:border-[#1e3264] w-full max-w-lg text-left">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3 border-b border-slate-100 dark:border-[#1c2e5e] pb-2">
                       {importType === 'monitoring' ? 'Monitoramento da Equipe' : importType === 'products_base' ? 'Dicionário de Produtos' : importType === 'attendance' ? 'Atrasos de Ponto' : importType === 'entradas_setor' ? 'Entradas no Setor' : importType === 'saidas_setor' ? 'Saídas do Setor' : 'Fechamento Mês'}
                    </p>
                    <ul className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-700 dark:text-slate-200 uppercase">
                      {(importType === "monitoring"
                        ? MONITORING_COLUMNS
                        : importType === "fechamento"
                          ? FECHAMENTO_COLUMNS
                          : importType === "products_base"
                            ? PRODUCTS_BASE_COLUMNS
                            : importType === "entradas_setor"
                              ? ENTRADAS_SETOR_COLUMNS
                              : importType === "saidas_setor"
                                ? SAIDAS_SETOR_COLUMNS
                                : ATTENDANCE_COLUMNS
                      ).map((col) => (
                        <li key={col} className="flex items-center gap-1.5 truncate" title={col}>
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" /> {col}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <>
                  {uploadStatus === "idle" && (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-10 text-center">
                  <FileText className="w-16 h-16 mb-4 opacity-20" />
                  <p className="text-sm font-medium">Nenhum arquivo enviado.</p>
                  <p className="text-xs mt-1">
                    Selecione uma planilha para visualizar o status da
                    validação.
                  </p>
                </div>
              )}

              {uploadStatus === "validating" && (
                <div className="flex-1 flex flex-col items-center justify-center text-primary p-10 text-center">
                  <Loader2 className="w-16 h-16 mb-4 animate-spin opacity-50" />
                  <p className="text-sm font-bold animate-pulse">
                    Lendo e validando estrutura do arquivo...
                  </p>
                </div>
              )}

              {uploadStatus === "saving" && (
                <div className="flex-1 flex flex-col items-center justify-center text-primary p-10 text-center space-y-4">
                  <Loader2 className="w-16 h-16 animate-spin opacity-60" />
                  <div>
                    <p className="text-base font-bold">
                      Gravando {tempParsedData.length.toLocaleString("pt-BR")} registros com segurança na nuvem...
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {saveProgress && saveProgress.total > 0
                        ? `Enviando lote ${saveProgress.done} de ${saveProgress.total}. Não feche ou atualize esta página.`
                        : "Preparando gravação persistente. Aguarde a confirmação..."}
                    </p>
                  </div>
                  {saveProgress && saveProgress.total > 0 && (
                    <div className="w-full max-w-sm bg-slate-200 dark:bg-[#132247] rounded-full h-2.5 overflow-hidden">
                      <div
                        className="bg-indigo-600 h-full transition-all duration-300"
                        style={{ width: `${Math.round((saveProgress.done / saveProgress.total) * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {uploadStatus === "success" && (
                <div className="flex-1 flex flex-col items-center justify-center text-emerald-700 dark:text-emerald-300 p-10 text-center bg-emerald-50/50 dark:bg-emerald-500/10 rounded-xl border border-emerald-200 dark:border-emerald-500/30">
                  <CheckCircle2 className="w-16 h-16 mb-4" />
                  <h3 className="text-xl font-headline font-bold mb-2">
                    Estrutura Validada com Sucesso!
                  </h3>
                  <p className="text-sm font-medium opacity-80 mb-6">
                    A planilha "{fileName}" ({tempParsedData.length.toLocaleString("pt-BR")} linhas) atende aos requisitos de
                    colunas para o módulo selecionado.
                  </p>

                  {importType === "saidas_setor" && !detectedDateHeader && (
                    <div className="mb-5 w-full max-w-lg text-left bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-200 rounded-xl p-3.5 text-xs font-semibold flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <span>
                        Nenhuma coluna de data foi detectada nesta planilha (ex: <strong>DATA DA CRIAÇÃO</strong> ou <strong>DATA</strong>). Sem datas nos registros, o gráfico temporal exibirá todo o volume agrupado na data de hoje.
                      </span>
                    </div>
                  )}

                  <div className="bg-white dark:bg-[#0f1b38] p-4 rounded-lg shadow-sm border border-slate-200/80 dark:border-[#1e3264] w-full max-w-lg text-left">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 mb-3 border-b border-slate-100 dark:border-[#1c2e5e] pb-2">
                      Colunas Identificadas
                    </p>
                    <ul className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-700 dark:text-slate-200 uppercase">
                      {(importType === "monitoring"
                        ? MONITORING_COLUMNS
                        : importType === "fechamento"
                          ? FECHAMENTO_COLUMNS
                          : importType === "products_base"
                            ? PRODUCTS_BASE_COLUMNS
                            : importType === "entradas_setor"
                              ? ENTRADAS_SETOR_COLUMNS
                              : importType === "saidas_setor"
                                ? SAIDAS_SETOR_COLUMNS
                                : ATTENDANCE_COLUMNS
                      ).map((col) => (
                        <li
                          key={col}
                          className="flex items-center gap-1.5 truncate"
                          title={col}
                        >
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />{" "}
                          {col}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {uploadStatus === "error" && (
                <div className="flex-1 flex flex-col items-start justify-center p-8 bg-rose-50/70 dark:bg-rose-500/10 rounded-xl border border-rose-200 dark:border-rose-500/30">
                  <div className="flex items-center gap-3 mb-4 text-rose-600 dark:text-rose-400">
                    <XCircle className="w-8 h-8" />
                    <h3 className="text-xl font-headline font-bold">
                      {saveError ? "Falha ao Salvar Importação" : "Mapeamento Incorreto"}
                    </h3>
                  </div>
                  {saveError ? (
                    <>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-4">
                        Os dados de "{fileName}" não puderam ser confirmados no banco de dados. A importação não foi registrada como ativa para evitar inconsistências.
                      </p>
                      <div className="w-full max-w-lg bg-white dark:bg-[#0f1b38] px-4 py-3 rounded border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-300 mb-4">
                        {saveError}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Verifique sua conexão e selecione a planilha novamente para reenviar.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-6">
                        O arquivo "{fileName}" não possui a estrutura exigida. As
                        seguintes colunas não foram encontradas na primeira linha da
                        planilha:
                      </p>
                      <ul className="space-y-2 mb-6 w-full max-w-lg">
                        {errorDetails.map((err, idx) => (
                          <li
                            key={idx}
                            className="flex items-center gap-2 bg-white dark:bg-[#0f1b38] px-4 py-2 rounded border border-rose-200 dark:border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-300 uppercase shadow-xs"
                          >
                            <AlertTriangle className="w-4 h-4 shrink-0" /> {err}
                          </li>
                        ))}
                      </ul>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Corrija sua planilha e tente enviar novamente.
                      </p>
                    </>
                  )}
                </div>
              )}
                </>
              )}
            </div>

            <div className="p-8 bg-slate-50/50 dark:bg-[#0c1732] flex flex-col items-center border-t border-slate-100 dark:border-[#1c2e5e]">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 text-center max-w-sm font-medium">
                Certifique-se de que o arquivo segue a arquitetura do respectivo
                módulo antes de prosseguir com a consolidação final.
              </p>
              <button
                disabled={uploadStatus !== "success"}
                onClick={handleSaveAndStart}
                className={`w-full sm:w-auto px-12 py-4 rounded-md font-bold transition-all flex items-center justify-center gap-3 group shadow-lg uppercase tracking-widest text-sm ${
                  uploadStatus === "success"
                    ? "bg-indigo-900 dark:bg-indigo-600 text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 cursor-pointer"
                    : "bg-slate-200 dark:bg-[#162752] text-slate-400 cursor-not-allowed shadow-none"
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Salvar e Iniciar Carga</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      <div className="bg-primary-container p-1 rounded-xl shadow-xl shadow-primary/10 overflow-hidden">
        <div className="bg-primary-container rounded-lg p-8 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-2 text-center md:text-left">
            <h3 className="text-xl font-headline font-bold text-white">
              Soberania de Dados
            </h3>
            <p className="text-blue-100/70 text-sm max-w-xl">
              A arquitetura exigida garante que os motores de auditoria "The
              Architect" processem as informações com 99.9% de precisão
              operacional.
            </p>
          </div>
          <div className="flex -space-x-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-10 h-10 rounded-full border-2 border-primary-container overflow-hidden bg-slate-200 dark:bg-[#132247]"
              >
                <img
                  src={`https://picsum.photos/seed/auditor${i}/100/100`}
                  alt="Auditor"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
            <div className="w-10 h-10 rounded-full border-2 border-primary-container bg-blue-800 flex items-center justify-center text-[10px] font-bold text-white">
              +12
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="text-xl font-headline font-bold text-primary flex items-center gap-2">
          <Clock className="w-5 h-5" /> Histórico Dinâmico de Lotes
        </h2>
        <div className="bg-surface-container-lowest rounded-xl shadow-sm border border-slate-200/80 dark:border-[#1e3264] overflow-hidden relative min-h-[150px]">
          {importHistory.length === 0 ? (
            <div className="p-10 flex flex-col items-center justify-center text-slate-400">
               <span className="text-sm font-medium">Nenhum lote importado recentemente.</span>
               <span className="text-xs">Os últimos arquivos consolidados aparecerão aqui.</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#1c2e5e]">
              {importHistory.map((history) => (
                <div key={history.id} className="p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-[#132247] transition-colors">
                   <div className="flex items-start gap-4">
                     <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 rounded-lg flex items-center justify-center shrink-0">
                       <FileText className="w-5 h-5" />
                     </div>
                     <div>
                       <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 break-all">{history.file_name}</h3>
                       <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500 dark:text-slate-400">
                         <span className="flex items-center gap-1 font-medium bg-slate-100 dark:bg-[#162752] text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded">
                            {history.module === 'monitoring' ? <Users className="w-3 h-3" /> : history.module === 'entradas_setor' ? <Inbox className="w-3 h-3" /> : history.module === 'saidas_setor' ? <ArrowRightLeft className="w-3 h-3" /> : history.module.includes('maintenance') || history.module === 'scheduling' ? <PenTool className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                            {history.module === 'monitoring' ? 'Monitoramento' : history.module === 'entradas_setor' ? 'Entradas Setor' : history.module === 'saidas_setor' ? 'Saídas Setor' : history.module === 'maintenance_in' ? 'Entrada Manut.' : history.module === 'maintenance_out' ? 'Saída Manut.' : history.module === 'scheduling' ? 'Agendamentos' : history.module === 'products_base' ? 'Dicionário Produtos' : history.module === 'attendance' ? 'Ponto' : history.module === 'fechamento' ? 'Fechamento' : 'Outros'}
                         </span>
                         <span className="flex items-center gap-1">
                           <Clock className="w-3 h-3" />
                           {new Date(history.created_at).toLocaleString('pt-BR')}
                         </span>
                         {history.users?.name && (
                           <span className="flex items-center gap-1">
                             <span className="w-4 h-4 bg-indigo-600 text-white rounded-full flex items-center justify-center text-[8px] font-bold">
                               {history.users.name.charAt(0).toUpperCase()}
                             </span>
                             {history.users.name}
                           </span>
                         )}
                       </div>
                     </div>
                   </div>
                   
                   <button 
                     disabled={deletingId === history.id}
                     onClick={() => handleDeleteHistory(history.id, history.file_name)}
                     className={`px-3 py-2 bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-200/70 dark:border-rose-500/30 rounded hover:bg-rose-100 dark:hover:bg-rose-500/25 transition-colors flex items-center gap-2 text-xs font-bold ${deletingId === history.id ? "opacity-60 cursor-wait" : "cursor-pointer"}`}
                     title={`Excluir registros de ${history.file_name}`}
                   >
                     {deletingId === history.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                     {deletingId === history.id ? "Excluindo..." : "Excluir Lote"}
                   </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
