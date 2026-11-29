/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, LoaderCircle, RefreshCw, ShieldAlert, X } from "lucide-react";
import { ApiError } from "../../../../services/httpClient";
import { gradebookService, type GradebookUnlockRequest } from "../../../../services/gradebookService";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { MmModal } from "../../components/MmModal";

export const GradebookUnlockAdminPage: React.FC = () => {
  const [items, setItems] = useState<GradebookUnlockRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<{item:GradebookUnlockRequest;decision:"APPROVE"|"REJECT"}|null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);setError("");
    try { setItems(await gradebookService.listPendingUnlockRequests()); }
    catch(e) { setError(e instanceof ApiError?e.message:"Không thể tải hàng chờ quản trị."); }
    finally { setLoading(false); }
  }, []);
  useEffect(()=>{void load();},[load]);
  const decide = async () => {
    if(!selected)return;setSaving(true);setError("");
    try {await gradebookService.decideUnlockRequest(selected.item.id,selected.decision,reason.trim());setSelected(null);setReason("");await load();}
    catch(e) {setError(e instanceof ApiError?e.message:"Không xử lý được yêu cầu.");}
    finally {setSaving(false);}
  };
  return <main className="mx-auto min-h-screen w-full max-w-5xl space-y-5 bg-[#f5f7fa] px-4 py-8 sm:px-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#7A4100]">QUẢN TRỊ HỌC VỤ</p><h1 className="mt-1 font-mm-display text-3xl font-semibold text-[#0F2236]">Yêu cầu mở khóa sổ điểm</h1><p className="mt-2 text-sm text-mm-text-secondary">Phê duyệt có lý do; người gửi yêu cầu không thể tự duyệt. Chấp thuận mở quyền ghi tối đa 24 giờ.</p></div><MmButton variant="secondary" onClick={()=>void load()} disabled={loading}><RefreshCw size={16}/>Tải lại</MmButton></header>
    {error&&<div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</div>}
    {loading?<div role="status" className="flex justify-center p-10 text-sm text-mm-text-secondary"><LoaderCircle className="mr-2 h-5 w-5 animate-spin"/>Đang tải yêu cầu…</div>:items.length===0?<MmCard padding="lg" className="text-center"><ShieldAlert className="mx-auto h-8 w-8 text-mm-text-muted"/><p className="mt-3 font-semibold text-[#0F2236]">Không có yêu cầu đang chờ</p></MmCard>:<div className="space-y-3">{items.map(item=><MmCard key={item.id} padding="md" className="!rounded-xl"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-mm-text-secondary">Môn học <code>{item.course_id}</code></p><p className="mt-1 text-sm text-mm-text-secondary">Yêu cầu bởi <code>{item.requester_id}</code> · {new Date(item.created_at).toLocaleString("vi-VN")}</p><p className="mt-3 text-sm font-semibold text-[#0F2236]">Công văn: {item.reference_code}</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.request_reason}</p></div><Link to={`/courses/${item.course_id}/gradebook`} className="text-xs font-semibold text-blue-700 underline">Mở Gradebook</Link></div><div className="mt-4 flex justify-end gap-2"><MmButton variant="secondary" onClick={()=>{setReason("");setSelected({item,decision:"REJECT"});}}><X size={15}/>Từ chối</MmButton><MmButton variant="brand" onClick={()=>{setReason("");setSelected({item,decision:"APPROVE"});}}><Check size={15}/>Phê duyệt</MmButton></div></MmCard>)}</div>}
    <MmModal open={Boolean(selected)} title={selected?.decision==="APPROVE"?"Phê duyệt mở khóa":"Từ chối yêu cầu"} subtitle={selected?.item.reference_code} onClose={()=>setSelected(null)} closeOnBackdrop={false} footer={<><MmButton variant="secondary" onClick={()=>setSelected(null)}>Hủy</MmButton><MmButton variant={selected?.decision==="APPROVE"?"brand":"danger"} loading={saving} disabled={reason.trim().length<30||saving} onClick={()=>void decide()}>{selected?.decision==="APPROVE"?"Phê duyệt 24 giờ":"Xác nhận từ chối"}</MmButton></>}>
      <label className="block text-sm font-semibold text-[#0F2236]">Lý do / nội dung quyết định (tối thiểu 30 ký tự)<textarea value={reason} onChange={event=>setReason(event.target.value)} minLength={30} maxLength={4000} rows={5} className="mt-2 w-full rounded-lg border border-mm-border p-3 font-normal"/></label>
    </MmModal>
  </main>;
};
