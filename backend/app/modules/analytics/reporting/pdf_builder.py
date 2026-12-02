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

"""PDF builder (ReportLab): A4 landscape official grade sheet with 3 signature boxes."""

import io
import os
from pathlib import Path
import re
from typing import List, Optional, Tuple
import unicodedata
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as rl_canvas
from app.modules.analytics.reporting.schemas import WATERMARK_TEXT, ReportData

PAGE_W, PAGE_H = landscape(A4)  # 841.89 x 595.28 points
MARGIN = 36.0
ROW_H = 18.0
FONT_NAME = "DejaVuSans"
BUNDLED_FONT = Path(__file__).resolve().parents[3] / "assets" / "fonts" / "DejaVuSans.ttf"
FONT_CANDIDATES = (
    str(BUNDLED_FONT),
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
)
SIGNATURES = ("Giảng viên chấm thi", "Trưởng Bộ môn", "Trưởng Khoa")


def _find_font() -> Optional[str]:
    custom = os.environ.get("ADLAS_REPORT_FONT")
    for path in ((custom,) if custom else ()) + FONT_CANDIDATES:
        if path and os.path.exists(path):
            return path
    return None


def _fold(text: str) -> str:
    folded = unicodedata.normalize("NFKD", text.replace("Đ", "D").replace("đ", "d"))
    return re.sub(r"[^\x00-\x7f]", "", folded)


class _Canvas:
    """Thin wrapper over ReportLab Canvas handling Unicode font vs ASCII-folded fallback."""

    def __init__(self, buf: io.BytesIO, is_locked: bool):
        self.c = rl_canvas.Canvas(buf, pagesize=(PAGE_W, PAGE_H))
        self.is_locked = is_locked
        self.font_path = _find_font()
        self.active_font = "Helvetica"
        if self.font_path:
            if FONT_NAME not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont(FONT_NAME, self.font_path))
            self.active_font = FONT_NAME
        self._page_started = False

    def _y(self, top_y: float) -> float:
        return PAGE_H - top_y

    def text(self, x: float, y: float, value: str, size: float = 9, bold_color=(0, 0, 0)) -> None:
        content = value if self.font_path else _fold(value)
        self.c.setFont(self.active_font, size)
        self.c.setFillColorRGB(*bold_color)
        self.c.drawString(x, self._y(y), content)

    def centered(self, cx: float, y: float, value: str, size: float = 9) -> None:
        content = value if self.font_path else _fold(value)
        self.c.setFont(self.active_font, size)
        self.c.setFillColorRGB(0, 0, 0)
        self.c.drawCentredString(cx, self._y(y), content)

    def draw_rect(self, x: float, top_y: float, w: float, h: float, color=(0, 0, 0), fill=None, width: float = 0.5) -> None:
        self.c.setLineWidth(width)
        self.c.setStrokeColorRGB(*color)
        if fill is not None:
            self.c.setFillColorRGB(*fill)
            self.c.rect(x, self._y(top_y + h), w, h, stroke=1, fill=1)
        else:
            self.c.rect(x, self._y(top_y + h), w, h, stroke=1, fill=0)

    def new_page(self) -> None:
        if self._page_started:
            self.c.showPage()
        self._page_started = True
        self.c.setFont(self.active_font, 9)

    def _watermark(self) -> None:
        content = WATERMARK_TEXT if self.font_path else _fold(WATERMARK_TEXT)
        self.c.saveState()
        self.c.translate(PAGE_W / 2, PAGE_H / 2)
        self.c.rotate(30)
        self.c.setFont(self.active_font, 34)
        self.c.setFillColorRGB(0.93, 0.62, 0.62)
        self.c.drawCentredString(0, 0, content)
        self.c.restoreState()


def _column_layout(group_names: List[str]) -> Tuple[List[str], List[float]]:
    headers = ["STT", "MSSV", "Họ và tên"] + list(group_names) + ["Tổng (10)", "Chữ", "Thang 4", "Ghi chú"]
    fixed = {"STT": 30.0, "MSSV": 70.0, "Họ và tên": 150.0, "Tổng (10)": 55.0, "Chữ": 35.0, "Thang 4": 50.0, "Ghi chú": 70.0}
    used = sum(fixed.values())
    usable = PAGE_W - 2 * MARGIN
    group_w = max(36.0, min(70.0, (usable - used) / max(1, len(group_names))))
    widths = [
        fixed[h] if h in fixed and h not in group_names else group_w
        for h in headers
    ]
    scale = usable / sum(widths)
    return headers, [w * scale for w in widths]


def _fmt(value) -> str:
    return "" if value is None else format(value, "f")


def _draw_header(canvas: _Canvas, data: ReportData) -> float:
    canvas.text(MARGIN, 50, data.school_name, 10)
    canvas.text(MARGIN, 64, data.faculty_name, 10)
    right = PAGE_W - MARGIN - 140
    canvas.centered(right, 50, "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", 10)
    canvas.centered(right, 64, "Độc lập - Tự do - Hạnh phúc", 10)
    canvas.centered(PAGE_W / 2, 96, "BẢNG ĐIỂM HỌC PHẦN", 15)
    canvas.centered(
        PAGE_W / 2,
        114,
        f"Học phần: {data.course_name} ({data.course_code}) - Lớp: {data.section_code} - {data.semester}",
        10,
    )
    return 134.0


def _draw_signatures(canvas: _Canvas, y: float) -> None:
    box_w = (PAGE_W - 2 * MARGIN) / 3
    for index, title in enumerate(SIGNATURES):
        cx = MARGIN + box_w * index + box_w / 2
        canvas.centered(cx, y, title, 10)
        canvas.centered(cx, y + 13, "(Ký, ghi rõ họ tên)", 8)
        canvas.draw_rect(cx - box_w / 2 + 20, y + 20, box_w - 40, 50, color=(0.3, 0.3, 0.3), width=0.5)


def build_pdf(data: ReportData) -> bytes:
    buf = io.BytesIO()
    canvas = _Canvas(buf, data.is_locked)
    headers, widths = _column_layout(data.group_names)
    canvas.new_page()
    y = _draw_header(canvas, data)

    def draw_table_header(y_pos: float) -> float:
        x = MARGIN
        for header, width in zip(headers, widths):
            canvas.draw_rect(x, y_pos, width, ROW_H, color=(0, 0, 0), fill=(0.9, 0.93, 0.97), width=0.5)
            canvas.text(x + 2, y_pos + 12, header, 7.5)
            x += width
        return y_pos + ROW_H

    y = draw_table_header(y)
    bottom_limit = PAGE_H - MARGIN - 10
    for index, student in enumerate(data.rows, start=1):
        if y + ROW_H > bottom_limit:
            canvas.new_page()
            y = draw_table_header(MARGIN + 10)
        values = [str(index), student.user_code, student.full_name]
        values += [_fmt(student.group_scores.get(name)) for name in data.group_names]
        values += [_fmt(student.total_score), student.letter_grade, _fmt(student.scale4), student.remark]
        x = MARGIN
        fill = (0.97, 0.8, 0.68) if student.hurdle_failed else None
        for value, width in zip(values, widths):
            canvas.draw_rect(x, y, width, ROW_H, color=(0, 0, 0), fill=fill, width=0.5)
            canvas.text(x + 2, y + 12, value[:40], 7.5)
            x += width
        y += ROW_H

    if y + 100 > PAGE_H - MARGIN:
        canvas.new_page()
        y = MARGIN + 10
    canvas.text(PAGE_W - MARGIN - 220, y + 22, f"Ngày {data.generated_at:%d} tháng {data.generated_at:%m} năm {data.generated_at:%Y}", 9)
    _draw_signatures(canvas, y + 38)
    canvas.c.showPage()
    canvas.c.save()
    return buf.getvalue()
