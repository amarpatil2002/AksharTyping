export function ProfileFieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span className="block text-xs font-semibold text-red-600" role="alert">
      {message}
    </span>
  );
}

export const PROFILE_INVALID_INPUT =
  "border-red-300 focus:border-red-500 focus:ring-red-100";
