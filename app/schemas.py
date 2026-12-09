from pydantic import BaseModel


class Document(BaseModel):
    doc_id: str
    type: str
    date: str
    company_code: str
    source: str
    text: str


class Claim(BaseModel):
    text: str
    doc_id: str
    quote: str
