# Trading Core Starter v1

See README in previous message for details.


---

## AI Market Assistant (v3)
- Endpoint: `POST /api/ai/analyze` with JSON `{ "symbol":"BTCUSD", "tf":"1m", "prompt":"What's the trend?" }`
- If `OPENAI_API_KEY` is set, server calls the OpenAI Chat Completions API (`gpt-4o-mini`) with computed context.
- Otherwise, a deterministic rule-based summary is returned (trend slope, EMA bias, RSI, MACD hist, nearby SR).

### Enable OpenAI (optional)
```bash
# Windows (PowerShell)
setx OPENAI_API_KEY "sk-your-key"
# macOS/Linux
export OPENAI_API_KEY="sk-your-key"

# then run the server
npm start
```
