# Nhật ký làm việc — Nhánh `feat/repo-audit-ai-grading-v2`

**Ngày cập nhật:** 2026-12-06

## 1. Kiểm tra quy tắc Repository (Repo Audit) & Chấm điểm AI cho bài tập
- **Backend:**
  - Thêm cấu hình `repo_rules` cho bài tập/milestone (`repo_rules_router.py`, `assignment_models.py`, migration `0030_repo_rules_audit_and_essay_ai.sql`).
  - Thêm `repo_auditor.py` kiểm tra tên repo, cấu trúc thư mục bắt buộc, quy tắc đặt tên file, file rác và thống kê commit khi sinh viên nộp kèm link GitHub.
  - Tối ưu `evidence_extractor.py` (`RepomixClient(timeout=15.0)`) và `ai_gateway/service.py` (`timeout=25.0`) để tổng thời gian xử lý `ai-rubric-proposal` nằm dưới ngưỡng timeout `60s` của Kong.
- **Frontend:**
  - Thêm `RepoRulesConfigCard.tsx`, `StudentRepoRulesNotice.tsx`, `RepoAuditSummaryCard.tsx`.
  - Cập nhật `SubmissionHistorySection.tsx`, `SpeedGraderPage.tsx`, `AIRubricProposalPanel.tsx`, `UnifiedGradingPanel.tsx`.

## 2. Chấm điểm tự luận bằng AI & Điều chỉnh điểm tổng bài kiểm tra
- **Backend:**
  - Thêm `essay_ai_service.py`, `essay_grading_prompt.py`, cập nhật `grading_router.py`, `quiz_autosave_monitoring_service.py`, `quiz_grading_sync_service.py`, migration `0031_relax_manual_adjustment_reason.sql`.
  - Bổ sung unit tests: `tests/unit/test_essay_ai_service.py`, `tests/unit/test_repo_auditor.py`.
- **Frontend:**
  - Thêm `ExamEssayColumn.tsx`, cập nhật `ExamGradingReviewPage.tsx` để ô **Điểm mới / 10** ở phần **Điều chỉnh điểm tổng thủ công** tự động cộng sẵn điểm trắc nghiệm + điểm tự luận (đã chấp nhận/chỉnh sửa) quy đổi về thang 10.

## 3. Tối ưu Docker Backend
- Cập nhật `backend/docker-entrypoint.sh` và `docker-compose.yml` để ổn định worker và giảm lỗi 502/504 upstream.
