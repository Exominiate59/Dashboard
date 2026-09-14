import { useState, type InputHTMLAttributes } from 'react';

type FormFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
};

export default function FormField({
  label,
  name,
  type = 'text',
  ...inputProps
}: FormFieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      <div className="relative">
        <input
          {...inputProps}
          id={name}
          name={name}
          type={isPassword && visible ? 'text' : type}
          className={`form-input ${isPassword ? 'pr-24' : ''}`}
          required
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={`Afficher ${label.toLowerCase()}`}
            aria-pressed={visible}
            className="absolute inset-y-1 right-1 rounded-md px-3 text-xs font-medium text-slate-600 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
          >
            {visible ? 'Masquer' : 'Afficher'}
          </button>
        )}
      </div>
    </div>
  );
}
