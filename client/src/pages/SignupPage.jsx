import { AuthLayout } from '../layouts/AuthLayout';
import { SignupForm } from '../components/auth/SignupForm';

export const SignupPage = () => {
  return (
    <AuthLayout
      title="Create your account"
      subtitle="It's free, and you can delete it any time from your profile."
    >
      <SignupForm />
    </AuthLayout>
  );
};
