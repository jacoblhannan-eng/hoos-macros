interface Props { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; small?: boolean }

export function Switch({ checked, onChange, label, disabled = false, small = false }: Props) {
  return (
    <label className={`switch${small ? ' small' : ''}`} title={label}>
      <input type="checkbox" aria-label={label} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span />
    </label>
  );
}
