// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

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
