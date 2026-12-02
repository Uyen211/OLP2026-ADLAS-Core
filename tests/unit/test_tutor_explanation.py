# ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    ADLAS Team (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

from app.modules.learning.tutor import guidance


def test_general_explanation_on_empty_retrieval_has_label_and_no_source():
    answer = guidance("Vi sao cau vong co nhieu mau?", [], {
        "index": -1, "quote": "", "explanation": "",
        "general_explanation": "Ánh sáng trắng bị tán sắc khi đi qua các giọt nước.",
        "example": "Lăng kính tách ánh sáng thành nhiều màu.",
        "follow_up": "Theo bạn giọt nước đóng vai trò gì?",
    })
    assert "dựa trên kiến thức chung" in answer["text"]
    assert answer["parts"][0]["kind"] == "general"
    assert "source" not in answer


def test_grounded_answer_labels_only_the_general_supplement():
    source = {"id": "sample", "position": 2, "title": "Cosine"}
    passage = "Cosine similarity compares the direction of two vectors."
    answer = guidance("Cosine hoạt động thế nào?", [(source, passage)], {
        "index": 0, "quote": passage, "explanation": "Cosine so sánh hướng.",
        "general_explanation": "Chuẩn hóa có thể giúp so sánh nhất quán hơn.",
        "follow_up": "Độ dài có đổi hướng không?",
    })
    assert [part["kind"] for part in answer["parts"]] == ["grounded", "general"]
    assert answer["parts"][0]["source"] == source
    assert "source" not in answer["parts"][1]
    assert "Kiến thức bổ sung ngoài học liệu" in answer["text"]


def test_invalid_citation_cannot_turn_into_grounded_explanation():
    answer = guidance("Cosine?", [({"id": "sample"}, "Cosine measures direction.")], {
        "index": 0, "quote": "Invented quote", "explanation": "Unsupported.",
        "follow_up": "Điều gì xảy ra?",
    })
    assert "source" not in answer
    assert "Unsupported" not in answer["text"]


def test_request_to_solve_homework_does_not_return_general_solution():
    answer = guidance("Viết hộ code hoàn chỉnh", [], {
        "index": -1, "general_explanation": "Mock answer", "follow_up": "Xong chưa?",
    })
    assert answer["code"] == "E-TUTOR-01"
