import asyncio
import base64
import re
from google import genai
from google.genai import types
from .config import GEMINI_API_KEY, GEMINI_MODEL, GEMINI_VISION_MODEL

class AIConfigurationError(Exception):
    pass


def _client():
    if not GEMINI_API_KEY:
        raise AIConfigurationError(
            "Gemini is not configured. Add GEMINI_API_KEY to backend/.env or your hosting environment variables."
        )
    return genai.Client(api_key=GEMINI_API_KEY)


def _contents(messages):
    """Convert the prototype's chat-message format into Gemini contents."""
    system_parts = []
    conversation = []
    for message in messages:
        role = message.get("role", "user")
        content = message.get("content", "")
        if role == "system":
            system_parts.append(str(content))
        else:
            gemini_role = "model" if role == "assistant" else "user"
            conversation.append(types.Content(role=gemini_role, parts=[types.Part.from_text(text=str(content))]))
    system_instruction = "\n\n".join(system_parts).strip() or None
    return system_instruction, conversation


def _generate(messages, model, temperature):
    client = _client()
    system_instruction, contents = _contents(messages)
    if not contents:
        raise ValueError("A user prompt is required.")
    response = client.models.generate_content(
        model=model,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=temperature,
            max_output_tokens=1800,
        ),
    )
    if not response.text:
        raise RuntimeError("Gemini returned an empty response. Please try again.")
    return response.text.strip()


async def chat(messages, model=None, temperature=0.2):
    return await asyncio.to_thread(_generate, messages, model or GEMINI_MODEL, temperature)


def _decode_image_data_url(image_data_url):
    match = re.match(r"^data:(image/(?:png|jpeg|webp));base64,(.+)$", image_data_url, re.DOTALL)
    if not match:
        raise ValueError("Only PNG, JPEG and WebP images are supported.")
    mime_type, encoded = match.groups()
    try:
        raw = base64.b64decode(encoded, validate=True)
    except Exception as exc:
        raise ValueError("The image data is not valid base64.") from exc
    if len(raw) > 8 * 1024 * 1024:
        raise ValueError("Image is too large. Please use an image under 8 MB.")
    return mime_type, raw


def _generate_vision(image_data_url, prompt, language):
    client = _client()
    mime_type, raw = _decode_image_data_url(image_data_url)
    response = client.models.generate_content(
        model=GEMINI_VISION_MODEL,
        contents=[
            types.Part.from_text(text=(
                "You are LearnBridge AI, an inclusive school learning assistant. Describe only visible evidence. "
                "Explain layout, labels, arrows, axes and relationships in a clear sequence. If text is unreadable, say so. "
                "Use age-appropriate language and make the response useful when heard aloud. "
                f"Respond in {language}. Task: {prompt}"
            )),
            types.Part.from_bytes(data=raw, mime_type=mime_type),
        ],
        config=types.GenerateContentConfig(temperature=0.1, max_output_tokens=1500),
    )
    if not response.text:
        raise RuntimeError("Gemini returned an empty image description.")
    return response.text.strip()


async def vision(image_data_url, prompt, language="English"):
    return await asyncio.to_thread(_generate_vision, image_data_url, prompt, language)
