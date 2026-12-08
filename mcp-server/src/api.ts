const baseUrl = (
    process.env.GETAD_API_URL ||
    "http://127.0.0.1:3000/api"
  ).replace(/\/+$/, "");
  
  let sessionCookie: string | null = null;
  
  async function login(): Promise<void> {
    const email = process.env.GETAD_AGENT_EMAIL;
    const password = process.env.GETAD_AGENT_PASSWORD;
  
    if (!email || !password) {
      throw new Error("Missing GetAd agent credentials.");
    }
  
    const response = await fetch(`${baseUrl}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
  
    if (!response.ok) {
      throw new Error(`GetAd login failed (${response.status}).`);
    }
  
    const user = await response.json();
  
    if (user.role !== "company") {
      throw new Error("The MCP agent must use a company account.");
    }
  
    const cookie = response.headers
      .getSetCookie()
      .find((value) => value.startsWith("token="));
  
    if (!cookie) {
      throw new Error("Authentication cookie was not received.");
    }
  
    sessionCookie = cookie.split(";")[0];
  }
  
  export async function apiRequest(
    path: string,
    method: "GET" | "POST" = "GET",
    body?: unknown
  ): Promise<unknown> {
    if (!sessionCookie) {
      await login();
    }
  
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie!,
      },
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
  
    if (response.status === 401) {
      sessionCookie = null;
      throw new Error(
        "Session expired. Run the tool again to authenticate."
      );
    }
  
    const data = await response.json();
  
    if (!response.ok) {
      throw new Error(
        data.error || `API request failed (${response.status}).`
      );
    }
  
    return data;
  }