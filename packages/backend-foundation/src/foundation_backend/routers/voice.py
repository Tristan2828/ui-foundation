"""/voice/* (openapi.yaml, the foundation's part): spoken cues as clips.

POST /voice/lines renders the lines not rendered yet and answers each
one's id; GET /voice/lines/{id} serves its WAV, cached by the browser for
good (a new voice is a new id). The text goes in the POST body, never in
a URL, so what a screen says stays out of logs. Both need a signed-in
session. Off unless VOICE_ENABLED (404 then): the screen's lines fall back
to the browser's speech. Rendering is voice.py's.
"""

import asyncio

from fastapi import APIRouter, Depends, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response

from foundation_backend import config, voice
from foundation_backend.models import User
from foundation_backend.openapi_responses import NOT_FOUND, SERVER_ERROR, UNAUTHORIZED, VALIDATION
from foundation_backend.routers.auth import get_current_user
from foundation_backend.schemas import VoiceLineOut, VoiceLinesIn, VoiceLinesOut


def require_enabled() -> None:
    if not config.VOICE_ENABLED:
        raise HTTPException(status_code=404, detail="Not Found")


router = APIRouter(tags=["voice"], dependencies=[Depends(require_enabled)])

# One render at a time across requests: the model uses every core already.
_rendering = asyncio.Lock()

CACHE_CONTROL = "private, max-age=31536000, immutable"


@router.post(
    "/voice/lines",
    response_model=VoiceLinesOut,
    responses={**UNAUTHORIZED, **NOT_FOUND, **VALIDATION, **SERVER_ERROR},
)
async def render_voice_lines(body: VoiceLinesIn, _: User = Depends(get_current_user)) -> VoiceLinesOut:
    async with _rendering:
        lines = await run_in_threadpool(voice.render_lines, body.texts)
    return VoiceLinesOut(lines=[VoiceLineOut(text=line.text, id=line.id) for line in lines])


@router.get(
    "/voice/lines/{id}",
    response_class=Response,
    responses={
        200: {"content": {"audio/wav": {}}, "description": "The line's clip: mono 16-bit WAV."},
        **UNAUTHORIZED,
        **NOT_FOUND,
        **SERVER_ERROR,
    },
)
async def get_voice_line(id: str, _: User = Depends(get_current_user)) -> Response:
    data = await run_in_threadpool(voice.read_clip, id)
    if data is None:
        raise HTTPException(status_code=404, detail="No such line.")
    return Response(
        content=data,
        media_type="audio/wav",
        headers={"Cache-Control": CACHE_CONTROL, "X-Content-Type-Options": "nosniff"},
    )
