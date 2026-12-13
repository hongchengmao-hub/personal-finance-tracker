import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
import { ApiError } from '../../api/client';
import { Button } from '../../components/Button';
import { FormAlert } from '../../components/FormAlert';
import { TextField } from '../../components/TextField';
import { showApiError } from '../../lib/formErrors';
import { AuthLayout } from './AuthLayout';
import { TryDemoButton } from './TryDemoButton';
import { registerFormSchema, type RegisterFormValues } from './authSchemas';
import { useRegister } from './useAuth';

export function RegisterPage() {
  const registerMutation = useRegister();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({ resolver: zodResolver(registerFormSchema) });

  async function onSubmit(values: RegisterFormValues) {
    try {
      // On success, RedirectIfLoggedIn moves the new user on to the dashboard.
      await registerMutation.mutateAsync(values);
    } catch (error) {
      // 409 = the email is taken. Show it on the email field, where the fix is.
      if (error instanceof ApiError && error.status === 409) {
        setError('email', {
          message: 'An account with this email already exists. Log in instead.',
        });
        return;
      }
      showApiError(error, setError, ['name', 'email', 'password']);
    }
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-2 text-ink-muted">
        Start with a set of everyday categories you can change later.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
        <TextField
          label="Name"
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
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
          autoComplete="new-password"
          hint="At least 8 characters."
          error={errors.password?.message}
          {...register('password')}
        />
        <FormAlert message={errors.root?.message} />
        <Button
          type="submit"
          isLoading={registerMutation.isPending}
          loadingText="Creating account…"
          className="w-full"
        >
          Create account
        </Button>
      </form>

      <p className="mt-8 text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-spruce underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>

      <TryDemoButton />
    </AuthLayout>
  );
}
