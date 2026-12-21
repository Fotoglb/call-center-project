import api from './api'
import { ENDPOINTS } from './endpoints'

export const authService = {
  async changePassword({ currentPassword, password, confirmPassword }) {
    const response = await api.post(ENDPOINTS.auth.changePassword, { currentPassword, password, confirmPassword })
    if (response?.success === false) throw new Error(response.message || response.error || 'تعذّر تغيير كلمة المرور')
    return response
  },
  async login({ email, password }) {
    // api's response interceptor already unwraps Axios response.data.
    const response = await api.post(ENDPOINTS.auth.login, { email, password })
    const { loginToken, user } = response?.data || {}
    if (response?.success !== true || typeof loginToken !== 'string' || !loginToken.trim() || !user || typeof user !== 'object' || Array.isArray(user)) {
      throw new Error(response?.message || 'استجابة تسجيل الدخول غير مكتملة، يرجى المحاولة مرة أخرى')
    }
    const sessionUser = { ...user, mustChangePassword: user.mustChangePassword ?? response.data.mustChangePassword }
    return { token: loginToken, user: sessionUser, screens: response.data.screens ?? {}, access: response.data.access ?? {} }
  },
  logout: () => api.post(ENDPOINTS.auth.logout),
  async me() {
    const response = await api.get(ENDPOINTS.auth.me)
    if (response?.success === false) throw new Error(response.message || 'تعذّر جلب صلاحيات المستخدم')
    return response?.data ?? response
  },
  refreshToken: () => api.post(ENDPOINTS.auth.refresh),
  async forgotPassword({ email, phone }) {
    const payload = { phone }
    if (email?.trim()) payload.email = email.trim()
    const response = await api.post(ENDPOINTS.auth.forgotPassword, payload)
    if (response?.success === false) {
      throw new Error(response.message || response.error || 'تعذّر إرسال رمز التحقق')
    }
    return response
  },
  async verifyOtp({ email, phone, verificationCode }) {
    const payload = { phone, verificationCode }
    if (email?.trim()) payload.email = email.trim()
    const response = await api.post(ENDPOINTS.auth.verifyOtp, payload)
    if (response?.success === false) {
      throw new Error(response.message || response.error || 'تعذّر التحقق من الرمز')
    }
    return response
  },
  resendOtp: payload => api.post(ENDPOINTS.auth.resendOtp, payload),
  async resetPassword({ password, confirmPassword }) {
    const response = await api.post(ENDPOINTS.auth.resetPassword, { password, confirmPassword })
    if (response?.success === false) {
      throw new Error(response.message || response.error || 'تعذّر إعادة تعيين كلمة المرور')
    }
    return response
  }
}
