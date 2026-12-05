# A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
# Core Architecture: DX-OS Open-Core | Framework: EBAF
#
# SPDX-License-Identifier: MIT
# @version   1.0.0
# @author    TLU-TNU (Thuy Loi University - OLP 2026)
# @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
# @license   MIT License (see LICENSE file in root directory)
# @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
# This software is open-source under the MIT License for unrestricted educational reuse.

"""Low-level Gemini REST client with failover and backoff."""

import asyncio
import logging
from typing import Any, Dict, List, Optional
import httpx

logger = logging.getLogger(__name__)


def candidate_models(primary_model: Optional[str]) -> List[str]:
    """Return ordered unique list of candidate Gemini models."""
    candidates = [
        primary_model,
        "gemini-3.6-flash",
        "gemini-flash-lite-latest",
        "gemini-3-flash-preview",
    ]
    return list(dict.fromkeys([m for m in candidates if m]))


async def call_gemini_raw(
    *,
    provider: str,
    api_key: Optional[str],
    primary_model: Optional[str],
    prompt: str,
    response_mime_type: Optional[str] = None,
    temperature: float = 0.2,
) -> Optional[str]:
    """Call Gemini REST API with automatic model failover and backoff on 503/429."""
    if provider != "gemini" or not api_key:
        return None

    gen_config: Dict[str, Any] = {
        "temperature": temperature,
        "thinkingConfig": {"thinkingBudget": 0},
    }
    if response_mime_type:
        gen_config["responseMimeType"] = response_mime_type

    api_keys = [k.strip() for k in str(api_key).split(",") if k.strip()]
    async with httpx.AsyncClient(timeout=40.0) as client:
        for key in api_keys:
            for model_name in candidate_models(primary_model):
                payload = {
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": dict(gen_config),
                }
                for attempt in range(2):
                    url = (
                        f"https://generativelanguage.googleapis.com/v1beta/models/"
                        f"{model_name}:generateContent?key={key}"
                    )
                    try:
                        resp = await client.post(url, json=payload)
                        if resp.status_code == 200:
                            candidates = resp.json().get("candidates", [])
                            if candidates:
                                parts = candidates[0].get("content", {}).get("parts", [])
                                if parts and parts[0].get("text"):
                                    logger.info("Gemini call succeeded with model %s", model_name)
                                    return parts[0]["text"].strip()
                            break
                        elif resp.status_code == 400 and "thinkingConfig" in payload["generationConfig"]:
                            payload["generationConfig"].pop("thinkingConfig", None)
                            continue
                        elif resp.status_code in (503, 429):
                            logger.warning(
                                "Gemini model %s returned %d (attempt %d/2), backing off...",
                                model_name, resp.status_code, attempt + 1,
                            )
                            await asyncio.sleep(0.8 * (attempt + 1))
                            continue
                        else:
                            logger.warning("Gemini model %s returned status %d", model_name, resp.status_code)
                            break
                    except Exception as exc:
                        logger.warning("Gemini model %s call failed: %s", model_name, exc)
                        break
    return None
