import type { Messages } from '../types';

/** Sign-in page. Rendered on the server and passed to the form as props (no provider needed). */
export const en = {
  metaTitle: 'Sign in — Ordalincv',
  title: 'Sign in to Ordalincv',
  subtitle: 'Build a CV from a blank page or import the one you already have.',
  backHome: 'Back to home page',
  google: 'Continue with Google',
  signingIn: 'Signing in...',
  authFailed: 'Authentication failed. Please try again.',
  oauthFailed: 'Google sign-in could not start. Please try again.',
  privacy: 'Your CV is private: only your account can open it.',
  language: 'Language',
};

export const id: Messages<typeof en> = {
  metaTitle: 'Masuk — Ordalincv',
  title: 'Masuk ke Ordalincv',
  subtitle: 'Buat CV dari halaman kosong atau impor CV yang sudah Anda miliki.',
  backHome: 'Kembali ke beranda',
  google: 'Lanjutkan dengan Google',
  signingIn: 'Sedang masuk...',
  authFailed: 'Autentikasi gagal. Silakan coba lagi.',
  oauthFailed: 'Masuk dengan Google tidak dapat dimulai. Silakan coba lagi.',
  privacy: 'CV Anda bersifat pribadi: hanya akun Anda yang dapat membukanya.',
  language: 'Bahasa',
};
