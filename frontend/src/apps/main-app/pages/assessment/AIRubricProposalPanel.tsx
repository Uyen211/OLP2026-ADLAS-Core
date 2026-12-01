// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, CircleHelp, RefreshCw, Sparkles, X } from "lucide-react";
import { AISurface, Badge, Button, type BadgeVariant } from "../../../../components/ui";
import { gradebookService, type AIRubricProposal } from "../../../../services/gradebookService";
import { toast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";

const evidenceLabels: Record<AIRubricProposal["evidence_status"], string> = {
  SUFFICIENT: "Đủ minh chứng",
  INSUFFICIENT: "Thiếu minh chứng",
  CONFLICTING: "Có mâu thuẫn cần kiểm tra",
  HUMAN_REVIEW: "Cần giảng viên đánh giá",
};

const statusVariants: Record<AIRubricProposal["evidence_status"], BadgeVariant> = {
  SUFFICIENT: "success",
  INSUFFICIENT: "warning",
  CONFLICTING: "danger",
  HUMAN_REVIEW: "neutral",
};

interface Props {
  submissionId: string;
  vivaRequired?: boolean;
  vivaStatus?: string | null;
  onOfficialGradeUpdated?: (score: number | null, rubricScores: Record<string, number>) => void;
}

export const AIRubricProposalPanel: React.FC<Props> = ({
  submissionId,
  vivaRequired = false,
  vivaStatus,
  onOfficialGradeUpdated,
}) => {
  const [proposal, setProposal] = useState<AIRubricProposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [editedScores, setEditedScores] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{
    criteria_count: number;
    rubric_total: number;
    scaled_gradebook_score: number;
    late_penalty: number;
    final_score: number;
    grade_version: number;
  } | null>(null);
  const vivaComplete = ["COMPLETED", "TIMEOUT"].includes(vivaStatus || "");
  const vivaPending = (vivaRequired && !vivaComplete) || Boolean(vivaStatus && !vivaComplete);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setProposal(await gradebookService.getAIRubricProposal(submissionId));
      setPreview(null);
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(error?.code, error?.message || "Không thể tải đề xuất rubric.")
      );
    } finally {
      setLoading(false);
    }
  }, [submissionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const generate = async () => {
    try {
      setWorking(true);
      setProposal(await gradebookService.generateAIRubricProposal(submissionId));
      setPreview(null);
      toast.success("Đã tạo bản đề xuất. Điểm chính thức chưa thay đổi.");
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(error?.code, error?.message || "AI chưa thể tạo đề xuất.")
      );
    } finally {
      setWorking(false);
    }
  };

  const decide = async (
    criterionId: string,
    action: "accept" | "reject",
    score?: number
  ) => {
    if (!proposal) return;
    try {
      setWorking(true);
      const result = await gradebookService.decideAIRubricCriterion(
        submissionId,
        criterionId,
        action,
        {
          expected_proposal_version: proposal.version,
          expected_grade_version: proposal.base_grade_version,
          ...(score === undefined ? {} : { score }),
        }
      );
      setProposal(result.proposal);
      setPreview(null);
      if (action === "accept")
        onOfficialGradeUpdated?.(
          result.official_score,
          Object.fromEntries(
            result.proposal.criteria
              .filter(
                (item) =>
                  ["ACCEPTED", "EDITED"].includes(item.action) && item.final_score !== null
              )
              .map((item) => [item.criterion_id, Number(item.final_score)])
          )
        );
      toast.success(
        action === "reject"
          ? "Đã bỏ đề xuất tiêu chí."
          : `Đã cập nhật điểm sổ điểm: ${result.official_score ?? "—"}.`
      );
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(error?.code, error?.message || "Không thể cập nhật tiêu chí.")
      );
    } finally {
      setWorking(false);
    }
  };

  const previewAll = async () => {
    if (!proposal) return;
    try {
      setWorking(true);
      setPreview(
        await gradebookService.previewAcceptAllAIRubric(submissionId, {
          expected_proposal_version: proposal.version,
          expected_grade_version: proposal.base_grade_version,
        })
      );
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(error?.code, error?.message || "Không thể lập bản xem trước.")
      );
    } finally {
      setWorking(false);
    }
  };

  const acceptAll = async () => {
    if (!proposal || !preview) return;
    try {
      setWorking(true);
      const result = await gradebookService.acceptAllAIRubric(submissionId, {
        expected_proposal_version: proposal.version,
        expected_grade_version: proposal.base_grade_version,
      });
      setProposal(result.proposal);
      setPreview(null);
      onOfficialGradeUpdated?.(
        result.official_score,
        Object.fromEntries(
          result.proposal.criteria
            .filter(
              (item) =>
                ["ACCEPTED", "EDITED"].includes(item.action) && item.final_score !== null
            )
            .map((item) => [item.criterion_id, Number(item.final_score)])
        )
      );
      toast.success(
        `Đã lưu điểm do giảng viên xác nhận: ${result.official_score ?? "—"}.`
      );
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(error?.code, error?.message || "Không thể chấp nhận đề xuất.")
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <AISurface
      title="Trợ lý đề xuất điểm rubric"
      subtitle="Đề xuất hỗ trợ chấm điểm — chỉ áp dụng khi giảng viên xác nhận"
      label="AI"
      aria-label="Trợ lý đề xuất điểm rubric"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-xs leading-relaxed text-[var(--color-muted-ink)]">
          AI đối chiếu bài nộp và biên bản Viva đã lưu, giải thích theo từng tiêu chí. Điểm chính thức chỉ đổi sau khi giảng viên chấp nhận hoặc chỉnh điểm.
        </p>
        <div className="flex items-center gap-2 shrink-0">
          {proposal && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void load()}
              disabled={working}
              title="Tải lại đề xuất"
              aria-label="Tải lại đề xuất"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => void generate()}
            loading={working}
            disabled={loading || vivaPending}
            title={
              vivaPending ? "Cần hoàn tất Viva trước khi tạo đề xuất AI" : undefined
            }
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          >
            {vivaPending
              ? "Chờ hoàn tất Viva"
              : proposal
              ? "Tạo đề xuất mới"
              : "Phân tích rubric"}
          </Button>
        </div>
      </div>

      {vivaPending && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] p-3 text-xs leading-relaxed text-[var(--color-warning)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Bài tập yêu cầu Viva. Hãy chờ sinh viên hoàn tất và hệ thống niêm phong biên bản Viva trước khi tạo đề xuất chấm điểm AI.
          </span>
        </div>
      )}

      {loading ? (
        <p className="py-6 text-center text-xs text-[var(--color-muted-ink)]">
          Đang tải trạng thái đề xuất…
        </p>
      ) : !proposal ? (
        <div className="flex items-start gap-2 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-control)] bg-[var(--color-paper-white)]/80 p-4 text-xs text-[var(--color-muted-ink)]">
          <CircleHelp className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Chưa có đề xuất. Phân tích chỉ chạy khi giảng viên chủ động yêu cầu.</span>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariants[proposal.evidence_status]}>
              {evidenceLabels[proposal.evidence_status]}
            </Badge>
            <span className="font-mono text-[11px] text-[var(--color-muted-ink)] tabular-nums">
              Phiên bản đề xuất {proposal.version} ·{" "}
              {new Date(proposal.created_at).toLocaleString("vi-VN")}
            </span>
          </div>

          <details className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-paper-white)] px-3 py-2 text-[11px] text-[var(--color-muted-ink)]">
            <summary className="cursor-pointer font-semibold text-[var(--color-ink)]">
              Nguồn tạo đề xuất và dấu kiểm tra
            </summary>
            <dl className="mt-2 grid gap-1 sm:grid-cols-2">
              <div>
                <dt className="inline font-medium">Model: </dt>
                <dd className="inline">
                  {proposal.provider_model || "Không được API cung cấp"}
                </dd>
              </div>
              <div>
                <dt className="inline font-medium">Prompt: </dt>
                <dd className="inline">{proposal.prompt_version}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="inline font-medium">Dấu dữ liệu đầu vào: </dt>
                <dd className="break-all font-mono">{proposal.input_digest_sha256}</dd>
              </div>
            </dl>
          </details>

          {proposal.evidence_status === "CONFLICTING" && (
            <div className="flex gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-3 text-xs leading-relaxed text-[var(--color-danger)]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Có dấu hiệu không nhất quán giữa các nguồn. Đây là cảnh báo cần kiểm tra; không phải kết luận vi phạm.
              </span>
            </div>
          )}

          {proposal.evidence_status === "HUMAN_REVIEW" && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-3 text-xs text-[var(--color-ink)]">
              Chưa có đủ bài nộp/Viva đã lưu để AI đưa ra đề xuất đáng tin cậy. Hãy mở artifact trong cột Bài nộp và chấm thủ công.
            </div>
          )}

          {proposal.overall_summary && (
            <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-3 text-xs leading-relaxed text-[var(--color-ink)]">
              {proposal.overall_summary}
            </p>
          )}

          <div className="space-y-3">
            {proposal.criteria.map((criterion) => (
              <article
                key={criterion.criterion_id}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--color-ink)]">
                      {criterion.title}
                    </h4>
                    <p className="mt-1 font-mono text-[11px] text-[var(--color-muted-ink)] tabular-nums">
                      Tối đa {criterion.max_points} điểm · Tin cậy{" "}
                      {criterion.confidence.toLowerCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[var(--color-cobalt)] tabular-nums">
                      {criterion.suggested_score ?? "—"}
                      <span className="font-normal text-[var(--color-muted-ink)]">
                        {" "}
                        / {criterion.max_points}
                      </span>
                    </span>
                    {criterion.action !== "REJECTED" &&
                      criterion.suggested_score !== null && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={
                            working ||
                            !criterion.evidence_basis?.length ||
                            !criterion.rationale
                          }
                          leftIcon={<Check className="h-3.5 w-3.5" />}
                          onClick={() => void decide(criterion.criterion_id, "accept")}
                        >
                          Chấp nhận
                        </Button>
                      )}
                    {criterion.action === "PROPOSED" && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={working}
                        leftIcon={<X className="h-3.5 w-3.5" />}
                        onClick={() => void decide(criterion.criterion_id, "reject")}
                      >
                        Bỏ qua
                      </Button>
                    )}
                  </div>
                </div>

                {criterion.rationale && (
                  <p className="mt-3 text-xs leading-relaxed text-[var(--color-ink)]">
                    {criterion.rationale}
                  </p>
                )}

                {criterion.evidence_basis?.length ? (
                  <div
                    className="mt-3 flex flex-wrap items-center gap-2"
                    aria-label="Nguồn bằng chứng đã đối chiếu"
                  >
                    {criterion.evidence_basis.map((source) => (
                      <Badge key={source} variant="info">
                        Đã đối chiếu: {source}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[var(--color-warning)]">
                    Chưa liên kết được tiêu chí này với bài nộp/Viva đã lưu; vui lòng chấm thủ công.
                  </p>
                )}

                {criterion.suggested_score !== null &&
                  criterion.action !== "REJECTED" && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-3">
                      <label
                        htmlFor={`edit-${criterion.criterion_id}`}
                        className="text-[11px] font-medium text-[var(--color-muted-ink)]"
                      >
                        Chỉnh điểm trước khi áp dụng
                      </label>
                      <input
                        id={`edit-${criterion.criterion_id}`}
                        type="number"
                        min="0"
                        max={criterion.max_points}
                        step="0.01"
                        value={
                          editedScores[criterion.criterion_id] ??
                          String(criterion.suggested_score)
                        }
                        onChange={(e) =>
                          setEditedScores((prev) => ({
                            ...prev,
                            [criterion.criterion_id]: e.target.value,
                          }))
                        }
                        className="w-24 rounded-[var(--radius-sm)] border border-[var(--color-border-control)] bg-[var(--color-paper-white)] px-2 py-1.5 font-mono text-xs text-[var(--color-ink)] tabular-nums focus:border-[var(--color-focus)] focus:outline-none"
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={working}
                        onClick={() =>
                          void decide(
                            criterion.criterion_id,
                            "accept",
                            Number(
                              editedScores[criterion.criterion_id] ??
                                criterion.suggested_score
                            )
                          )
                        }
                      >
                        Áp dụng điểm đã chỉnh
                      </Button>
                      {criterion.action !== "PROPOSED" && (
                        <Badge variant="success">
                          Đã {criterion.action === "EDITED" ? "chỉnh sửa" : "chấp nhận"}:{" "}
                          <span className="font-mono tabular-nums">
                            {criterion.final_score}
                          </span>
                        </Badge>
                      )}
                    </div>
                  )}
              </article>
            ))}
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-4">
            {!preview ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-xl text-xs leading-relaxed text-[var(--color-muted-ink)]">
                  Chấp nhận tất cả sẽ áp dụng các tiêu chí có rationale và nguồn bài nộp/Viva tương ứng. Hệ thống hiển thị điểm sau quy đổi và phạt trễ để giảng viên duyệt trước.
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={working}
                  onClick={() => void previewAll()}
                >
                  Xem trước chấp nhận tất cả
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-[var(--color-ink)] font-mono tabular-nums">
                  Xem trước: {preview.criteria_count} tiêu chí · Tổng rubric{" "}
                  {preview.rubric_total} · Điểm quy đổi {preview.scaled_gradebook_score} ·
                  Phạt trễ {preview.late_penalty} · Điểm sẽ lưu{" "}
                  <strong className="text-[var(--color-cobalt)]">
                    {preview.final_score}
                  </strong>
                </p>
                <p className="text-[11px] text-[var(--color-muted-ink)]">
                  Xác nhận sẽ ghi điểm vào sổ điểm và lưu nhật ký thao tác của giảng viên.
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={working}
                    onClick={() => setPreview(null)}
                  >
                    Quay lại
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={working}
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    onClick={() => void acceptAll()}
                  >
                    Xác nhận áp dụng
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AISurface>
  );
};
