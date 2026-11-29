import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calculator, RefreshCw, Search, ShieldCheck, TriangleAlert } from "lucide-react";
import { ApiError } from "../../../../services/httpClient";
import { gradebookService } from "../../../../services/gradebookService";
import type { CalculationBreakdown, GradebookPageData, StudentGrade } from "../../../../types/gradebook";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { TeacherLayout } from "../../layouts/TeacherLayout";

const scoreText = (value: number | null | undefined) => value == null ? "—" : value.toFixed(1);

export const GradebookPage: React.FC = () => {
  const { courseId = "" } = useParams<{courseId:string}>();
  const [data, setData] = useState<GradebookPageData | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [detail, setDetail] = useState<{student:StudentGrade; breakdown:CalculationBreakdown} | null>(null);
  const dialogRef = useRef<HTMLElement | null>(null);
  const [showStructure, setShowStructure] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupWeight, setGroupWeight] = useState("0");
  const [groupScope, setGroupScope] = useState<"PROCESS"|"FINAL">("PROCESS");
  const [manualGroupId, setManualGroupId] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualMax, setManualMax] = useState("10");
  const [manualSubweight, setManualSubweight] = useState("");
  const [groupWeights, setGroupWeights] = useState<Record<string,string>>({});
  const [groupSettings, setGroupSettings] = useState<Record<string,{category_scope:"PROCESS"|"FINAL";distribution_mode:"EQUAL"|"CUSTOM"|"MULTIPLIER";drop_lowest_count:number;is_hurdle:boolean;hurdle_min_score:number|null;is_active:boolean}>>({});

  const load = useCallback(async () => {
    if (!courseId) return;
    setBusy(true); setError("");
    try { const next = await gradebookService.get(courseId); setData(next); setGroupWeights(Object.fromEntries(next.groups.map(group=>[group.id,String(group.weight_percent)]))); setGroupSettings(Object.fromEntries(next.groups.map(group=>[group.id,{category_scope:group.category_scope,distribution_mode:group.distribution_mode,drop_lowest_count:group.drop_lowest_count,is_hurdle:group.is_hurdle,hurdle_min_score:group.hurdle_min_score,is_active:group.is_active}]))); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Chưa thể tải sổ điểm. Hãy thử lại."); }
    finally { setBusy(false); }
  }, [courseId]);
  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!detail) return;
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setDetail(null); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) { event.preventDefault(); dialogRef.current.focus(); return; }
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => { window.removeEventListener("keydown", onKeyDown); returnFocus?.focus(); };
  }, [detail]);

  const columns = useMemo(() => data?.groups.flatMap(group => group.columns.filter(column=>column.is_active).map(column => ({...column, groupName:group.group_name, groupWeight:group.weight_percent}))) ?? [], [data]);
  const students = useMemo(() => (data?.students ?? []).filter(s => `${s.full_name} ${s.user_code ?? ""} ${s.email}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [data, query]);

  const saveScore = async (student: StudentGrade, columnId: string, raw: string) => {
    const column = columns.find(item => item.id === columnId); if (!column) return;
    const value = raw.trim() === "" ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > column.max_points)) {
      setError(`Điểm cần nằm từ 0 đến ${column.max_points}.`); return;
    }
    const cell = student.cells[columnId];
    try {
      const saved = await gradebookService.updateScore(courseId, {column_id:columnId,user_id:student.user_id,official_score:value,expected_version:cell?.version ?? 0});
      setData(current => current ? {...current,students:current.students.map(row => row.user_id !== student.user_id ? row : {...row,cells:{...row.cells,[columnId]:{grade_id:saved.grade_id,official_score:value,proposed_ai_score:cell?.proposed_ai_score ?? null,is_overridden:true,version:saved.version}},total_score_10:saved.total_score_10 ?? row.total_score_10})} : current);
      setError(""); setNotice(`Đã lưu điểm của ${student.full_name}.`);
    } catch(e) { setError(e instanceof ApiError ? e.message : "Không lưu được điểm. Tải lại dữ liệu để kiểm tra phiên bản mới nhất."); }
  };

  const recalculate = async () => {
    setBusy(true); setError(""); setNotice("");
    try { const result = await gradebookService.recalculate(courseId); await load(); setNotice(`Đã tính lại ${result.students_calculated} sinh viên; ${result.is_provisional_count} kết quả còn tạm tính.`); }
    catch(e) { setError(e instanceof ApiError ? e.message : "Chưa thể tính lại sổ điểm."); }
    finally { setBusy(false); }
  };

  const addGroup = async () => {
    if (!data || groupName.trim().length < 2) { setError("Tên nhóm điểm cần có ít nhất 2 ký tự."); return; }
    setBusy(true); setError("");
    try {
      const groups = [...data.groups.map(({id,version,group_name})=>({id,version,group_name,...groupSettings[id],weight_percent:Number(groupWeights[id] ?? 0)})), {group_name:groupName.trim(),category_scope:groupScope,weight_percent:Number(groupWeight),distribution_mode:"EQUAL" as const,drop_lowest_count:0,is_hurdle:false,hurdle_min_score:4,is_active:true}];
      await gradebookService.updateStructure(courseId,{expected_version:data.structure_version,groups});
      setGroupName("");setGroupWeight("0");await load();setNotice("Đã thêm nhóm điểm vào cấu trúc nháp.");
    } catch(e) { setError(e instanceof ApiError ? e.message : "Không lưu được nhóm điểm."); }
    finally {setBusy(false);}
  };

  const saveWeights = async () => {
    if (!data) return;
    setBusy(true);setError("");
    try {
      const groups=data.groups.map(({id,version,group_name})=>({id,version,group_name,...groupSettings[id],weight_percent:Number(groupWeights[id] ?? 0)}));
      await gradebookService.updateStructure(courseId,{expected_version:data.structure_version,groups});
      await load();setNotice("Đã lưu trọng số nhóm điểm.");
    } catch(e) { setError(e instanceof ApiError ? e.message : "Không lưu được trọng số."); }
    finally {setBusy(false);}
  };

  const addManualColumn = async () => {
    const group=data?.groups.find(item=>item.id===manualGroupId && item.is_active);
    if (!group || manualTitle.trim().length < 2) { setError("Chọn nhóm đang hoạt động và nhập tên đầu điểm ít nhất 2 ký tự."); return; }
    const payload:{item_type:string;title:string;max_points:number;weight_within_group?:number;multiplier?:number}={item_type:"MANUAL",title:manualTitle.trim(),max_points:Number(manualMax)};
    if(group.distribution_mode==="CUSTOM") payload.weight_within_group=Number(manualSubweight);
    if(group.distribution_mode==="MULTIPLIER") payload.multiplier=Number(manualSubweight);
    setBusy(true);setError("");
    try { await gradebookService.createColumn(courseId,group.id,payload);setManualTitle("");setManualSubweight("");await load();setNotice("Đã thêm cột điểm chấm tay."); }
    catch(e) { setError(e instanceof ApiError ? e.message : "Không thể thêm cột điểm. Kiểm tra tỷ lệ/hệ số trong nhóm."); }
    finally {setBusy(false);}
  };

  const saveColumnDistribution = async (columnId:string, version:number, mode:"CUSTOM"|"MULTIPLIER", raw:string) => {
    const value=Number(raw);
    if(!Number.isFinite(value)||value<=0||value>1000){setError("Tỷ lệ hoặc hệ số phải là số dương hợp lệ.");return;}
    try { await gradebookService.updateColumn(courseId,columnId,{expected_version:version,...(mode==="CUSTOM"?{weight_within_group:value}:{multiplier:value})});setError("");setNotice("Đã lưu phân bổ cột điểm.");await load(); }
    catch(e) { setError(e instanceof ApiError ? e.message : "Không lưu được phân bổ cột. Kiểm tra tổng tỷ lệ nhóm."); }
  };

  const showBreakdown = async (student: StudentGrade) => {
    try { setDetail({student,breakdown:await gradebookService.breakdown(courseId,student.user_id)}); }
    catch(e) { setError(e instanceof ApiError ? e.message : "Chưa thể tải phân tích điểm."); }
  };

  return <TeacherLayout>
    <main id="main-content" className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <Link to={`/courses/${courseId}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-mm-text-secondary hover:text-mm-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-blue-hover"><ArrowLeft size={17}/> Trở về môn học</Link>
      <header className="flex flex-col justify-between gap-4 border-b border-mm-border pb-5 md:flex-row md:items-end">
        <div><p className="mb-1 text-sm font-semibold text-[#7A4100]">BẢNG ĐIỂM · {data?.course_name ?? "Đang tải môn học…"}</p><h1 className="font-mm-display text-3xl font-semibold tracking-tight text-[#0F2236]">Sổ điểm</h1><p className="mt-2 max-w-[68ch] text-sm leading-6 text-mm-text-secondary">Quản lý điểm theo nhóm, kiểm tra trọng số và xem cách tính tổng kết của từng sinh viên.</p></div>
        <div className="flex flex-wrap gap-2"><MmButton variant="secondary" onClick={() => void load()} disabled={busy}><RefreshCw size={16}/> Tải lại</MmButton><MmButton onClick={() => void recalculate()} disabled={busy || !data?.is_ready}><Calculator size={16}/> {busy ? "Đang xử lý…" : "Tính lại điểm"}</MmButton></div>
      </header>
      {error && <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"><TriangleAlert size={18} aria-hidden="true"/><p>{error}</p></div>}
      {notice && <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"><ShieldCheck size={18}/>{notice}</div>}
      <section aria-label="Cấu trúc nhóm điểm" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(data?.groups ?? []).map(group => <MmCard key={group.id} padding="sm" className="!rounded-xl !border-[#cfe8ef] !bg-[#f5fbfd] !shadow-none"><div className="flex justify-between gap-3"><div><h2 className="font-semibold text-[#0F2236]">{group.group_name}</h2><p className="mt-1 text-xs text-mm-text-secondary">{group.category_scope === "PROCESS" ? "Quá trình" : "Cuối kỳ"} · {group.distribution_mode === "EQUAL" ? "Chia đều" : group.distribution_mode === "CUSTOM" ? "Tỷ lệ riêng" : "Theo hệ số"}</p></div><strong className="tabular-nums text-lg text-[#7A4100]">{group.weight_percent}%</strong></div><p className="mt-3 border-t border-[#d9edf2] pt-2 text-xs text-mm-text-secondary">{group.columns.length} cột điểm{group.is_hurdle ? ` · ngưỡng đạt ${group.hurdle_min_score ?? 4}` : ""}</p></MmCard>)}
        {!data?.groups.length && !busy && <MmCard padding="md" className="sm:col-span-2 xl:col-span-4"><p className="font-semibold text-[#0F2236]">Chưa có cấu trúc điểm</p><p className="mt-1 text-sm text-mm-text-secondary">Tạo nhóm điểm trong cấu hình Gradebook trước khi nhập hoặc tính điểm.</p></MmCard>}
      </section>
      <div className="flex justify-end"><MmButton variant="secondary" onClick={()=>setShowStructure(value=>!value)} aria-expanded={showStructure}>{showStructure ? "Đóng cấu hình" : "Cấu hình nhóm điểm"}</MmButton></div>
      {showStructure && <MmCard padding="md" className="!rounded-xl"><h2 className="font-mm-display text-lg font-semibold text-[#0F2236]">Cấu hình trọng số nhóm</h2><p className="mt-1 text-sm text-mm-text-secondary">Lưu cấu trúc từng phần khi cần. Nhóm có dữ liệu được lưu trữ thay vì xóa.</p><div className="mt-3 space-y-2">{(data?.groups ?? []).map(group=><div key={group.id} className="grid items-center gap-3 rounded-lg border border-mm-border p-3 sm:grid-cols-[1fr_140px]"><div><p className="font-medium text-[#0F2236]">{group.group_name}</p><p className="text-xs text-mm-text-secondary">{group.is_active ? "Đang dùng" : "Đã lưu trữ"}</p><div className="mt-2 grid gap-2 sm:grid-cols-2">{(["PROCESS","FINAL"] as const).map(scope=><button key={scope} type="button" aria-pressed={(groupSettings[group.id]?.category_scope ?? group.category_scope)===scope} onClick={()=>setGroupSettings(current=>({...current,[group.id]:{...current[group.id],category_scope:scope}}))} className={`min-h-10 rounded-md border px-3 text-xs font-semibold ${(groupSettings[group.id]?.category_scope ?? group.category_scope)===scope?"border-[#7FBBDD] bg-[#eaf6fa] text-[#0F2236]":"border-mm-border text-mm-text-secondary"}`}>{scope === "PROCESS" ? "Quá trình" : "Cuối kỳ"}</button>)}</div><div className="mt-2 flex flex-wrap items-center gap-3"><label className="text-xs text-mm-text-secondary">Phân bổ<select value={groupSettings[group.id]?.distribution_mode ?? group.distribution_mode} onChange={e=>setGroupSettings(current=>({...current,[group.id]:{...current[group.id],distribution_mode:e.target.value as "EQUAL"|"CUSTOM"|"MULTIPLIER"}}))} className="ml-2 min-h-10 rounded-md border border-mm-border bg-white px-2 text-sm text-[#0F2236]"><option value="EQUAL">Chia đều</option><option value="CUSTOM">Tỷ lệ riêng</option><option value="MULTIPLIER">Hệ số</option></select></label><label className="text-xs text-mm-text-secondary">Bỏ điểm thấp nhất<input aria-label={`Số cột bỏ thấp nhất trong ${group.group_name}`} type="number" min="0" max="100" value={groupSettings[group.id]?.drop_lowest_count ?? group.drop_lowest_count} onChange={e=>setGroupSettings(current=>({...current,[group.id]:{...current[group.id],drop_lowest_count:Number(e.target.value)}}))} className="ml-2 min-h-10 w-16 rounded-md border border-mm-border px-2 text-sm tabular-nums text-[#0F2236]"/></label><label className="flex min-h-10 items-center gap-2 text-xs text-mm-text-secondary"><input type="checkbox" checked={groupSettings[group.id]?.is_hurdle ?? group.is_hurdle} onChange={e=>setGroupSettings(current=>({...current,[group.id]:{...current[group.id],is_hurdle:e.target.checked}}))} className="h-4 w-4 accent-[#F58B05]"/>Điểm liệt</label>{(groupSettings[group.id]?.is_hurdle ?? group.is_hurdle) && <label className="text-xs text-mm-text-secondary">Ngưỡng<input type="number" min="1" max="5" step="0.1" value={groupSettings[group.id]?.hurdle_min_score ?? group.hurdle_min_score ?? 4} onChange={e=>setGroupSettings(current=>({...current,[group.id]:{...current[group.id],hurdle_min_score:Number(e.target.value)}}))} className="ml-2 min-h-10 w-20 rounded-md border border-mm-border px-2 text-base tabular-nums text-[#0F2236]"/></label>}<label className="flex min-h-10 items-center gap-2 text-xs font-semibold text-mm-text-secondary"><input type="checkbox" checked={groupSettings[group.id]?.is_active ?? group.is_active} onChange={e=>setGroupSettings(current=>({...current,[group.id]:{...current[group.id],is_active:e.target.checked}}))} className="h-4 w-4 accent-[#F58B05]"/>Đang sử dụng</label></div></div><label className="text-xs font-semibold text-mm-text-secondary">Trọng số (%)<input type="number" min="0" max="100" value={groupWeights[group.id] ?? group.weight_percent} disabled={!group.is_active} onChange={e=>setGroupWeights(items=>({...items,[group.id]:e.target.value}))} className="mt-1 min-h-11 w-full rounded-md border border-mm-border px-3 text-base tabular-nums text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/30"/></label></div>)}</div>{(data?.groups ?? []).filter(group=>group.is_active && group.distribution_mode!=="EQUAL").map(group=><section key={`columns-${group.id}`} className="mt-4 rounded-lg border border-mm-border p-3"><h3 className="font-semibold text-[#0F2236]">Phân bổ cột · {group.group_name}</h3><p className="mt-1 text-xs text-mm-text-secondary">{group.distribution_mode==="CUSTOM"?`Tổng tỷ lệ hiện tại: ${group.allocated_percent}% / 100%`:"Mỗi cột cần một hệ số dương."}</p><div className="mt-2 grid gap-2">{group.columns.filter(column=>column.is_active).map(column=><label key={column.id} className="grid items-center gap-2 text-sm sm:grid-cols-[1fr_140px]"><span className="text-[#0F2236]">{column.title} <span className="text-xs text-mm-text-secondary">· tối đa {column.max_points}</span></span><input type="number" min="0.1" step="0.1" key={`${column.id}-${column.version}`} defaultValue={group.distribution_mode==="CUSTOM"?column.weight_within_group ?? "":column.multiplier ?? ""} placeholder={group.distribution_mode==="CUSTOM"?"Tỷ lệ %":"Hệ số"} onBlur={event=>{const old=group.distribution_mode==="CUSTOM"?column.weight_within_group:column.multiplier;if(event.target.value!==String(old ?? ""))void saveColumnDistribution(column.id,column.version,group.distribution_mode as "CUSTOM"|"MULTIPLIER",event.target.value);}} className="min-h-11 rounded-md border border-mm-border px-3 text-base tabular-nums text-[#0F2236]"/></label>)}</div></section>)}<div className="mt-4 grid gap-3 rounded-lg border border-[#cfe8ef] bg-[#f5fbfd] p-4 sm:grid-cols-2 lg:grid-cols-[1fr_2fr_120px_140px_auto] lg:items-end"><label className="text-xs font-semibold text-mm-text-secondary">Nhóm điểm<select value={manualGroupId} onChange={e=>setManualGroupId(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-mm-border bg-white px-3 text-base text-[#0F2236]"><option value="">Chọn nhóm</option>{(data?.groups ?? []).filter(group=>group.is_active).map(group=><option key={group.id} value={group.id}>{group.group_name} · {group.distribution_mode}</option>)}</select></label><label className="text-xs font-semibold text-mm-text-secondary">Tên đầu điểm thủ công<input value={manualTitle} onChange={e=>setManualTitle(e.target.value)} placeholder="Ví dụ: Thuyết trình" className="mt-1 min-h-11 w-full rounded-md border border-mm-border px-3 text-base text-[#0F2236]"/></label><label className="text-xs font-semibold text-mm-text-secondary">Thang điểm<input type="number" min="0.1" step="0.1" value={manualMax} onChange={e=>setManualMax(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-mm-border px-3 text-base tabular-nums text-[#0F2236]"/></label>{data?.groups.find(group=>group.id===manualGroupId)?.distribution_mode!=="EQUAL" && <label className="text-xs font-semibold text-mm-text-secondary">{data?.groups.find(group=>group.id===manualGroupId)?.distribution_mode==="CUSTOM"?"Tỷ lệ (%)":"Hệ số"}<input type="number" min="0.1" step="0.1" value={manualSubweight} onChange={e=>setManualSubweight(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-mm-border px-3 text-base tabular-nums text-[#0F2236]"/></label>}<MmButton onClick={()=>void addManualColumn()} disabled={busy}>Thêm cột</MmButton></div><div className="mt-4 flex flex-wrap items-end gap-3 border-t border-mm-border pt-4"><label className="min-w-48 flex-1 text-xs font-semibold text-mm-text-secondary">Tên nhóm mới<input value={groupName} onChange={e=>setGroupName(e.target.value)} placeholder="Ví dụ: Bài tập" className="mt-1 min-h-11 w-full rounded-md border border-mm-border px-3 text-base text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/30"/></label><label className="w-32 text-xs font-semibold text-mm-text-secondary">Trọng số (%)<input type="number" min="0" max="100" value={groupWeight} onChange={e=>setGroupWeight(e.target.value)} className="mt-1 min-h-11 w-full rounded-md border border-mm-border px-3 text-base tabular-nums text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/30"/></label><label className="w-40 text-xs font-semibold text-mm-text-secondary">Phân loại<select value={groupScope} onChange={e=>setGroupScope(e.target.value as "PROCESS"|"FINAL")} className="mt-1 min-h-11 w-full rounded-md border border-mm-border bg-white px-3 text-base text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/30"><option value="PROCESS">Quá trình</option><option value="FINAL">Cuối kỳ</option></select></label><MmButton onClick={()=>void addGroup()} disabled={busy}>Thêm nhóm</MmButton><MmButton variant="secondary" onClick={()=>void saveWeights()} disabled={busy || !data}>Lưu trọng số</MmButton></div></MmCard>}
      <MmCard padding="none" className="!overflow-hidden !rounded-xl">
        <div className="flex flex-col justify-between gap-3 border-b border-mm-border p-4 sm:flex-row sm:items-center"><div><h2 className="font-mm-display text-lg font-semibold text-[#0F2236]">Danh sách sinh viên</h2><p className="mt-1 text-sm text-mm-text-secondary">Trọng số hiện tại: <strong className="tabular-nums">{data?.total_weight ?? 0}%</strong>{data && !data.is_ready && " · Cần hoàn chỉnh cấu trúc 100% để tính tổng kết."}</p></div><label className="relative block w-full sm:max-w-xs"><span className="sr-only">Tìm sinh viên</span><Search size={16} className="absolute left-3 top-3 text-mm-text-muted"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm tên, mã hoặc email" className="min-h-11 w-full rounded-lg border border-mm-border bg-white pl-9 pr-3 text-base text-[#0F2236] placeholder:text-mm-text-muted focus:border-[#7FBBDD] focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/30"/></label></div>
        {busy && !data ? <div className="p-10 text-center text-sm text-mm-text-secondary" role="status">Đang tải sổ điểm…</div> : !students.length ? <div className="p-10 text-center"><p className="font-semibold text-[#0F2236]">{query ? "Không tìm thấy sinh viên" : "Chưa có sinh viên đang học"}</p><p className="mt-1 text-sm text-mm-text-secondary">{query ? "Thử tìm theo tên hoặc mã sinh viên khác." : "Sinh viên trong danh sách môn học sẽ xuất hiện tại đây."}</p></div> : <> <div className="space-y-3 p-3 lg:hidden">{students.map(student=><MmCard key={student.user_id} padding="sm" className="!rounded-xl !shadow-none"><button type="button" onClick={()=>void showBreakdown(student)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7FBBDD]"><span><span className="block font-semibold text-[#0F2236]">{student.full_name}</span><span className="text-xs text-mm-text-secondary">{student.user_code || student.email}</span></span><span className="text-right"><strong className="block tabular-nums text-[#0F2236]">{scoreText(student.total_score_10)}</strong><span className="text-xs text-mm-text-secondary">{student.is_provisional?"Tạm tính":student.letter_grade ?? "Đã tính"}</span></span></button><div className="mt-3 divide-y divide-mm-border">{columns.map(col=>{const cell=student.cells[col.id];return <label key={col.id} className="flex min-h-12 items-center justify-between gap-3 py-2 text-sm"><span className="min-w-0"><span className="block truncate font-medium text-[#0F2236]">{col.title}</span><span className="text-xs text-mm-text-secondary">{col.groupName} · tối đa {col.max_points}</span></span><input type="number" min="0" max={col.max_points} step="0.1" defaultValue={cell?.official_score ?? ""} key={`${student.user_id}-${col.id}-${cell?.version ?? 0}`} onBlur={event=>{const old=cell?.official_score==null?"":String(cell.official_score);if(event.target.value!==old)void saveScore(student,col.id,event.target.value);}} className="min-h-11 w-24 shrink-0 rounded-md border border-mm-border bg-white px-2 text-base tabular-nums text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/30" aria-label={`${col.title}, điểm của ${student.full_name}`}/></label>;})}<div className="flex justify-between py-3 text-sm"><span>Quá trình / cuối kỳ</span><span className="tabular-nums">{scoreText(student.process_score_10)} / {scoreText(student.final_score_10)}</span></div></div></MmCard>)}</div><div className="hidden max-h-[68vh] overflow-auto lg:block" role="region" aria-label="Bảng điểm, cuộn trong vùng này để xem thêm cột" tabIndex={0}><table className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-sm"><thead className="sticky top-0 z-10 bg-[#f5fbfd] text-xs text-mm-text-secondary"><tr><th scope="col" className="sticky left-0 z-20 min-w-56 border-b border-r border-mm-border bg-[#f5fbfd] px-4 py-3">Sinh viên</th>{columns.map(col=><th scope="col" key={col.id} className="min-w-32 border-b border-mm-border px-3 py-3"><span className="block font-semibold text-[#0F2236]">{col.title}</span><span className="mt-1 block">{col.groupName} · tối đa {col.max_points}</span></th>)}<th scope="col" className="min-w-28 border-b border-mm-border px-3 py-3">Quá trình</th><th scope="col" className="min-w-28 border-b border-mm-border px-3 py-3">Cuối kỳ</th><th scope="col" className="sticky right-0 z-20 min-w-28 border-b border-l border-mm-border bg-[#f5fbfd] px-3 py-3">Tổng kết</th></tr></thead><tbody>{students.map(student=><tr key={student.user_id} className="group hover:bg-[#f5fbfd]"><th scope="row" className="sticky left-0 z-[1] border-b border-r border-mm-border bg-white px-4 py-3 group-hover:bg-[#f5fbfd]"><button type="button" onClick={()=>void showBreakdown(student)} className="block min-h-11 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7FBBDD]"><span className="block font-semibold text-[#0F2236]">{student.full_name}</span><span className="mt-1 block text-xs font-normal text-mm-text-secondary">{student.user_code || student.email}</span></button></th>{columns.map(col=>{const cell=student.cells[col.id];return <td key={col.id} className="border-b border-mm-border px-3 py-2"><label className="sr-only" htmlFor={`${student.user_id}-${col.id}`}>{col.title}, điểm của {student.full_name}</label><input id={`${student.user_id}-${col.id}`} type="number" min="0" max={col.max_points} step="0.1" defaultValue={cell?.official_score ?? ""} key={`${student.user_id}-${col.id}-${cell?.version ?? 0}`} onBlur={e=>{const old=cell?.official_score == null ? "" : String(cell.official_score);if(e.target.value!==old)void saveScore(student,col.id,e.target.value);}} className="min-h-11 w-24 rounded-md border border-transparent bg-transparent px-2 text-base tabular-nums text-[#0F2236] hover:border-mm-border focus:border-[#7FBBDD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/30" aria-describedby={`${student.user_id}-${col.id}-scale`}/><span id={`${student.user_id}-${col.id}-scale`} className="sr-only">Điểm tối đa {col.max_points}</span></td>;})}<td className="border-b border-mm-border px-3 py-3 tabular-nums">{scoreText(student.process_score_10)}</td><td className="border-b border-mm-border px-3 py-3 tabular-nums">{scoreText(student.final_score_10)}</td><td className="sticky right-0 border-b border-l border-mm-border bg-white px-3 py-3 group-hover:bg-[#f5fbfd]"><span className="font-semibold tabular-nums text-[#0F2236]">{scoreText(student.total_score_10)}</span><span className="mt-1 block text-xs text-mm-text-secondary">{student.is_provisional ? "Tạm tính" : student.letter_grade ?? "Đã tính"}</span></td></tr>)}</tbody></table></div></>}
      </MmCard>
      {detail && <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F2236]/35 p-0 sm:items-center sm:p-4" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setDetail(null);}}><section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="breakdown-title" className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl"><div className="flex items-start justify-between gap-4"><div><p className="text-sm font-semibold text-[#7A4100]">PHÂN TÍCH ĐIỂM</p><h2 id="breakdown-title" className="mt-1 font-mm-display text-xl font-semibold text-[#0F2236]">{detail.student.full_name}</h2></div><button type="button" onClick={()=>setDetail(null)} className="min-h-11 min-w-11 rounded-lg text-xl text-mm-text-secondary hover:bg-[#f5fbfd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7FBBDD]" aria-label="Đóng phân tích điểm">×</button></div><div className="mt-5 divide-y divide-mm-border">{detail.breakdown.groups.map(group=><div key={group.group_id} className="flex items-center justify-between gap-4 py-3"><div><p className="font-medium text-[#0F2236]">{group.group_name} <span className="font-normal text-mm-text-secondary">· {group.weight_percent}%</span></p><p className="mt-1 text-xs text-mm-text-secondary">{group.missing_count ? `${group.missing_count} cột chưa có điểm` : group.hurdle_failed ? "Chưa đạt ngưỡng nhóm" : "Đã đủ dữ liệu nhóm"}</p></div><strong className="tabular-nums">{scoreText(group.score_10)}</strong></div>)}</div><div className="mt-4 rounded-lg bg-[#eaf6fa] p-4"><p className="text-sm text-mm-text-secondary">Điểm tổng kết</p><p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F2236]">{scoreText(detail.breakdown.total_score_10)} <span className="text-sm font-medium">/ 10 · {detail.breakdown.letter_grade ?? "Chưa xếp loại"}</span></p><p className="mt-2 text-xs text-mm-text-secondary">{detail.breakdown.is_provisional ? `Kết quả tạm tính, còn ${detail.breakdown.missing_columns_count} cột chưa chấm.` : "Kết quả đã tính từ điểm công bố."}</p></div></section></div>}
    </main>
  </TeacherLayout>;
};
