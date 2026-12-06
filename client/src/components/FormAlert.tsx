// A form-level error, e.g. "Invalid email or password". role="alert" makes screen
// readers announce it as soon as it appears.
export function FormAlert({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="rounded-md bg-brick-wash px-3 py-2.5 text-sm text-brick">
      {message}
    </p>
  );
}
