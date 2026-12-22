type Result = { status: "pending" | "accepted" | "failed" | "review"; detail: string | null; provider: string | null; delay: number };
export type Config = { instance: string; token: string; clientToken: string };

async function postZApi(
  config: Config,
  endpoint: string,
  payload: Record<string, unknown>,
  attempts: number,
  timeoutMs: number
): Promise<Result> {
  const url =
    "https://api.z-api.io/instances/" +
    encodeURIComponent(config.instance) +
    "/token/" +
    encodeURIComponent(config.token) +
    "/" +
    endpoint;

  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "Content-Type": "application/json", "Client-Token": config.clientToken },
      body: JSON.stringify(payload),
    });
    if (response.status === 429) {
      const retry = response.headers.get("Retry-After");
      const seconds = retry && /^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry ?? "") - Date.now()) / 1000;
      const delay = Math.min(2147483647, Math.ceil(Math.max(60 * 2 ** (attempts - 1), Number.isFinite(seconds) ? seconds : 0)));
      return { status: attempts < 5 ? "pending" : "failed", detail: "Limite da Z-API (429)", provider: null, delay };
    }
    if (response.ok) {
      const body = await response.json();
      if (typeof body?.messageId === "string" && body.messageId.trim()) {
        return { status: "accepted", detail: null, provider: body.messageId, delay: 0 };
      }
    } else if (response.status >= 400 && response.status < 500 && response.status !== 408) {
      return { status: "failed", detail: "Z-API HTTP " + response.status, provider: null, delay: 0 };
    }
  } catch { /* A requisição pode ter chegado à instância antes da interrupção. */ }
  return { status: "review", detail: "Aceite da Z-API não confirmado", provider: null, delay: 0 };
}

export async function sendText(config: Config, phone: string, message: string, attempts: number): Promise<Result> {
  return postZApi(config, "send-text", { phone, message }, attempts, 10000);
}

export function sendImageButton(config: Config, phone: string, message: string, image: string, button: { id: string; label: string }) {
  return postZApi(config, "send-button-list", { phone, message, buttonList: { image, buttons: [button] } }, 1, 20000);
}

export async function sendImage(
  config: Config,
  phone: string,
  image: string,
  caption: string,
  attempts: number
): Promise<Result> {
  return postZApi(config, "send-image", { phone, image, caption }, attempts, 20000);
}
