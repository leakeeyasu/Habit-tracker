import { SignUp } from '@clerk/nextjs';

export default function SignUpPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg)',
        flexDirection: 'column',
        gap: 24,
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <div style={{ fontSize: 36, marginBottom: 8 }}>✨</div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
          Create your account
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
          Start building better habits today.
        </p>
      </div>
      <SignUp
        appearance={{
          variables: {
            colorBackground: '#1A1A1A',
            colorText: '#FFFFFF',
            colorPrimary: '#F97316',
            colorInputBackground: '#222222',
            colorInputText: '#FFFFFF',
            borderRadius: '12px',
          },
        }}
      />
    </div>
  );
}
