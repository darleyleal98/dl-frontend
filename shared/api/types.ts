export type ApiUser = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  locale: string;
  role: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type TokenResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: ApiUser;
};

export type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: { field?: string; issue?: string }[];
    request_id?: string;
  };
};
