// web/src/components/ProGate.tsx
import React from 'react';

export default function ProGate({
  reason,
  children,
}: {
  reason?: string;
  children: React.ReactNode;
}) {
  // You can later replace this with a real paywall check.
  return (
    <div>
      {/* decorative "pro" badge (non-blocking) */}
      {reason && (
        <div
          style={{
            border: '1px dashed rgba(212,175,55,.35)',
            borderRadius: 10,
            padding: 8,
            marginBottom: 8,
            color: '#d4af37',
            fontSize: 12,
            opacity: 0.9,
          }}
          aria-label="Pro feature banner"
        >
          Pro Feature — {reason}
        </div>
      )}
      {children}
    </div>
  );
}
