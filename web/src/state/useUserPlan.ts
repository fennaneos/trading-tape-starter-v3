// web/src/state/useUserPlan.ts
import { useEffect, useState } from 'react';

export type Plan = 'free' | 'pro' | 'elite';

function getLocalPlan(): Plan {
  const v = (localStorage.getItem('plan') || 'free') as Plan;
  return (['free','pro','elite'] as Plan[]).includes(v) ? v : 'free';
}

export default function useUserPlan() {
  const [plan, setPlan] = useState<Plan>(getLocalPlan());
  const isPro = plan === 'pro' || plan === 'elite';

  // Optional: try server if available
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_BASE ?? 'http://localhost:4000'}/api/user/me`, { cache: 'no-store' });
        if (res.ok) {
          const j = await res.json();
          const srvPlan = (j?.plan as Plan) || 'free';
          if (alive && srvPlan !== plan) {
            setPlan(srvPlan);
            localStorage.setItem('plan', srvPlan);
          }
        }
      } catch {}
    })();
    return () => { alive = false; };
  }, []); // on mount only

  const upgrade = (to: Plan = 'pro') => {
    setPlan(to);
    localStorage.setItem('plan', to);
  };
  const downgrade = () => {
    setPlan('free');
    localStorage.setItem('plan', 'free');
  };

  return { plan, isPro, upgrade, downgrade };
}
