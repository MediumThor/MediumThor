import { Button, Card, Center, Divider, PasswordInput, SegmentedControl, Stack, Text, TextInput, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useAuth } from '../../../app/auth/AuthProvider';

export function LoginRoute() {
  const { user, initError, signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = typeof (location.state as { from?: unknown } | null)?.from === 'string' ? (location.state as { from: string }).from : null;

  const [mode, setMode] = useState<'sign_in' | 'sign_up'>('sign_in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  // After sign-in, route to onboarding by default.
  // If the user already has a shop, onboarding will immediately redirect to /today.
  if (user) return <Navigate to={from ?? '/onboarding'} replace />;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      navigate(from ?? '/onboarding', { replace: true });
    } catch (e) {
      notifications.show({ color: 'red', title: 'Sign-in failed', message: e instanceof Error ? e.message : 'Unknown error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Center mih="100vh" p="md">
      <Card withBorder radius="md" w={420}>
        <Stack gap="md">
          <div>
            <Title order={2}>OpsHelm</Title>
            <Text size="sm" c="dimmed">
              Sign in to your shop workspace.
            </Text>
          </div>

          <SegmentedControl
            fullWidth
            value={mode}
            onChange={(v) => setMode((v as 'sign_in' | 'sign_up') ?? 'sign_in')}
            disabled={busy}
            data={[
              { value: 'sign_in', label: 'Sign in' },
              { value: 'sign_up', label: 'Create account' },
            ]}
          />

          <Stack gap="sm">
            <TextInput label="Email" value={email} onChange={(e) => setEmail(e.currentTarget.value)} autoComplete="email" />
            <PasswordInput
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.currentTarget.value)}
              autoComplete={mode === 'sign_up' ? 'new-password' : 'current-password'}
            />
            <Button
              fullWidth
              loading={busy}
              disabled={Boolean(initError)}
              onClick={() =>
                run(async () => {
                  if (mode === 'sign_in') await signInWithEmail(email.trim(), password);
                  else await signUpWithEmail(email.trim(), password);
                })
              }
            >
              {mode === 'sign_in' ? 'Continue with email' : 'Create account with email'}
            </Button>
          </Stack>

          <Divider label="or" />

          <Button variant="default" fullWidth disabled={busy || Boolean(initError)} onClick={() => run(signInWithGoogle)}>
            Continue with Google
          </Button>

          {initError ? (
            <Text size="sm" c="red">
              {initError.message}
            </Text>
          ) : null}
        </Stack>
      </Card>
    </Center>
  );
}

