import { Redirect } from 'expo-router';

// Entry: redirect to onboarding. In a real app, check auth state and
// redirect to (tabs)/today if already signed in.
export default function Index() {
  return <Redirect href="/(auth)/onboarding" />;
}
