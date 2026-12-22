import { inputClass, labelClass } from "../constants/styles";

// 🔢 Box for a 4-digit PIN (number keypad on phones). onChange(digits)
function PinInput({ id, label, value, onChange, ...rest }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        className={inputClass + " text-center text-2xl tracking-[0.5em]"}
        {...rest}
      />
    </div>
  );
}

export default PinInput;
