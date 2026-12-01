using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddHttpClient("AiProvider", client =>
{
    client.Timeout = TimeSpan.FromSeconds(25);
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendDev", policy =>
    {
        policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
              .AllowAnyHeader()
              .AllowAnyMethod();
    });
});

var app = builder.Build();
app.UseCors("FrontendDev");

app.MapGet("/api/health", (IConfiguration config) =>
{
    var hasKey = !string.IsNullOrWhiteSpace(config["GEMINI_API_KEY"]);
    return Results.Ok(new { status = "ok", aiConfigured = hasKey });
});

app.MapPost("/api/ai/complete", async (
    AiCompletionRequest request,
    IConfiguration config,
    IHttpClientFactory httpClientFactory,
    CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(request.SystemPrompt) ||
        string.IsNullOrWhiteSpace(request.UserPrompt))
    {
        return Results.BadRequest(new { error = "SystemPrompt and UserPrompt are required." });
    }

    if (request.UserPrompt.Length > 6000 || request.SystemPrompt.Length > 6000)
    {
        return Results.BadRequest(new { error = "Prompt payload exceeds maximum allowed length." });
    }

    var apiKey = config["GEMINI_API_KEY"];
    if (string.IsNullOrWhiteSpace(apiKey))
    {
        return Results.Json(
            new
            {
                error = "AI provider API key is not configured on the server. Set GEMINI_API_KEY via dotnet user-secrets or environment variables."
            },
            statusCode: StatusCodes.Status503ServiceUnavailable);
    }

    var model = config["AI_MODEL"] ?? "gemini-2.5-flash";
    var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent?key={Uri.EscapeDataString(apiKey)}";

    var payload = new
    {
        system_instruction = new
        {
            parts = new[] { new { text = request.SystemPrompt } }
        },
        contents = new[]
        {
            new
            {
                role = "user",
                parts = new[] { new { text = request.UserPrompt } }
            }
        },
        generationConfig = new
        {
            temperature = 0.1,
            responseMimeType = "application/json"
        }
    };

    var client = httpClientFactory.CreateClient("AiProvider");
    using var httpReq = new HttpRequestMessage(HttpMethod.Post, endpoint)
    {
        Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json")
    };
    httpReq.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

    using var response = await client.SendAsync(httpReq, ct);
    var body = await response.Content.ReadAsStringAsync(ct);

    if (!response.IsSuccessStatusCode)
    {
        return Results.Json(
            new { error = $"Upstream AI provider returned {(int)response.StatusCode}." },
            statusCode: StatusCodes.Status502BadGateway);
    }

    using var doc = JsonDocument.Parse(body);
    var text = doc.RootElement
        .GetProperty("candidates")[0]
        .GetProperty("content")
        .GetProperty("parts")[0]
        .GetProperty("text")
        .GetString();

    return Results.Ok(new { content = text ?? string.Empty });
});

app.Run();

public sealed record AiCompletionRequest(string SystemPrompt, string UserPrompt);
