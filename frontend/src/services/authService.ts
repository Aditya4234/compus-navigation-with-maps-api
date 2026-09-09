import { authAPI } from "@/lib/api";
export const authService = {
  login: (email: string, password: string) => authAPI.login({ email: email.trim(), password }).then(r=>r.data),
  register: (data:any) => authAPI.register(data).then(r=>r.data),
  me: () => authAPI.me().then(r=>r.data),
};
