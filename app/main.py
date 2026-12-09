from fastapi import FastAPI

app = FastAPI(title="PromptWaves AI Research Desk")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
