import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function checkAccessExpired(res: Response): Promise<boolean> {
  if (res.status === 403) {
    try {
      const clonedRes = res.clone();
      const data = await clonedRes.json();
      if (data.code === 'ACCESS_EXPIRED' || data.code === 'ACCESS_SUSPENDED') {
        window.location.href = '/subscription-expired';
        return true;
      }
    } catch {
    }
  }
  return false;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    if (await checkAccessExpired(res)) {
      throw new Error('Access expired - redirecting');
    }
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
