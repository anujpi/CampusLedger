export function FieldError({ text }: { text?: string }) {
  return text ? <p className="mt-1.5 text-xs text-red-400" role="alert">{text}</p> : null;
}
