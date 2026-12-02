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

"""Tutor, Socratic assessment, and grounded checkpoint methods for AIGatewayService."""

import asyncio
import json
import logging
import math
import os
from typing import Any, Dict, List, Optional
import httpx

from app.modules.ai_gateway.prompts.learning_prompt import (
    SOCRATIC_INSTRUCTION,
    SOCRATIC_RESPONSE_SCHEMA,
    TUTOR_REVIEW_INSTRUCTION,
    TUTOR_SYSTEM_INSTRUCTION,
    build_grounded_checkpoints_prompt,
)

logger = logging.getLogger(__name__)

_SOCRATIC_TIMEOUT_SECONDS = 20
_socratic_slots = asyncio.BoundedSemaphore(8)


class TutorGatewayMixin:
    """Mixin providing AI Tutor embedding, evidence selection, Socratic, and checkpoint calls."""

    provider: str
    gemini_key: str
    gemini_model: str

    async def _tutor_request(self, model: str, operation: str, payload: dict) -> dict | None:
        if self.provider != "gemini" or not self.gemini_key:
            return None
        from app.modules.ai_gateway import service as _svc

        try:
            async with asyncio.timeout(18), _svc._socratic_slots, _svc.httpx.AsyncClient(timeout=16) as client:
                response = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:{operation}",
                    headers={"x-goog-api-key": self.gemini_key},
                    json=payload,
                )
                response.raise_for_status()
                return response.json()
        except (TimeoutError, httpx.HTTPError, ValueError):
            logger.warning("Tutor provider request failed")
            return None

    async def tutor_embedding(self, content: str) -> list[float] | None:
        result = await self._tutor_request(
            "gemini-embedding-2",
            "embedContent",
            {"content": {"parts": [{"text": content}]}, "outputDimensionality": 768},
        )
        values = (result or {}).get("embedding", {}).get("values")
        if (
            isinstance(values, list)
            and len(values) == 768
            and all(isinstance(v, (int, float)) and math.isfinite(v) for v in values)
            and any(values)
        ):
            return values
        return None

    async def tutor_select_evidence(
        self,
        question: str,
        sources: list[str],
        prior_questions: list[str] | None = None,
        *,
        review: bool = False,
    ) -> dict | None:
        data = json.dumps(
            {"question": question, "prior_questions": prior_questions or [], "sources": sources},
            ensure_ascii=False,
        )
        review_instruction = TUTOR_REVIEW_INSTRUCTION if review else ""
        result = await self._tutor_request(
            os.getenv("TUTOR_GEMINI_MODEL") or self.gemini_model,
            "generateContent",
            {
                "systemInstruction": {"parts": [{"text": TUTOR_SYSTEM_INSTRUCTION + review_instruction}]},
                "contents": [{"parts": [{"text": data}]}],
                "generationConfig": {"responseMimeType": "application/json", "temperature": 0, "maxOutputTokens": 768},
            },
        )
        try:
            raw = result["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else None
        except (TypeError, KeyError, IndexError, ValueError):
            return None

    async def assess_socratic(self, payload: dict[str, Any]) -> dict[str, Any] | None:
        """Make at most one bounded provider request for a committed Socratic turn."""
        if self.provider != "gemini" or not self.gemini_key or not self.gemini_model:
            return None
        from app.modules.ai_gateway import service as _svc

        if _svc._socratic_slots.locked():
            return None

        async with _svc._socratic_slots:
            try:
                async with asyncio.timeout(_svc._SOCRATIC_TIMEOUT_SECONDS):
                    return await self._request_socratic_assessment(payload)
            except (httpx.HTTPError, TimeoutError, ValueError):
                logger.warning("Socratic assessment provider unavailable")
                return None

    async def _request_socratic_assessment(self, payload: dict[str, Any]) -> dict[str, Any] | None:
        data = {
            field: payload[field]
            for field in (
                "question",
                "source",
                "context",
                "answer",
                "turn_index",
                "max_turns",
                "previous_turns",
                "previous_answer",
                "previous_hint",
            )
            if field in payload
        }
        data["criteria"] = [
            {field: criterion[field] for field in ("id", "label", "description") if field in criterion}
            for criterion in payload.get("criteria", [])
        ]
        request = {
            "systemInstruction": {"parts": [{"text": SOCRATIC_INSTRUCTION}]},
            "contents": [{"role": "user", "parts": [{"text": json.dumps(data, ensure_ascii=False)}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "responseJsonSchema": SOCRATIC_RESPONSE_SCHEMA,
                "maxOutputTokens": 2048,
            },
        }
        from app.modules.ai_gateway import service as _svc

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.gemini_model}:generateContent"
        async with _svc.httpx.AsyncClient(timeout=_svc._SOCRATIC_TIMEOUT_SECONDS, follow_redirects=False) as client:
            response = await client.post(url, headers={"x-goog-api-key": self.gemini_key}, json=request)
            if response.status_code != 200:
                logger.warning("Socratic assessment provider returned HTTP %d", response.status_code)
                return None
            body = response.json()

        if not isinstance(body, dict):
            return None
        candidates = body.get("candidates")
        if not isinstance(candidates, list) or not candidates or not isinstance(candidates[0], dict):
            return None
        content = candidates[0].get("content")
        parts = content.get("parts") if isinstance(content, dict) else None
        if not isinstance(parts, list):
            return None
        text = "".join(
            part["text"]
            for part in parts
            if isinstance(part, dict) and not part.get("thought") and isinstance(part.get("text"), str)
        )
        result = json.loads(text)
        return result if isinstance(result, dict) else None

    async def generate_grounded_checkpoints(
        self,
        indexed_context: str,
        bloom_level: str,
        num_questions: int,
        lo_hint: str = "",
        bloom_distribution: Optional[Dict[str, int]] = None,
    ) -> List[Dict[str, Any]]:
        """Generate grounded multiple-choice checkpoint questions from indexed sections."""
        prompt = build_grounded_checkpoints_prompt(
            indexed_context=indexed_context,
            bloom_level=bloom_level,
            num_questions=num_questions,
            lo_hint=lo_hint,
            bloom_distribution=bloom_distribution,
        )
        raw = await self._call_gemini_raw(  # type: ignore[attr-defined]
            prompt, response_mime_type="application/json", temperature=0.2
        )
        if not raw:
            return []
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                return [item for item in parsed if isinstance(item, dict)]
        except Exception as exc:
            logger.warning("Failed to parse grounded checkpoints JSON: %s", exc)
        return []
