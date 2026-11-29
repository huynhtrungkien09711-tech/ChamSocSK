import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    if (!token) return respond({ error: 'Authentication required' }, 401)
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    const { data: { user }, error: authError } = await admin.auth.getUser(token)
    if (authError || !user) return respond({ error: 'Invalid session' }, 401)
    const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).single()
    if (profile?.role !== 'manager') return respond({ error: 'Manager access required' }, 403)

    const body = await request.json()
    if (body.action === 'invite') {
      const role = body.role === 'manager' ? 'manager' : 'staff'
      const { data, error } = await admin.auth.admin.inviteUserByEmail(body.email, { data: { full_name: body.full_name || '', phone: body.phone || '' } })
      if (error) return respond({ error: error.message }, 400)
      const { error: roleError } = await admin.from('profiles').update({ role, full_name: body.full_name || '', phone: body.phone || '' }).eq('id', data.user.id)
      if (roleError) return respond({ error: roleError.message }, 500)
      return respond({ ok: true })
    }
    if (body.action === 'delete') {
      if (!body.user_id || body.user_id === user.id) return respond({ error: 'Cannot delete this account' }, 400)
      const { count } = await admin.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'manager')
      const { data: target } = await admin.from('profiles').select('role').eq('id', body.user_id).single()
      if (target?.role === 'manager' && (count || 0) <= 1) return respond({ error: 'Cannot remove the last manager' }, 400)
      const { error } = await admin.auth.admin.deleteUser(body.user_id)
      if (error) return respond({ error: error.message }, 400)
      return respond({ ok: true })
    }
    return respond({ error: 'Unknown action' }, 400)
  } catch (error) {
    return respond({ error: error instanceof Error ? error.message : 'Unexpected error' }, 500)
  }
})
