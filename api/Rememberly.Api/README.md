# Rememberly Stateless API Proxy

This lightweight ASP.NET Core Minimal API acts as a **stateless, database-free proxy** so AI API keys are never exposed in the React frontend.

## Minimum Setup

1. Navigate to this folder:
   ```powershell
   cd api/Rememberly.Api
   ```
2. Configure your AI API key securely using .NET User Secrets (never commit keys to git):
   ```powershell
   dotnet user-secrets init
   dotnet user-secrets set "GEMINI_API_KEY" "your-api-key-here"
   ```
   *(Optional)* Override the default model:
   ```powershell
   dotnet user-secrets set "AI_MODEL" "gemini-2.5-flash"
   ```
3. Run the proxy:
   ```powershell
   dotnet run --urls http://localhost:5050
   ```
4. Verify health:
   `GET http://localhost:5050/api/health` -> `{"status":"ok","aiConfigured":true}`
