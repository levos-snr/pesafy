export async function fetchJson<T>(
  url: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body?: unknown,
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const text = await res.text()
  try {
    return JSON.parse(text) as T
  } catch {
    throw new Error(`Non-JSON response (${res.status}): ${text.slice(0, 200)}`)
  }
}

export async function getToken(
  consumerKey: string,
  consumerSecret: string,
  baseUrl: string,
): Promise<string> {
  const creds = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64')
  const data = await fetchJson<{ access_token: string }>(
    `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    'GET',
    { Authorization: `Basic ${creds}` },
  )
  if (!data.access_token) throw new Error('No access_token in response')
  return data.access_token
}
