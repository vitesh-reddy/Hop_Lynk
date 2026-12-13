import { AuthLayout } from '../layouts/AuthLayout';
import { LoginForm } from '../components/auth/LoginForm';
import { DemoLoginButton } from '../components/auth/DemoLoginButton';

export const LoginPage = () => {
  return (
    <AuthLayout
      title="Sign in"
      subtitle="Use the email and password you signed up with."
      footer={
        <div className="mt-10 rounded-sheet bg-surface p-6">
          <p className="text-base font-semibold text-ink">Just looking around?</p>
          <p className="mt-1 text-sm text-quiet">The demo account has example links and clicks, and needs no sign-up.</p>
          <DemoLoginButton size="md" className="mt-4" />
        </div>
      }
    >
      <LoginForm />
    </AuthLayout>
  );
};
