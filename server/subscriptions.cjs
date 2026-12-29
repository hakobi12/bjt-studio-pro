const PLAN_DAYS = { pro_1m: 30, pro_6m: 180, pro_12m: 365, b2b: 365 };

async function activateOrder(supabaseUrl, headers, order) {
  if (!order.user_id) return;
  const subscriptions = `${supabaseUrl}/rest/v1/subscriptions`;
  const userQuery = `${subscriptions}?user_id=eq.${encodeURIComponent(order.user_id)}`;

  // Re-read after a concurrent grant so a timed purchase cannot overwrite lifetime access.
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(`${userQuery}&select=tier,expires_at,last_order_code,updated_at`, { headers });
    if (!response.ok) throw new Error('Could not read subscription');
    const [current] = await response.json();
    if (current?.last_order_code === order.order_code) return;

    const permanent = ['pro', 'b2b'].includes(current?.tier) && current.expires_at === null;
    const baseTime = Math.max(Date.now(), Date.parse(current?.expires_at) || 0);
    const days = PLAN_DAYS[order.plan] || 180;
    const expiresAt = order.plan === 'pro_lifetime' || permanent
      ? null
      : new Date(baseTime + days * 86400000).toISOString();
    const tier = order.plan === 'b2b' || (permanent && current.tier === 'b2b') ? 'b2b' : 'pro';
    const url = current
      ? `${userQuery}&updated_at=eq.${encodeURIComponent(current.updated_at)}`
      : `${subscriptions}?on_conflict=user_id`;
    const update = await fetch(url, {
      method: current ? 'PATCH' : 'POST',
      headers: {
        ...headers,
        Prefer: current ? 'return=representation' : 'resolution=ignore-duplicates,return=representation'
      },
      body: JSON.stringify({
        user_id: order.user_id,
        tier,
        expires_at: expiresAt,
        last_order_code: order.order_code,
        updated_at: new Date(Math.max(Date.now(), (Date.parse(current?.updated_at) || 0) + 1)).toISOString()
      })
    });
    if (!update.ok) throw new Error('Could not activate subscription');
    if ((await update.json()).length) return;
  }

  throw new Error('Subscription changed while processing order');
}

module.exports = { activateOrder, PLAN_DAYS };
