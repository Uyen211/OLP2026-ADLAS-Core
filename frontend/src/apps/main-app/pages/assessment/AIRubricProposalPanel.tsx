// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, CircleHelp, RefreshCw, Sparkles, X } from "lucide-react";
import { gradebookService, type AIRubricProposal } from "../../../../services/gradebookService";
import { MmButton } from "../../components/MmButton";
import { toast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";

const evidenceLabels: Record<AIRubricProposal["evidence_status"], string> = {
  SUFFICIENT: "Đủ minh chứng",
  INSUFFICIENT: "Thiếu minh chứng",
  CONFLICTING: "Có mâu thuẫn cần kiểm tra",
  HUMAN_REVIEW: "Cần giảng viên đánh giá",
};

const statusStyles: Record<AIRubricProposal["evidence_status"], string> = {
  SUFFICIENT: "border-emerald-200 bg-emerald-50 text-emerald-800",
  INSUFFICIENT: "border-amber-200 bg-amber-50 text-amber-900",
  CONFLICTING: "border-rose-200 bg-rose-50 text-rose-800",
  HUMAN_REVIEW: "border-slate-200 bg-slate-50 text-slate-700",
};

interface Props {
  submissionId: string;
  vivaRequired?: boolean;
  vivaStatus?: string | null;
  onOfficialGradeUpdated?: (score: number | null, rubricScores: Record<string, number>) => void;
  onApplyMemberScores?: (scores: Record<string, string>) => void;
  onUseAiFeedback?: (text: string) => void;
}

export const AIRubricProposalPanel: React.FC<Props> = ({
  submissionId,
  vivaRequired = false,
  vivaStatus,
  onOfficialGradeUpdated,
  onApplyMemberScores,
  onUseAiFeedback,
}) => {
  const [proposal, setProposal] = useState<AIRubricProposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [preview, setPreview] = useState<{criteria_count:number;rubric_total:number;scaled_gradebook_score:number;late_penalty:number;final_score:number;grade_version:number} | null>(null);
  const vivaComplete = ["COMPLETED", "TIMEOUT", "EXPIRED"].includes(vivaStatus || "");
  const vivaPending = (vivaRequired && !vivaComplete) || Boolean(vivaStatus && !vivaComplete);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setProposal(await gradebookService.getAIRubricProposal(submissionId));
      setPreview(null);
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể tải đề xuất rubric."));
    } finally { setLoading(false); }
  }, [submissionId]);

  useEffect(() => { void load(); }, [load]);

  const generate = async () => {
    try {
      setWorking(true);
      setProposal(await gradebookService.generateAIRubricProposal(submissionId));
      setPreview(null);
      toast.success("Đã tạo bản đề xuất. Điểm chính thức chưa thay đổi.");
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "AI chưa thể tạo đề xuất."));
    } finally { setWorking(false); }
  };

  const applySuggestedMembers = useCallback(
    (sourceProposal: AIRubricProposal | null) => {
      if (!onApplyMemberScores || !sourceProposal?.member_proposals?.length) return false;
      const nextMap: Record<string, string> = {};
      for (const mp of sourceProposal.member_proposals) {
        if (mp.suggested_score !== null && mp.suggested_score !== undefined) {
          nextMap[String(mp.student_id)] = String(mp.suggested_score);
        }
      }
      if (Object.keys(nextMap).length === 0) return false;
      onApplyMemberScores(nextMap);
      return true;
    },
    [onApplyMemberScores],
  );

  const decide = async (criterionId:string, action:"accept"|"reject", score?:number) => {
    if (!proposal) return;
    try {
      setWorking(true);
      const result = await gradebookService.decideAIRubricCriterion(submissionId, criterionId, action, {
        expected_proposal_version: proposal.version, expected_grade_version: proposal.base_grade_version,
        ...(score === undefined ? {} : {score}),
      });
      setProposal(result.proposal);
      setPreview(null);
      if (action === "accept") {
        onOfficialGradeUpdated?.(
          result.official_score,
          Object.fromEntries(result.proposal.criteria.filter((item) => ["ACCEPTED", "EDITED"].includes(item.action) && item.final_score !== null).map((item) => [item.criterion_id, Number(item.final_score)])),
        );
        applySuggestedMembers(result.proposal);
      }
      toast.success(action === "reject" ? "Đã bỏ đề xuất tiêu chí." : `Đã cập nhật điểm sổ điểm: ${result.official_score ?? "—"}.`);
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể cập nhật tiêu chí."));
    } finally { setWorking(false); }
  };

  const previewAll = async () => {
    if (!proposal) return;
    try {
      setWorking(true);
      setPreview(await gradebookService.previewAcceptAllAIRubric(submissionId, {expected_proposal_version: proposal.version, expected_grade_version: proposal.base_grade_version}));
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể lập bản xem trước."));
    } finally { setWorking(false); }
  };

  const acceptAll = async () => {
    if (!proposal || !preview) return;
    try {
      setWorking(true);
      const result = await gradebookService.acceptAllAIRubric(submissionId, {expected_proposal_version: proposal.version, expected_grade_version: proposal.base_grade_version});
      setProposal(result.proposal);
      setPreview(null);
      onOfficialGradeUpdated?.(
        result.official_score,
        Object.fromEntries(result.proposal.criteria.filter((item) => ["ACCEPTED", "EDITED"].includes(item.action) && item.final_score !== null).map((item) => [item.criterion_id, Number(item.final_score)])),
      );
      applySuggestedMembers(result.proposal);
      toast.success(`Đã lưu điểm do giảng viên xác nhận: ${result.official_score ?? "—"}.`);
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể chấp nhận đề xuất."));
    } finally { setWorking(false); }
  };

  return (
    <section className="rounded-2xl border border-[#dbeafe] bg-white p-5 shadow-xs space-y-4" aria-label="Trợ lý đề xuất điểm rubric">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-start gap-2.5">
          <span className="rounded-xl bg-blue-50 p-2 text-blue-700"><Sparkles className="h-4 w-4" /></span>
          <div>
            <h3 className="font-mm-display text-sm font-bold text-mm-dark">Trợ lý đề xuất điểm rubric</h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">AI đối chiếu bài nộp và biên bản Viva đã lưu, giải thích theo từng tiêu chí. Điểm chính thức chỉ đổi sau khi giảng viên chấp nhận hoặc chỉnh điểm.</p>
          </div>
        </div>
        <div className="flex gap-2">
          {proposal && <MmButton variant="secondary" size="sm" onClick={() => void load()} disabled={working} title="Tải lại đề xuất"><RefreshCw className="h-3.5 w-3.5" /></MmButton>}
          <MmButton variant="primary" size="sm" onClick={() => void generate()} loading={working} disabled={loading || vivaPending} title={vivaPending ? "Cần hoàn tất Viva trước khi tạo đề xuất AI" : undefined}>
            <Sparkles className="h-3.5 w-3.5" />{vivaPending ? "Chờ hoàn tất Viva" : proposal ? "Tạo đề xuất mới" : "Phân tích rubric"}
          </MmButton>
        </div>
      </header>

      {vivaPending && <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Bài tập yêu cầu Viva. Hãy chờ sinh viên hoàn tất và hệ thống niêm phong biên bản Viva trước khi tạo đề xuất chấm điểm AI.</div>}

      {loading ? <p className="py-6 text-center text-xs text-slate-500">Đang tải trạng thái đề xuất…</p> : !proposal ? (
        <div className="flex items-start gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-600"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" />Chưa có đề xuất. Phân tích chỉ chạy khi giảng viên chủ động yêu cầu.</div>
      ) : <>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[proposal.evidence_status]}`}>{evidenceLabels[proposal.evidence_status]}</span>
          <span className="text-[11px] text-slate-500">Phiên bản đề xuất {proposal.version} · {new Date(proposal.created_at).toLocaleString("vi-VN")}</span>
        </div>
        <details className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <summary className="cursor-pointer font-semibold text-slate-700">Nguồn tạo đề xuất và dấu kiểm tra</summary>
          <dl className="mt-2 grid gap-1 sm:grid-cols-2">
            <div><dt className="inline font-medium">Model: </dt><dd className="inline">{proposal.provider_model || "Không được API cung cấp"}</dd></div>
            <div><dt className="inline font-medium">Prompt: </dt><dd className="inline">{proposal.prompt_version}</dd></div>
            <div className="sm:col-span-2"><dt className="inline font-medium">Dấu dữ liệu đầu vào: </dt><dd className="break-all font-mono">{proposal.input_digest_sha256}</dd></div>
          </dl>
        </details>
        {proposal.evidence_status === "CONFLICTING" && <div className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800"><AlertTriangle className="h-4 w-4 shrink-0" />Có dấu hiệu không nhất quán giữa các nguồn. Đây là cảnh báo cần kiểm tra; không phải kết luận vi phạm.</div>}
        {proposal.evidence_status === "HUMAN_REVIEW" && <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">Chưa có đủ bài nộp/Viva đã lưu để AI đưa ra đề xuất đáng tin cậy. Hãy mở artifact trong cột Bài nộp và chấm thủ công.</div>}
        {proposal.overall_summary && (
          <div className="rounded-xl bg-slate-50 p-3 space-y-2">
            <p className="text-xs leading-relaxed text-slate-700">{proposal.overall_summary}</p>
            {onUseAiFeedback && (
              <div className="flex justify-end">
                <MmButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    const lines: string[] = [];
                    if (proposal.overall_summary) lines.push(`Nhận xét chung: ${proposal.overall_summary}`);
                    for (const c of proposal.criteria) {
                      const parts = [
                        c.lo_fulfillment && `Đáp ứng LO: ${c.lo_fulfillment}`,
                        c.structure_and_convention && `Quy chuẩn/Cấu trúc: ${c.structure_and_convention}`,
                        c.viva_understanding && `Viva: ${c.viva_understanding}`,
                        c.project_limitations && `Hạn chế: ${c.project_limitations}`,
                        c.improvement_suggestions && `Cải thiện: ${c.improvement_suggestions}`,
                      ].filter(Boolean);
                      lines.push(`- ${c.title} (${c.suggested_score ?? "—"}/${c.max_points}): ${parts.join(" | ") || c.rationale}`);
                    }
                    onUseAiFeedback(lines.join("\n"));
                    toast.success("Đã đổ nhận xét AI vào khung chỉnh sửa bên dưới.");
                  }}
                >
                  Chỉnh sửa nhận xét AI để gửi SV
                </MmButton>
              </div>
            )}
          </div>
        )}

        {proposal.member_proposals && proposal.member_proposals.length > 0 && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold text-indigo-950">Đề xuất điểm từng thành viên</h4>
              {onApplyMemberScores && (
                <MmButton
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (applySuggestedMembers(proposal)) {
                      toast.success("Đã điền điểm AI đề xuất vào ô từng thành viên. Bấm Lưu điểm để xác nhận.");
                    }
                  }}
                >
                  <Check className="h-3.5 w-3.5" />
                  Áp dụng cho từng thành viên
                </MmButton>
              )}
            </div>
            <div className="space-y-2">
              {proposal.member_proposals.map((mp) => (
                <div key={mp.student_id} className="rounded-lg border border-indigo-100 bg-white px-3 py-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{mp.student_name}</span>
                    <span className="font-mm-mono font-bold text-indigo-700">
                      {mp.suggested_score != null ? `${mp.suggested_score} điểm` : "Chấm thủ công"}
                    </span>
                  </div>
                  {mp.commit_contribution && (
                    <p className="mt-1 text-[11px] text-slate-700"><strong>Đóng góp commit:</strong> {mp.commit_contribution}</p>
                  )}
                  {mp.viva_performance && (
                    <p className="mt-0.5 text-[11px] text-slate-700"><strong>Vấn đáp Viva:</strong> {mp.viva_performance}</p>
                  )}
                  {mp.rationale && <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{mp.rationale}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <>
            <div className="space-y-3">
              {proposal.criteria.map((criterion) => (
                <article key={criterion.criterion_id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">{criterion.title}</h4>
                      <p className="mt-1 text-[11px] text-slate-500">Tối đa {criterion.max_points} điểm · Tin cậy {criterion.confidence.toLowerCase()}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mm-mono text-sm font-bold text-blue-800">{criterion.suggested_score ?? "—"}<span className="font-normal text-slate-500"> / {criterion.max_points}</span></span>
                      {criterion.action !== "REJECTED" && criterion.suggested_score !== null && (
                        <MmButton size="sm" variant="primary" disabled={working || !criterion.evidence_basis?.length || !criterion.rationale} onClick={() => void decide(criterion.criterion_id, "accept")}>
                          <Check className="h-3.5 w-3.5" />Chấp nhận
                        </MmButton>
                      )}
                      {criterion.action === "PROPOSED" && (
                        <MmButton size="sm" variant="secondary" disabled={working} onClick={() => void decide(criterion.criterion_id, "reject")}>
                          <X className="h-3.5 w-3.5" />Bỏ qua
                        </MmButton>
                      )}
                    </div>
                  </div>
                  {criterion.rationale && <p className="mt-3 text-xs leading-relaxed text-slate-700">{criterion.rationale}</p>}
                  {(criterion.lo_fulfillment || criterion.structure_and_convention || criterion.viva_understanding || criterion.project_limitations || criterion.improvement_suggestions) && (
                    <div className="mt-2.5 space-y-1 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-700">
                      {criterion.lo_fulfillment && <p><strong>Đáp ứng LO:</strong> {criterion.lo_fulfillment}</p>}
                      {criterion.structure_and_convention && <p><strong>Quy chuẩn &amp; Cấu trúc:</strong> {criterion.structure_and_convention}</p>}
                      {criterion.viva_understanding && <p><strong>Hiểu bài qua Viva:</strong> {criterion.viva_understanding}</p>}
                      {criterion.project_limitations && <p><strong>Hạn chế của đề tài / bài làm:</strong> {criterion.project_limitations}</p>}
                      {criterion.improvement_suggestions && <p><strong>Gợi ý cải thiện:</strong> {criterion.improvement_suggestions}</p>}
                    </div>
                  )}
                  {criterion.citations && criterion.citations.length > 0 && (
                    <details className="mt-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-600">
                      <summary className="cursor-pointer font-semibold text-slate-700">
                        Trích dẫn minh chứng ({criterion.citations.length})
                      </summary>
                      <ul className="mt-1.5 space-y-1">
                        {criterion.citations.map((ct, idx) => (
                          <li key={idx} className="rounded bg-slate-50 px-2 py-1">
                            <span className="font-semibold text-sky-800">[{ct.location || ct.source_id}]</span>{" "}
                            <span className="italic">"{ct.quote}"</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {criterion.evidence_basis?.length ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Nguồn bằng chứng đã đối chiếu">
                      {criterion.evidence_basis.map((source) => (
                        <span key={source} className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-medium text-blue-900">Đã đối chiếu: {source}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-amber-800">Chưa liên kết được tiêu chí này với bài nộp/Viva đã lưu; vui lòng chấm thủ công.</p>
                  )}
                  {criterion.action !== "PROPOSED" && criterion.final_score != null && (
                    <p className="mt-2 text-[10px] font-medium text-emerald-700">Đã chấp nhận: {criterion.final_score}</p>
                  )}
                </article>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              {!preview ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="max-w-xl text-xs leading-relaxed text-slate-600">Chấp nhận tất cả sẽ áp dụng điểm đề xuất sau quy đổi và phạt trễ để giảng viên duyệt trước.</p>
                  <MmButton variant="secondary" size="sm" disabled={working} onClick={() => void previewAll()}>Xem trước chấp nhận tất cả</MmButton>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-800">Xem trước: {preview.criteria_count} tiêu chí · Tổng {preview.rubric_total} · Điểm quy đổi {preview.scaled_gradebook_score} · Phạt trễ {preview.late_penalty} · Điểm sẽ lưu <strong className="text-blue-800">{preview.final_score}</strong></p>
                  <p className="text-[11px] text-slate-600">Xác nhận sẽ ghi điểm vào sổ điểm và lưu nhật ký thao tác của giảng viên.</p>
                  <div className="flex justify-end gap-2">
                    <MmButton variant="secondary" size="sm" disabled={working} onClick={() => setPreview(null)}>Quay lại</MmButton>
                    <MmButton variant="primary" size="sm" loading={working} onClick={() => void acceptAll()}><Check className="h-3.5 w-3.5" />Xác nhận áp dụng</MmButton>
                  </div>
                </div>
              )}
            </div>
          </>
        </div>
      </>}
    </section>
  );
};
