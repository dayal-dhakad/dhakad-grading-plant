import { useState, type FormEvent } from 'react';
import { ChangePasswordSchema, ResetStaffPasswordSchema } from '@dhakad/shared';
import { ApiErrorResponseSchema } from '@/services/api/auth-api';

type Field = 'currentPassword' | 'newPassword' | 'confirmPassword';

export const PasswordDialog = ({
  title,
  description,
  requireCurrent,
  submitLabel,
  isLoading,
  onCancel,
  onSubmit,
}: {
  title: string;
  description: string;
  /** Self-service change asks for the current password; an admin reset does not. */
  requireCurrent: boolean;
  submitLabel: string;
  isLoading: boolean;
  onCancel: () => void;
  onSubmit: (values: { currentPassword: string; newPassword: string }) => Promise<void>;
}) => {
  const [values, setValues] = useState<Record<Field, string>>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [visible, setVisible] = useState<Partial<Record<Field, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState('');

  const update = (field: Field, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage('');
    const parsed = requireCurrent
      ? ChangePasswordSchema.safeParse({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        })
      : ResetStaffPasswordSchema.safeParse({ newPassword: values.newPassword });
    const nextErrors: Partial<Record<Field, string>> = {};
    if (!parsed.success)
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field;
        nextErrors[field] ??= issue.message;
      }
    if (!nextErrors.newPassword && values.confirmPassword !== values.newPassword)
      nextErrors.confirmPassword = 'Passwords do not match';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    try {
      await onSubmit({ currentPassword: values.currentPassword, newPassword: values.newPassword });
    } catch (error) {
      const parsedError = ApiErrorResponseSchema.safeParse(error);
      const detail = parsedError.success ? parsedError.data.data.error.details?.[0] : undefined;
      if (detail && (detail.path === 'currentPassword' || detail.path === 'newPassword'))
        setErrors({ [detail.path]: detail.message });
      else
        setMessage(
          parsedError.success
            ? parsedError.data.data.error.message
            : 'Unable to update the password. Please try again.',
        );
    }
  };

  const field = (name: Field, label: string, autoComplete: string) => (
    <div className="mt-4">
      <label className="field-label" htmlFor={`password-dialog-${name}`}>
        {label}
      </label>
      <div
        className={`mt-2 flex rounded-xl border bg-white shadow-sm focus-within:ring-2 ${
          errors[name]
            ? 'border-red-500 focus-within:border-red-600 focus-within:ring-red-100'
            : 'border-stone-300 focus-within:border-brand-700 focus-within:ring-brand-100'
        }`}
      >
        <input
          id={`password-dialog-${name}`}
          className="min-h-12 min-w-0 flex-1 rounded-l-xl bg-transparent px-4 outline-none"
          type={visible[name] ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={values[name]}
          onChange={(event) => update(name, event.target.value)}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? `password-dialog-${name}-error` : undefined}
        />
        <button
          type="button"
          className="grid min-h-12 min-w-12 place-items-center rounded-r-xl border-l border-stone-200 text-stone-600 transition hover:bg-stone-50 hover:text-brand-800"
          onClick={() => setVisible((current) => ({ ...current, [name]: !current[name] }))}
          aria-label={visible[name] ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={Boolean(visible[name])}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            {visible[name] ? (
              <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 4.2A10.8 10.8 0 0112 4c5.5 0 9 5 9 5a16.6 16.6 0 01-2.1 2.5M6.6 6.6C4.3 8.1 3 10 3 10s3.5 5 9 5a9.8 9.8 0 004-.8" />
            ) : (
              <>
                <path d="M3 12s3.5-5 9-5 9 5 9 5-3.5 5-9 5-9-5-9-5z" />
                <circle cx="12" cy="12" r="2" />
              </>
            )}
          </svg>
        </button>
      </div>
      {errors[name] && (
        <span
          id={`password-dialog-${name}-error`}
          className="mt-1 block text-sm font-semibold text-red-700"
        >
          {errors[name]}
        </span>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-stone-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="password-dialog-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isLoading) onCancel();
      }}
    >
      <form
        className="max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
        onSubmit={(event) => void submit(event)}
      >
        <p className="card-label">Account security</p>
        <h2 id="password-dialog-title" className="mt-1 text-xl font-bold text-stone-950">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-stone-600">{description}</p>
        {requireCurrent && field('currentPassword', 'Current password', 'current-password')}
        {field('newPassword', 'New password (at least 8 characters)', 'new-password')}
        {field('confirmPassword', 'Confirm new password', 'new-password')}
        {message && (
          <p
            className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700"
            role="alert"
          >
            {message}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2 border-t border-stone-200 pt-4">
          <button
            type="button"
            className="secondary-button"
            disabled={isLoading}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button type="submit" className="primary-button" disabled={isLoading}>
            {isLoading ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
