import React from 'react';

export function AthleteAvatar({ name }: { name: string }) {
  const initials = name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div className="athlete-avatar rounded-full bg-blue-500 flex items-center justify-center text-white" style={{ width: '40px', height: '40px', fontWeight: 'bold' }}>
      {initials}
    </div>
  );
}
