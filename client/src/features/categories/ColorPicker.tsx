import type { UseFormRegisterReturn } from 'react-hook-form';
import { CATEGORY_COLORS } from './categoryColors';

type ColorPickerProps = {
  registration: UseFormRegisterReturn;
  // A color the category already has that isn't in the list (e.g. from the seed data).
  currentColor?: string;
  error?: string;
};

// A row of color swatches. Each one is a real radio button (hidden, but still focusable
// and announced), so arrow keys and screen readers work as with any radio group.
export function ColorPicker({ registration, currentColor, error }: ColorPickerProps) {
  const options = [...CATEGORY_COLORS];
  let inList = false;
  for (const option of CATEGORY_COLORS) {
    if (option.value.toLowerCase() === currentColor?.toLowerCase()) {
      inList = true;
    }
  }
  if (currentColor && !inList) {
    options.unshift({ name: 'Current color', value: currentColor });
  }

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-ink">Color</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              value={option.value}
              aria-label={option.name}
              className="peer sr-only"
              {...registration}
            />
            {/* The swatch: a ring shows the chosen one, an outline shows keyboard focus. */}
            <span
              aria-hidden="true"
              className="block size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-spruce"
              style={{ backgroundColor: option.value }}
            />
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-sm text-brick">{error}</p>}
    </fieldset>
  );
}
