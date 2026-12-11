export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type RegistrationErrors = Partial<Record<"email" | "senha" | "confirmar", string>>;

export function validateRegistration(input: { email: string; senha: string; confirmar: string }): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const email = input.email.trim();
  if (!email) errors.email = "Informe o e-mail.";
  else if (email.length > 120 || !emailPattern.test(email)) errors.email = "Informe um e-mail válido.";
  if (input.senha.length < 6 || input.senha.length > 20) errors.senha = "A senha deve ter entre 6 e 20 caracteres.";
  if (!input.confirmar) errors.confirmar = "Confirme a senha.";
  else if (input.confirmar !== input.senha) errors.confirmar = "As senhas não são iguais.";
  return errors;
}
