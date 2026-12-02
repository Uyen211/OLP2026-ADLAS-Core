import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AIRubricProposalPanel } from "./AIRubricProposalPanel";

const { getAIRubricProposal } = vi.hoisted(() => ({ getAIRubricProposal: vi.fn() }));

vi.mock("../../../../services/gradebookService", () => ({
  gradebookService: {
    getAIRubricProposal,
    generateAIRubricProposal: vi.fn(),
    decideAIRubricCriterion: vi.fn(),
    previewAcceptAllAIRubric: vi.fn(),
    acceptAllAIRubric: vi.fn(),
  },
}));

describe("AIRubricProposalPanel", () => {
  beforeEach(() => getAIRubricProposal.mockReset().mockResolvedValue(null));

  it("blocks AI grading until a required Viva session is sealed", async () => {
    render(<AIRubricProposalPanel submissionId="submission-1" vivaRequired vivaStatus="READY" />);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Hãy chờ sinh viên hoàn tất và hệ thống niêm phong biên bản Viva",
    );
    expect(screen.getByRole("button", { name: "Chờ hoàn tất Viva" })).toBeDisabled();
  });

  it("blocks AI grading when required Viva has not been prepared yet", async () => {
    render(<AIRubricProposalPanel submissionId="submission-1" vivaRequired />);

    expect(await screen.findByRole("button", { name: "Chờ hoàn tất Viva" })).toBeDisabled();
  });

  it("allows generation when there is no pending Viva session", async () => {
    render(<AIRubricProposalPanel submissionId="submission-2" vivaStatus="COMPLETED" />);

    expect(await screen.findByRole("button", { name: "Phân tích rubric" })).toBeEnabled();
  });
});
