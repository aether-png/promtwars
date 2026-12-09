from pydantic import BaseModel
from app.llm import call_llm_json


class A(BaseModel):
    answer: str


print(call_llm_json('Reply with JSON {"answer": "ok"}', A))
