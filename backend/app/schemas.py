from typing import Literal, Optional
from pydantic import BaseModel, Field, ConfigDict

Language = Literal["English", "Bengali", "Hindi"]
TutorMode = Literal["explain", "summarize", "steps"]

class StrictRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

class AskRequest(StrictRequest):
    document_id: str = Field(min_length=1, max_length=64)
    question: str = Field(min_length=2, max_length=2000)
    language: Language = "English"
    grade_level: str = Field(default="school level", max_length=40)
    mode: TutorMode = "explain"

class QuizRequest(StrictRequest):
    document_id: str = Field(min_length=1, max_length=64)
    count: int = Field(default=5, ge=1, le=10)
    language: Language = "English"
    difficulty: Literal["easy", "medium", "hard"] = "medium"

class EvaluateRequest(StrictRequest):
    question: str = Field(min_length=2, max_length=2000)
    expected_answer: str = Field(min_length=1, max_length=2000)
    student_answer: str = Field(min_length=1, max_length=2000)
    context: Optional[str] = Field(default="", max_length=5000)

class MathRequest(StrictRequest):
    problem: str = Field(min_length=2, max_length=2000)
    language: Language = "English"
    level: str = Field(default="school level", max_length=40)

class DiagramRequest(StrictRequest):
    image_data_url: str = Field(min_length=30, max_length=12_000_000)
    prompt: str = Field(default="Explain this educational image clearly. Describe visible labels, layout and relationships without guessing.", max_length=1000)
    language: Language = "English"
