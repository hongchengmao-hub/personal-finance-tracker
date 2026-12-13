import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { TextField } from '../../components/TextField';
import { showApiError } from '../../lib/formErrors';
import { AuthLayout } from './AuthLayout';
import { TryDemoButton } from './TryDemoButton';
import { loginFormSchema, type LoginFormValues } from './authSchemas';
import { useLogin } from './useAuth';

export function LoginPage() {
  const loginMutation = useLogin();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginFormSchema) });

  async function onSubmit(values: LoginFormValues) {
    try {
      // On success there is nothing to do here: the user is now in the cache, and
      // RedirectIfLoggedIn sends them on to the page they first asked for.
      await loginMutation.mutateAsync(values);
    } catch (error) {
      showApiError(error, setError, ['email', 'password']);
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
      <p className="mt-2 text-ink-muted">See your spending, budgets and bills.</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormAlert message={errors.root?.message} />
        <Button
          type="submit"
          isLoading={loginMutation.isPending}
          loadingText="Logging in…"
          className="w-full"
        >
          Log in
        </Button>
      </form>

      <p className="mt-8 text-sm text-ink-muted">
        New here?{' '}
        <Link
          to="/register"
          className="font-semibold text-spruce underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>

      <TryDemoButton />
    </AuthLayout>
  );
}
