import { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } from '@/components/ui/input-otp';
import { CODE_LENGTH, GROUP_COUNT, GROUP_SIZE, normalizeCode } from '../../lib/activationCode';
import type { AppCopy } from '../../i18n';

interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  copy: AppCopy;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

/**
 * Four groups of four. The normalisation runs on every keystroke rather than on submit, so the
 * lowercase `l` someone types off a card becomes the `1` the alphabet has before they can see it
 * as an error — the correction is invisible and there is nothing to explain.
 */
export function CodeInput({ value, onChange, onComplete, copy, disabled, invalid, describedBy }: CodeInputProps) {
  return (
    <InputOTP
      maxLength={CODE_LENGTH}
      value={value}
      onChange={(next) => onChange(normalizeCode(next))}
      onComplete={(next) => onComplete?.(normalizeCode(next))}
      disabled={disabled}
      autoFocus
      containerClassName="code-input"
      aria-label={copy.auth.code.label}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      // A password manager offering to fill a printed card helps nobody, and an autocapitalising
      // keyboard fights the normaliser on every character.
      autoComplete="off"
      inputMode="text"
      spellCheck={false}
    >
      {Array.from({ length: GROUP_COUNT }, (_, group) => (
        <div className="code-input__group-wrap" key={group}>
          {group > 0 ? <InputOTPSeparator /> : null}
          <InputOTPGroup aria-label={copy.auth.code.group.replace('{n}', String(group + 1))}>
            {Array.from({ length: GROUP_SIZE }, (_, slot) => (
              <InputOTPSlot key={slot} index={group * GROUP_SIZE + slot} className="code-input__slot" />
            ))}
          </InputOTPGroup>
        </div>
      ))}
    </InputOTP>
  );
}
