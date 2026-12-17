import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const appOrigin = Deno.env.get('APP_ORIGIN')
const corsHeaders = {
  'Access-Control-Allow-Origin': appOrigin ?? 'null',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const authorization = request.headers.get('Authorization')
  if (!url || !anonKey || !serviceRoleKey || !appOrigin) return json({ error: 'Worker invitations are not configured on the server.' }, 500)
  if (request.headers.get('Origin') !== appOrigin) return json({ error: 'Origin is not allowed.' }, 403)
  if (!authorization) return json({ error: 'Sign in as an owner to invite a worker.' }, 401)

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } })
  const { data: userResult, error: authError } = await callerClient.auth.getUser()
  if (authError || !userResult.user) return json({ error: 'Your session is invalid or expired.' }, 401)

  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })
  const { data: owner, error: ownerError } = await admin.from('profiles').select('role, is_active').eq('id', userResult.user.id).maybeSingle()
  if (ownerError) return json({ error: 'Unable to verify owner permissions.' }, 500)
  if (owner?.role !== 'owner' || !owner.is_active) return json({ error: 'Only an active owner can invite workers.' }, 403)

  let payload: { full_name?: string; email?: string; responsibilities?: string }
  try {
    const body: unknown = await request.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Request body must be a JSON object.' }, 400)
    payload = body as { full_name?: string; email?: string; responsibilities?: string }
  } catch {
    return json({ error: 'Request body must be valid JSON.' }, 400)
  }
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
  const fullName = typeof payload.full_name === 'string' ? payload.full_name.trim() : ''
  const responsibilities = typeof payload.responsibilities === 'string' ? payload.responsibilities.trim() : ''
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Enter a valid worker email address.' }, 400)
  if (!fullName || fullName.length > 100) return json({ error: 'Enter a worker name (up to 100 characters).' }, 400)
  if (!responsibilities || responsibilities.length > 300) return json({ error: 'Enter worker responsibilities (up to 300 characters).' }, 400)

  const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email)
  if (inviteError) return json({ error: inviteError.message }, 400)
  if (!invite.user) return json({ error: 'The invitation did not return a user account.' }, 500)

  const { error: profileError } = await admin.from('profiles').update({ role: 'worker', full_name: fullName }).eq('id', invite.user.id)
  if (profileError) {
    await admin.auth.admin.deleteUser(invite.user.id)
    return json({ error: `Could not authorize the worker account: ${profileError.message}` }, 500)
  }
  const { error: workerError } = await admin.from('workers').insert({
    user_id: invite.user.id,
    responsibilities,
  })
  if (workerError) {
    await admin.auth.admin.deleteUser(invite.user.id)
    return json({ error: `Could not save worker access: ${workerError.message}` }, 500)
  }

  return json({ invited: true }, 200)
})

function json(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
